import { Router } from "express";
import { verifyVincentAppUserJWT } from "@lit-protocol/vincent-app-sdk/jwt";

const router = Router();

router.post("/verify", async (req, res) => {
  const auth = req.headers.authorization ?? "";
  const jwt = auth.startsWith("Bearer ") ? auth.slice(7) : "";

  if (!jwt) {
    res.status(401).json({ error: "Missing Bearer JWT" });
    return;
  }

  const appId = parseInt(process.env.VINCENT_APP_ID ?? "0");
  const expectedAudience = process.env.VINCENT_EXPECTED_AUDIENCE ?? req.headers.origin ?? "";

  if (!appId) {
    res.status(503).json({ error: "VINCENT_APP_ID not configured on server" });
    return;
  }

  try {
    const verified = await verifyVincentAppUserJWT({
      jwt,
      expectedAudience,
      requiredAppId: appId,
    });
    res.json({ valid: true, payload: verified });
  } catch (err: any) {
    req.log.warn({ err: err.message }, "Vincent JWT verification failed");
    res.status(401).json({ error: "Invalid or expired JWT", detail: err.message });
  }
});

router.get("/config", (_req, res) => {
  res.json({
    appId: process.env.VINCENT_APP_ID ?? null,
    network: process.env.VINCENT_NETWORK ?? "datil",
    delegateeAddress: process.env.VINCENT_DELEGATEE_ADDRESS ?? null,
  });
});

export default router;
