import { Router, type IRouter } from "express";
import healthRouter from "./health";
import tyboboxRouter from "./tybobox";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/tybobox", tyboboxRouter);

export default router;
