import { ethers, network } from "hardhat";
import * as fs from "fs";
import * as path from "path";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log(`\n[tyBoBox] Deploying on network: ${network.name}`);
  console.log(`Deployer: ${deployer.address}`);
  console.log(`Balance:  ${ethers.formatEther(await ethers.provider.getBalance(deployer.address))} ETH/MATIC\n`);

  // ── Fee config ──────────────────────────────────────────────────────────────
  const FEE_RECIPIENT = process.env.FEE_RECIPIENT ?? deployer.address;
  const FEE_BPS       = 100n; // 1 %

  // ── TyBoBox core ────────────────────────────────────────────────────────────
  console.log("Deploying TyBoBox...");
  const TyBoBoxFactory = await ethers.getContractFactory("TyBoBox");
  const tyBoBox = await TyBoBoxFactory.deploy(FEE_RECIPIENT, FEE_BPS);
  await tyBoBox.waitForDeployment();
  const tyBoBoxAddr = await tyBoBox.getAddress();
  console.log(`✓ TyBoBox:          ${tyBoBoxAddr}`);

  // ── OFT (LayerZero cross-chain gifts) ───────────────────────────────────────
  console.log("Deploying TyBoBoxOFT...");
  const OFTFactory = await ethers.getContractFactory("TyBoBoxOFT");
  const oft = await OFTFactory.deploy(tyBoBoxAddr);
  await oft.waitForDeployment();
  const oftAddr = await oft.getAddress();
  console.log(`✓ TyBoBoxOFT:       ${oftAddr}`);

  // ── Persist addresses ────────────────────────────────────────────────────────
  const addresses = {
    network: network.name,
    chainId: (await ethers.provider.getNetwork()).chainId.toString(),
    deployedAt: new Date().toISOString(),
    deployer: deployer.address,
    contracts: {
      TyBoBox:    tyBoBoxAddr,
      TyBoBoxOFT: oftAddr,
    },
  };

  const outDir = path.join(__dirname, "../deployments");
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, `${network.name}.json`);
  fs.writeFileSync(outFile, JSON.stringify(addresses, null, 2));

  console.log(`\n✓ Deployment saved → ${outFile}`);
  console.log("\n=== DEPLOYMENT REPORT ===");
  console.log(JSON.stringify(addresses, null, 2));
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
