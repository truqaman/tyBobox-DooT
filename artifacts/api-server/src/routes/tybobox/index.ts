import { Router } from "express";
import webhookRouter from "./webhooks";
import boxRouter from "./boxes";
import relayRouter from "./relay";
import gelatoRouter from "./gelato";

const router = Router();

router.use("/boxes", boxRouter);
router.use("/webhooks", webhookRouter);
router.use("/relay", relayRouter);
router.use("/gelato", gelatoRouter);

export default router;
