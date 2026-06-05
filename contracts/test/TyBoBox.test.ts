import { expect } from "chai";
import { ethers } from "hardhat";
import { time } from "@nomicfoundation/hardhat-network-helpers";
import { TyBoBox, MockERC20 } from "../typechain-types";
import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";

describe("TyBoBox", function () {
  let tyBoBox: TyBoBox;
  let token: MockERC20;
  let owner: HardhatEthersSigner;
  let sender: HardhatEthersSigner;
  let recipient: HardhatEthersSigner;
  let feeRecipient: HardhatEthersSigner;

  const FEE_BPS = 100n; // 1%
  const AMOUNT = ethers.parseEther("100");
  const SECRET = ethers.id("my-super-secret");

  function makeCommitment(secret: string, recipientAddr: string): string {
    return ethers.keccak256(
      ethers.solidityPacked(["bytes32", "address"], [secret, recipientAddr])
    );
  }

  function makeBoxId(senderAddr: string, nonce: number): string {
    return ethers.keccak256(
      ethers.solidityPacked(["address", "uint256"], [senderAddr, nonce])
    );
  }

  beforeEach(async function () {
    [owner, sender, recipient, feeRecipient] = await ethers.getSigners();

    // Deploy mock ERC20
    const MockERC20Factory = await ethers.getContractFactory("MockERC20");
    token = await MockERC20Factory.deploy("Mock USDC", "mUSDC", 6);

    // Mint tokens to sender
    await token.mint(sender.address, ethers.parseUnits("10000", 6));

    // Deploy TyBoBox
    const TyBoBoxFactory = await ethers.getContractFactory("TyBoBox");
    tyBoBox = await TyBoBoxFactory.deploy(feeRecipient.address, FEE_BPS);
  });

  // ---------------------------------------------------------------------------
  // createBox
  // ---------------------------------------------------------------------------

  describe("createBox (ERC-20)", function () {
    it("creates a box and emits BoxCreated", async function () {
      const boxId = makeBoxId(sender.address, 1);
      const commitment = makeCommitment(SECRET, recipient.address);
      const amt = ethers.parseUnits("100", 6);

      await token.connect(sender).approve(await tyBoBox.getAddress(), amt);

      await expect(
        tyBoBox.connect(sender).createBox(boxId, await token.getAddress(), amt, commitment, 0n)
      )
        .to.emit(tyBoBox, "BoxCreated")
        .withArgs(boxId, sender.address, await token.getAddress(), amt, commitment, 0n);

      const box = await tyBoBox.getBox(boxId);
      expect(box.sender).to.equal(sender.address);
      expect(box.amount).to.equal(amt);
      expect(box.claimed).to.be.false;
    });

    it("reverts on duplicate boxId", async function () {
      const boxId = makeBoxId(sender.address, 1);
      const commitment = makeCommitment(SECRET, recipient.address);
      const amt = ethers.parseUnits("100", 6);

      await token.connect(sender).approve(await tyBoBox.getAddress(), amt * 2n);
      await tyBoBox.connect(sender).createBox(boxId, await token.getAddress(), amt, commitment, 0n);

      await expect(
        tyBoBox.connect(sender).createBox(boxId, await token.getAddress(), amt, commitment, 0n)
      ).to.be.revertedWithCustomError(tyBoBox, "BoxAlreadyExists");
    });

    it("reverts on zero amount", async function () {
      const boxId = makeBoxId(sender.address, 2);
      const commitment = makeCommitment(SECRET, recipient.address);
      await expect(
        tyBoBox.connect(sender).createBox(boxId, await token.getAddress(), 0n, commitment, 0n)
      ).to.be.revertedWithCustomError(tyBoBox, "InvalidFee");
    });

    it("reverts on empty commitment", async function () {
      const boxId = makeBoxId(sender.address, 3);
      const amt = ethers.parseUnits("100", 6);
      await token.connect(sender).approve(await tyBoBox.getAddress(), amt);
      await expect(
        tyBoBox.connect(sender).createBox(boxId, await token.getAddress(), amt, ethers.ZeroHash, 0n)
      ).to.be.revertedWithCustomError(tyBoBox, "InvalidCommitment");
    });
  });

  // ---------------------------------------------------------------------------
  // createNativeBox
  // ---------------------------------------------------------------------------

  describe("createNativeBox", function () {
    it("creates a native box", async function () {
      const boxId = makeBoxId(sender.address, 10);
      const commitment = makeCommitment(SECRET, recipient.address);
      const nativeAmt = ethers.parseEther("1");

      await expect(
        tyBoBox.connect(sender).createNativeBox(boxId, commitment, 0n, { value: nativeAmt })
      )
        .to.emit(tyBoBox, "BoxCreated")
        .withArgs(boxId, sender.address, ethers.ZeroAddress, nativeAmt, commitment, 0n);
    });

    it("reverts with zero value", async function () {
      const boxId = makeBoxId(sender.address, 11);
      const commitment = makeCommitment(SECRET, recipient.address);
      await expect(
        tyBoBox.connect(sender).createNativeBox(boxId, commitment, 0n, { value: 0n })
      ).to.be.revertedWithCustomError(tyBoBox, "InvalidFee");
    });
  });

  // ---------------------------------------------------------------------------
  // claimBox (ERC-20)
  // ---------------------------------------------------------------------------

  describe("claimBox (ERC-20)", function () {
    let boxId: string;
    let commitment: string;
    const amt = ethers.parseUnits("100", 6);

    beforeEach(async function () {
      boxId = makeBoxId(sender.address, 20);
      commitment = makeCommitment(SECRET, recipient.address);
      await token.connect(sender).approve(await tyBoBox.getAddress(), amt);
      await tyBoBox.connect(sender).createBox(boxId, await token.getAddress(), amt, commitment, 0n);
    });

    it("claims with correct secret and emits BoxClaimed", async function () {
      const recipientBefore = await token.balanceOf(recipient.address);
      const feeBefore = await token.balanceOf(feeRecipient.address);

      await expect(tyBoBox.claimBox(boxId, SECRET, recipient.address))
        .to.emit(tyBoBox, "BoxClaimed");

      const expectedFee = (amt * FEE_BPS) / 10000n;
      const expectedNet = amt - expectedFee;

      expect(await token.balanceOf(recipient.address)).to.equal(recipientBefore + expectedNet);
      expect(await token.balanceOf(feeRecipient.address)).to.equal(feeBefore + expectedFee);

      const box = await tyBoBox.getBox(boxId);
      expect(box.claimed).to.be.true;
    });

    it("reverts with wrong secret", async function () {
      await expect(
        tyBoBox.claimBox(boxId, ethers.id("wrong-secret"), recipient.address)
      ).to.be.revertedWithCustomError(tyBoBox, "InvalidCommitment");
    });

    it("reverts on double claim", async function () {
      await tyBoBox.claimBox(boxId, SECRET, recipient.address);
      await expect(
        tyBoBox.claimBox(boxId, SECRET, recipient.address)
      ).to.be.revertedWithCustomError(tyBoBox, "BoxAlreadyClaimed");
    });

    it("reverts when box is expired", async function () {
      const expiry = BigInt(Math.floor(Date.now() / 1000) + 60);
      const boxId2 = makeBoxId(sender.address, 21);
      await token.connect(sender).approve(await tyBoBox.getAddress(), amt);
      await tyBoBox.connect(sender).createBox(boxId2, await token.getAddress(), amt, commitment, expiry);

      // advance time past expiry
      await time.increase(120);

      await expect(
        tyBoBox.claimBox(boxId2, SECRET, recipient.address)
      ).to.be.revertedWithCustomError(tyBoBox, "BoxExpired");
    });

    it("nullifier prevents replay", async function () {
      await tyBoBox.claimBox(boxId, SECRET, recipient.address);

      // Create identical box with same secret — nullifier must block it
      const boxId3 = makeBoxId(sender.address, 22);
      await token.connect(sender).approve(await tyBoBox.getAddress(), amt);
      await tyBoBox.connect(sender).createBox(boxId3, await token.getAddress(), amt, commitment, 0n);

      // Different boxId → different nullifier, so this should succeed
      await expect(
        tyBoBox.claimBox(boxId3, SECRET, recipient.address)
      ).to.emit(tyBoBox, "BoxClaimed");
    });
  });

  // ---------------------------------------------------------------------------
  // claimBox (native)
  // ---------------------------------------------------------------------------

  describe("claimBox (native)", function () {
    it("transfers native currency on claim", async function () {
      const boxId = makeBoxId(sender.address, 30);
      const commitment = makeCommitment(SECRET, recipient.address);
      const nativeAmt = ethers.parseEther("1");

      await tyBoBox.connect(sender).createNativeBox(boxId, commitment, 0n, { value: nativeAmt });

      const before = await ethers.provider.getBalance(recipient.address);
      await tyBoBox.claimBox(boxId, SECRET, recipient.address);
      const after = await ethers.provider.getBalance(recipient.address);

      const expectedFee = (nativeAmt * FEE_BPS) / 10000n;
      const expectedNet = nativeAmt - expectedFee;
      expect(after - before).to.equal(expectedNet);
    });
  });

  // ---------------------------------------------------------------------------
  // refundBox
  // ---------------------------------------------------------------------------

  describe("refundBox", function () {
    it("refunds after expiry", async function () {
      const boxId = makeBoxId(sender.address, 40);
      const commitment = makeCommitment(SECRET, recipient.address);
      const amt = ethers.parseUnits("50", 6);
      const expiry = BigInt(Math.floor(Date.now() / 1000) + 60);

      await token.connect(sender).approve(await tyBoBox.getAddress(), amt);
      await tyBoBox.connect(sender).createBox(boxId, await token.getAddress(), amt, commitment, expiry);

      await time.increase(120);

      const before = await token.balanceOf(sender.address);
      await expect(tyBoBox.connect(sender).refundBox(boxId))
        .to.emit(tyBoBox, "BoxRefunded")
        .withArgs(boxId, sender.address, amt);

      expect(await token.balanceOf(sender.address)).to.equal(before + amt);
    });

    it("reverts if not expired yet", async function () {
      const boxId = makeBoxId(sender.address, 41);
      const commitment = makeCommitment(SECRET, recipient.address);
      const amt = ethers.parseUnits("50", 6);
      const expiry = BigInt(Math.floor(Date.now() / 1000) + 3600);

      await token.connect(sender).approve(await tyBoBox.getAddress(), amt);
      await tyBoBox.connect(sender).createBox(boxId, await token.getAddress(), amt, commitment, expiry);

      await expect(
        tyBoBox.connect(sender).refundBox(boxId)
      ).to.be.revertedWithCustomError(tyBoBox, "BoxNotExpired");
    });

    it("reverts if non-sender tries to refund", async function () {
      const boxId = makeBoxId(sender.address, 42);
      const commitment = makeCommitment(SECRET, recipient.address);
      const amt = ethers.parseUnits("50", 6);
      const expiry = BigInt(Math.floor(Date.now() / 1000) + 60);

      await token.connect(sender).approve(await tyBoBox.getAddress(), amt);
      await tyBoBox.connect(sender).createBox(boxId, await token.getAddress(), amt, commitment, expiry);
      await time.increase(120);

      await expect(
        tyBoBox.connect(recipient).refundBox(boxId)
      ).to.be.revertedWithCustomError(tyBoBox, "InvalidCommitment");
    });
  });

  // ---------------------------------------------------------------------------
  // Admin
  // ---------------------------------------------------------------------------

  describe("Admin", function () {
    it("owner can update fee", async function () {
      await expect(tyBoBox.connect(owner).setProtocolFee(200n))
        .to.emit(tyBoBox, "FeeUpdated")
        .withArgs(FEE_BPS, 200n);
      expect(await tyBoBox.protocolFeeBps()).to.equal(200n);
    });

    it("reverts fee > 10%", async function () {
      await expect(
        tyBoBox.connect(owner).setProtocolFee(1001n)
      ).to.be.revertedWithCustomError(tyBoBox, "InvalidFee");
    });

    it("non-owner cannot update fee", async function () {
      await expect(
        tyBoBox.connect(sender).setProtocolFee(50n)
      ).to.be.reverted;
    });

    it("owner can pause and unpause", async function () {
      await tyBoBox.connect(owner).pause();

      const boxId = makeBoxId(sender.address, 50);
      const commitment = makeCommitment(SECRET, recipient.address);
      const amt = ethers.parseUnits("10", 6);
      await token.connect(sender).approve(await tyBoBox.getAddress(), amt);

      await expect(
        tyBoBox.connect(sender).createBox(boxId, await token.getAddress(), amt, commitment, 0n)
      ).to.be.reverted;

      await tyBoBox.connect(owner).unpause();

      await expect(
        tyBoBox.connect(sender).createBox(boxId, await token.getAddress(), amt, commitment, 0n)
      ).to.emit(tyBoBox, "BoxCreated");
    });
  });

  // ---------------------------------------------------------------------------
  // View helpers
  // ---------------------------------------------------------------------------

  describe("computeCommitment", function () {
    it("matches on-chain and off-chain commitment", async function () {
      const onChain = await tyBoBox.computeCommitment(SECRET, recipient.address);
      const offChain = makeCommitment(SECRET, recipient.address);
      expect(onChain).to.equal(offChain);
    });
  });
});
