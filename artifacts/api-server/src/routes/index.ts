import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import modulesRouter from "./modules";
import usersRouter from "./users";
import crmRouter from "./crm";
import warehouseRouter from "./warehouse";
import posRouter from "./pos";
import reportsRouter from "./reports";
import notificationsRouter from "./notifications";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(modulesRouter);
router.use(usersRouter);
router.use(crmRouter);
router.use(warehouseRouter);
router.use(posRouter);
router.use(reportsRouter);
router.use(notificationsRouter);

export default router;
