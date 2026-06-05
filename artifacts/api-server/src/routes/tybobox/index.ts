import { Router } from "express";
import webhookRouter from "./webhooks";
import boxRouter from "./boxes";
import relayRouter from "./relay";
import gelatoRouter from "./gelato";
import indexedRouter from "./indexed";

const router = Router();

router.use("/boxes", boxRouter);
router.use("/webhooks", webhookRouter);
router.use("/relay", relayRouter);
router.use("/gelato", gelatoRouter);
router.use("/indexed", indexedRouter);

export default router;
