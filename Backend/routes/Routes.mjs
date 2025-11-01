import express from "express";
import loginRoute from "./loginRoute.mjs";
import signupRoute from "./signupRoute.mjs";
import leaveRoute from "./leaveRoute.mjs";
import dashboardRoute from "./dashboardRoute.mjs";
import employeeDetail from "./EmployeeDetailRoute.mjs";
import payrollRoute from './payrollRoute.mjs'

const router = express.Router();

router.use(loginRoute);
router.use(signupRoute);
router.use(leaveRoute);
router.use(dashboardRoute);
router.use(employeeDetail);
router.use(payrollRoute);

export default router;
