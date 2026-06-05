// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

/**
 * @title TyBoBox
 * @notice A gasless crypto gift box protocol on Polygon zkEVM.
 *         Senders lock ERC-20 tokens behind a ZK commitment.
 *         Recipients claim gifts without paying gas (Sequence relayer / Alchemy Paymaster).
 */
contract TyBoBox is Ownable, ReentrancyGuard, Pausable {
    using SafeERC20 for IERC20;

    // -------------------------------------------------------------------------
    // Structs
    // -------------------------------------------------------------------------

    struct GiftBox {
        address sender;
        address token;          // address(0) = native MATIC/ETH
        uint256 amount;
        bytes32 commitment;     // keccak256(secret || recipient)
        uint64  expiresAt;      // unix timestamp; 0 = no expiry
        bool    claimed;
        bool    refunded;
    }

    // -------------------------------------------------------------------------
    // State
    // -------------------------------------------------------------------------

    mapping(bytes32 => GiftBox) public giftBoxes;  // boxId => GiftBox
    mapping(bytes32 => bool)    public nullifiers;   // prevents double-claim

    uint256 public protocolFeeBps;  // basis points (100 = 1 %)
    address public feeRecipient;

    // -------------------------------------------------------------------------
    // Events
    // -------------------------------------------------------------------------

    event BoxCreated(
        bytes32 indexed boxId,
        address indexed sender,
        address token,
        uint256 amount,
        bytes32 commitment,
        uint64  expiresAt
    );

    event BoxClaimed(
        bytes32 indexed boxId,
        address indexed recipient,
        uint256 netAmount,
        uint256 fee
    );

    event BoxRefunded(
        bytes32 indexed boxId,
        address indexed sender,
        uint256 amount
    );

    event FeeUpdated(uint256 oldBps, uint256 newBps);
    event FeeRecipientUpdated(address oldRecipient, address newRecipient);

    // -------------------------------------------------------------------------
    // Errors
    // -------------------------------------------------------------------------

    error BoxAlreadyExists();
    error BoxNotFound();
    error BoxAlreadyClaimed();
    error BoxAlreadyRefunded();
    error BoxExpired();
    error BoxNotExpired();
    error InvalidCommitment();
    error NullifierUsed();
    error InvalidFee();
    error ZeroAddress();
    error NativeTransferFailed();

    // -------------------------------------------------------------------------
    // Constructor
    // -------------------------------------------------------------------------

    constructor(address _feeRecipient, uint256 _protocolFeeBps) Ownable(msg.sender) {
        if (_feeRecipient == address(0)) revert ZeroAddress();
        if (_protocolFeeBps > 1000) revert InvalidFee(); // max 10 %
        feeRecipient = _feeRecipient;
        protocolFeeBps = _protocolFeeBps;
    }

    // -------------------------------------------------------------------------
    // Core: Create
    // -------------------------------------------------------------------------

    /**
     * @notice Create a gift box with an ERC-20 token.
     * @param boxId      Unique identifier chosen by sender (front-end generates UUID hash)
     * @param token      ERC-20 token address
     * @param amount     Token amount (must be approved first)
     * @param commitment keccak256(abi.encodePacked(secret, recipient))
     * @param expiresAt  Unix timestamp after which sender can reclaim; 0 = no expiry
     */
    function createBox(
        bytes32 boxId,
        address token,
        uint256 amount,
        bytes32 commitment,
        uint64  expiresAt
    ) external whenNotPaused nonReentrant {
        if (giftBoxes[boxId].sender != address(0)) revert BoxAlreadyExists();
        if (token == address(0)) revert ZeroAddress();
        if (commitment == bytes32(0)) revert InvalidCommitment();
        if (amount == 0) revert InvalidFee();

        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);

        giftBoxes[boxId] = GiftBox({
            sender:     msg.sender,
            token:      token,
            amount:     amount,
            commitment: commitment,
            expiresAt:  expiresAt,
            claimed:    false,
            refunded:   false
        });

        emit BoxCreated(boxId, msg.sender, token, amount, commitment, expiresAt);
    }

    /**
     * @notice Create a gift box with native currency (MATIC/ETH).
     */
    function createNativeBox(
        bytes32 boxId,
        bytes32 commitment,
        uint64  expiresAt
    ) external payable whenNotPaused nonReentrant {
        if (giftBoxes[boxId].sender != address(0)) revert BoxAlreadyExists();
        if (commitment == bytes32(0)) revert InvalidCommitment();
        if (msg.value == 0) revert InvalidFee();

        giftBoxes[boxId] = GiftBox({
            sender:     msg.sender,
            token:      address(0),
            amount:     msg.value,
            commitment: commitment,
            expiresAt:  expiresAt,
            claimed:    false,
            refunded:   false
        });

        emit BoxCreated(boxId, msg.sender, address(0), msg.value, commitment, expiresAt);
    }

    // -------------------------------------------------------------------------
    // Core: Claim
    // -------------------------------------------------------------------------

    /**
     * @notice Claim a gift box by revealing the secret.
     * @param boxId     The box to claim
     * @param secret    Pre-image of the commitment (paired with recipient address)
     * @param recipient Address that will receive the tokens
     */
    function claimBox(
        bytes32 boxId,
        bytes32 secret,
        address recipient
    ) external whenNotPaused nonReentrant {
        GiftBox storage box = giftBoxes[boxId];

        if (box.sender == address(0)) revert BoxNotFound();
        if (box.claimed)              revert BoxAlreadyClaimed();
        if (box.refunded)             revert BoxAlreadyRefunded();
        if (box.expiresAt != 0 && block.timestamp > box.expiresAt) revert BoxExpired();

        bytes32 leaf = keccak256(abi.encodePacked(secret, recipient));
        if (leaf != box.commitment)   revert InvalidCommitment();

        bytes32 nullifier = keccak256(abi.encodePacked(boxId, secret));
        if (nullifiers[nullifier])    revert NullifierUsed();

        nullifiers[nullifier] = true;
        box.claimed = true;

        uint256 fee       = (box.amount * protocolFeeBps) / 10_000;
        uint256 netAmount = box.amount - fee;

        if (box.token == address(0)) {
            _sendNative(recipient, netAmount);
            if (fee > 0) _sendNative(feeRecipient, fee);
        } else {
            IERC20(box.token).safeTransfer(recipient, netAmount);
            if (fee > 0) IERC20(box.token).safeTransfer(feeRecipient, fee);
        }

        emit BoxClaimed(boxId, recipient, netAmount, fee);
    }

    // -------------------------------------------------------------------------
    // Core: Refund
    // -------------------------------------------------------------------------

    /**
     * @notice Sender reclaims funds after expiry.
     */
    function refundBox(bytes32 boxId) external nonReentrant {
        GiftBox storage box = giftBoxes[boxId];

        if (box.sender == address(0)) revert BoxNotFound();
        if (box.claimed)              revert BoxAlreadyClaimed();
        if (box.refunded)             revert BoxAlreadyRefunded();
        if (box.expiresAt == 0 || block.timestamp <= box.expiresAt) revert BoxNotExpired();
        if (msg.sender != box.sender) revert InvalidCommitment();

        box.refunded = true;
        uint256 amount = box.amount;

        if (box.token == address(0)) {
            _sendNative(box.sender, amount);
        } else {
            IERC20(box.token).safeTransfer(box.sender, amount);
        }

        emit BoxRefunded(boxId, box.sender, amount);
    }

    // -------------------------------------------------------------------------
    // Admin
    // -------------------------------------------------------------------------

    function setProtocolFee(uint256 newBps) external onlyOwner {
        if (newBps > 1000) revert InvalidFee();
        emit FeeUpdated(protocolFeeBps, newBps);
        protocolFeeBps = newBps;
    }

    function setFeeRecipient(address newRecipient) external onlyOwner {
        if (newRecipient == address(0)) revert ZeroAddress();
        emit FeeRecipientUpdated(feeRecipient, newRecipient);
        feeRecipient = newRecipient;
    }

    function pause() external onlyOwner { _pause(); }
    function unpause() external onlyOwner { _unpause(); }

    // -------------------------------------------------------------------------
    // View helpers
    // -------------------------------------------------------------------------

    function getBox(bytes32 boxId) external view returns (GiftBox memory) {
        return giftBoxes[boxId];
    }

    function computeCommitment(bytes32 secret, address recipient) external pure returns (bytes32) {
        return keccak256(abi.encodePacked(secret, recipient));
    }

    function computeBoxId(address sender, uint256 nonce) external pure returns (bytes32) {
        return keccak256(abi.encodePacked(sender, nonce));
    }

    // -------------------------------------------------------------------------
    // Internal
    // -------------------------------------------------------------------------

    function _sendNative(address to, uint256 amount) internal {
        (bool ok,) = to.call{value: amount}("");
        if (!ok) revert NativeTransferFailed();
    }
}
