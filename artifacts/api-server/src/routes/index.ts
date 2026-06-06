import { Router, type IRouter } from "express";
import healthRouter from "./health";
import tyboboxRouter from "./tybobox";
import vincentRouter from "./vincent";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/tybobox", tyboboxRouter);
router.use("/vincent", vincentRouter);

export default router;
