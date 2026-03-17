import { Router, type IRouter } from "express";
import healthRouter from "./health.js";
import authRouter from "./auth.js";
import modulesRouter from "./modules.js";
import usersRouter from "./users.js";
import clientsRouter from "./clients.js";
import warehouseRouter from "./warehouse.js";
import ordersRouter from "./orders.js";
import suppliersRouter from "./suppliers.js";
import financeRouter from "./finance.js";
import supplierOrdersRouter from "./supplier_orders.js";
import reportsRouter from "./reports.js";
import notificationsRouter from "./notifications.js";
import adminRouter from "./admin.js";
import referencesRouter from "./references.js";
import trashRouter from "./trash.js";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(modulesRouter);
router.use(usersRouter);
router.use(clientsRouter);
router.use(warehouseRouter);
router.use(ordersRouter);
router.use(suppliersRouter);
router.use(financeRouter);
router.use(supplierOrdersRouter);
router.use(reportsRouter);
router.use(notificationsRouter);
router.use(adminRouter);
router.use(referencesRouter);
router.use(trashRouter);

export default router;
