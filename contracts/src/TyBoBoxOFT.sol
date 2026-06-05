// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title TyBoBoxOFT
 * @notice LayerZero OFT (Omnichain Fungible Token) wrapper that lets gift boxes
 *         be sent across chains. The wrapped token represents a cross-chain claim
 *         ticket for a TyBoBox gift.
 *
 * LayerZero V2 OFT interface is stubbed here so this compiles without the full
 * LayerZero SDK. Replace the stub with the real @layerzerolabs/lz-evm-oapp-v2
 * OFT base contract once you have the SDK installed.
 */

// Minimal stub — replace with:
//   import { OFT } from "@layerzerolabs/lz-evm-oapp-v2/contracts/oft/OFT.sol";
abstract contract OFTStub {
    function _send(
        uint32 dstEid,
        bytes memory to,
        uint256 amount,
        bytes memory options
    ) internal virtual returns (bytes32 guid) {}
}

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract TyBoBoxOFT is ERC20, Ownable, OFTStub {
    address public tyBoBoxCore;

    event CrossChainGiftSent(
        bytes32 indexed boxId,
        uint32  dstChainId,
        address sender,
        uint256 amount
    );

    error NotTyBoBoxCore();

    modifier onlyCore() {
        if (msg.sender != tyBoBoxCore) revert NotTyBoBoxCore();
        _;
    }

    constructor(address _tyBoBoxCore) ERC20("TyBoBox Gift Token", "TYBGT") Ownable(msg.sender) {
        tyBoBoxCore = _tyBoBoxCore;
    }

    /**
     * @notice Mint a cross-chain gift ticket when a box is created.
     */
    function mintGiftTicket(address to, uint256 amount) external onlyCore {
        _mint(to, amount);
    }

    /**
     * @notice Burn the ticket and bridge the gift to another chain via LayerZero.
     * @param boxId     The source box identifier (for event tracing)
     * @param dstEid    LayerZero endpoint ID of the destination chain
     * @param recipient ABI-encoded destination address
     * @param amount    Amount to bridge
     * @param options   LayerZero messaging options (gas, value)
     */
    function sendGiftCrossChain(
        bytes32 boxId,
        uint32  dstEid,
        bytes   calldata recipient,
        uint256 amount,
        bytes   calldata options
    ) external payable {
        _burn(msg.sender, amount);
        bytes32 guid = _send(dstEid, recipient, amount, options);
        emit CrossChainGiftSent(boxId, dstEid, msg.sender, amount);
        // guid suppressed lint
        (guid);
    }

    function setTyBoBoxCore(address newCore) external onlyOwner {
        tyBoBoxCore = newCore;
    }
}
