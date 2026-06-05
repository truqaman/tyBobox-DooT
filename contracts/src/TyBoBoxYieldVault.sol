// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title TyBoBoxYieldVault
 * @notice While a gift box sits unclaimed, tokens can be deposited into a yield
 *         strategy (e.g., Aave on Polygon). The recipient gets principal + accrued yield.
 *         This contract is a minimal abstraction – it delegates to an external
 *         IYieldStrategy that the operator controls (Gelato-managed rebalancing).
 */
interface IYieldStrategy {
    function deposit(address token, uint256 amount) external returns (uint256 shares);
    function withdraw(address token, uint256 shares) external returns (uint256 amount);
    function balanceOf(address token, uint256 shares) external view returns (uint256);
}

contract TyBoBoxYieldVault is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    IYieldStrategy public yieldStrategy;

    struct VaultPosition {
        address token;
        uint256 shares;
        uint256 principal;
        bool    active;
    }

    mapping(bytes32 => VaultPosition) public positions;  // boxId => position

    event StrategyUpdated(address oldStrategy, address newStrategy);
    event Deposited(bytes32 indexed boxId, address token, uint256 amount, uint256 shares);
    event Withdrawn(bytes32 indexed boxId, uint256 shares, uint256 received);

    error NotTyBoBox();
    error PositionAlreadyActive();
    error NoActivePosition();

    address public tyBoBox;

    modifier onlyTyBoBox() {
        if (msg.sender != tyBoBox) revert NotTyBoBox();
        _;
    }

    constructor(address _tyBoBox, address _yieldStrategy) Ownable(msg.sender) {
        tyBoBox = _tyBoBox;
        yieldStrategy = IYieldStrategy(_yieldStrategy);
    }

    function depositForBox(bytes32 boxId, address token, uint256 amount)
        external onlyTyBoBox nonReentrant
    {
        if (positions[boxId].active) revert PositionAlreadyActive();

        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);
        IERC20(token).approve(address(yieldStrategy), amount);
        uint256 shares = yieldStrategy.deposit(token, amount);

        positions[boxId] = VaultPosition({
            token:     token,
            shares:    shares,
            principal: amount,
            active:    true
        });

        emit Deposited(boxId, token, amount, shares);
    }

    function withdrawForBox(bytes32 boxId) external onlyTyBoBox nonReentrant returns (uint256 received) {
        VaultPosition storage pos = positions[boxId];
        if (!pos.active) revert NoActivePosition();

        received = yieldStrategy.withdraw(pos.token, pos.shares);
        pos.active = false;

        IERC20(pos.token).safeTransfer(tyBoBox, received);

        emit Withdrawn(boxId, pos.shares, received);
    }

    function getPositionValue(bytes32 boxId) external view returns (uint256) {
        VaultPosition memory pos = positions[boxId];
        if (!pos.active) return 0;
        return yieldStrategy.balanceOf(pos.token, pos.shares);
    }

    function setYieldStrategy(address newStrategy) external onlyOwner {
        emit StrategyUpdated(address(yieldStrategy), newStrategy);
        yieldStrategy = IYieldStrategy(newStrategy);
    }
}
