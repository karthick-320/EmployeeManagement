import express from "express";
import { conn } from "../db/connection.mjs";
import { calculateCurrentPayroll } from "../payrollService.mjs";

const router = express.Router();

const promiseConn = conn.promise();

const EMP_TABLE = process.env.EmployeeTable_Name || "Employees";
const SALARY_STRUCTURE_TABLE = "payroll_structure";
const BANK_TABLE = process.env.BankTable_Name || "BankDetails";
const PAYROLL_TABLE = process.env.PayrollTable_Name || "Payroll";
const DESIGNATION_TABLE = process.env.DesignationLookup_Table;


const escapedEmp = conn.escapeId(EMP_TABLE);
const escapedStructure = conn.escapeId(SALARY_STRUCTURE_TABLE);
const escapedBank = conn.escapeId(BANK_TABLE);
const escapedPayroll = conn.escapeId(PAYROLL_TABLE);
const escapedDesignation = conn.escapeId(DESIGNATION_TABLE);

async function getEmployeeAndStructure(uuid) {
  const query = `
    SELECT 
      e.id, e.annual_ctc, e.pan,
      d.name AS designation, 
      s.* FROM ${escapedEmp} e
    LEFT JOIN ${escapedStructure} s ON e.salary_structure_id = s.id
    LEFT JOIN ${escapedDesignation} d ON e.designation_id = d.id
    WHERE e.uuid = ?`; 
  const [rows] = await promiseConn.query(query, [uuid]);

  if (rows.length === 0) {
    const err = new Error("Employee not found.");
    err.statusCode = 404;
    throw err;
  }

  const data = rows[0];

  if (!data.category_name) {
    const err = new Error(
      `Employee (UUID: ${uuid}) is missing a salary structure.`
    );
    err.statusCode = 400;
    throw err;
  }
  if (!data.designation) {
    const err = new Error(`Employee (UUID: ${uuid}) is missing a designation.`);
    err.statusCode = 400;
    throw err;
  }

  const employeeDataForCalc = {
    annual_ctc: data.annual_ctc,
    designation: data.designation,
  };
  const structureDataForCalc = data;
  const fullEmployeeData = data; 

  return { employeeDataForCalc, structureDataForCalc, fullEmployeeData };
}


async function getOrCreatePayroll(
  employeeId, 
  payPeriodStart,
  payPeriodEnd,
  employeeData,
  structureData
) {

  const findQuery = `SELECT * FROM ${escapedPayroll} WHERE employee_id = ? AND pay_period_start = ?`;
  const [existing] = await promiseConn.query(findQuery, [
    employeeId,
    payPeriodStart,
  ]);

  if (existing.length > 0) {
    return existing[0];
  }

  const newPayslipData = calculateCurrentPayroll(employeeData, structureData);

  const insertQuery = `
    INSERT INTO ${escapedPayroll} 
      (employee_id, pay_period_start, pay_period_end, monthly_ctc, basic_pay, hra, 
      fixed_allowances, gross_salary, pf_deduction, tds_deduction, 
      other_deductions, total_deductions, net_salary, payment_status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

  await promiseConn.query(insertQuery, [
    employeeId, 
    payPeriodStart,
    payPeriodEnd,
    newPayslipData.monthly_ctc,
    newPayslipData.basic_pay,
    newPayslipData.hra,
    newPayslipData.special_allowance,
    newPayslipData.gross_salary,
    newPayslipData.pf_deduction,
    newPayslipData.tds_deduction,
    newPayslipData.other_deductions,
    newPayslipData.total_deductions,
    newPayslipData.net_salary,
    newPayslipData.payment_status,
  ]);

  return newPayslipData;
}


async function getPayrollDashboardDetails(employeeId) {

  const [bankRows, historyRows] = await Promise.all([

    promiseConn.query(
      `SELECT bank_name, account_number FROM ${escapedBank} WHERE employee_id = ? AND is_primary = TRUE`,
      [employeeId]
    ),

    promiseConn.query(
      `SELECT pay_period_start, gross_salary, total_deductions, net_salary, payment_status 
       FROM ${escapedPayroll} 
       WHERE employee_id = ? 
       ORDER BY pay_period_start DESC
       LIMIT 6`,
      [employeeId]
    ),
  ]);

  const bankDetails = bankRows[0].length > 0 ? bankRows[0][0] : null;
  const payrollHistory = historyRows[0];
  return { bankDetails, payrollHistory };
}


function formatPayrollResponse(
  currentPayslip,
  employee,
  bankDetails,
  payrollHistory,
  now,
  payPeriodEnd
) {
  const payPeriod = now.toLocaleString("default", {
    month: "long",
    year: "numeric",
  });
  const nextPayDate = payPeriodEnd.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return {
    currentPayCycle: {
      ...currentPayslip,
      payPeriod: payPeriod,
      nextPayDate: nextPayDate,
    },
    annualCompensation: {
      annualCTC: employee.annual_ctc,
      pan: employee.pan ? `***-**-${employee.pan.slice(-4)}` : "N/A",
      pfStatus: "Enrolled",
    },
    bankDetails: {
      name: bankDetails?.bank_name || "N/A",
      accountNumber: bankDetails?.account_number
        ? `***${bankDetails.account_number.slice(-4)}`
        : "N/A",
    },
    payrollHistory,
  };
}


router.get("/api/payroll/:uuid", async (req, res) => {
  const { uuid } = req.params; 

  if (!uuid) {
    return res.status(400).json({ message: "Employee UUID is required." });
  }

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const payPeriodStart = new Date(currentYear, currentMonth, 1);
  const payPeriodEnd = new Date(currentYear, currentMonth + 1, 0);

  try {
   
    const { employeeDataForCalc, structureDataForCalc, fullEmployeeData } =
      await getEmployeeAndStructure(uuid); 


    const employeeId = fullEmployeeData.id;
    const currentPayslip = await getOrCreatePayroll(
      employeeId,
      payPeriodStart,
      payPeriodEnd,
      employeeDataForCalc,
      structureDataForCalc
    );

   
    const { bankDetails, payrollHistory } = await getPayrollDashboardDetails(
      employeeId 
    );


    const responsePayload = formatPayrollResponse(
      currentPayslip,
      fullEmployeeData,
      bankDetails,
      payrollHistory,
      now,
      payPeriodEnd
    );

    res.status(200).json(responsePayload);
  } catch (err) {
    console.error("Error fetching payroll data:", err);
    if (err.statusCode) {
      return res.status(err.statusCode).json({ message: err.message });
    }
    if (err.message.includes("Invalid employee data")) {
      return res.status(400).json({ message: err.message });
    }
    res.status(500).json({ message: "Internal server error" });
  }
});

router.get("/api/employees/:uuid/payroll-history", async (req, res) => {
  const { uuid } = req.params; 

  if (!uuid) {
    return res.status(400).json({ message: "Employee UUID is required." });
  }

  try {
  
    const [empRows] = await promiseConn.query(
      `SELECT id FROM ${escapedEmp} WHERE uuid = ?`,
      [uuid]
    );

    if (empRows.length === 0) {
      return res.status(404).json({ message: "Employee not found." });
    }

    const employeeId = empRows[0].id;


    const query = `
      SELECT 
        id,
        DATE_FORMAT(pay_period_start, '%d/%m/%Y') AS pay_period_start,
        DATE_FORMAT(pay_period_end, '%d/%m/%Y') AS pay_period_end,
        DATE_FORMAT(payment_date, '%d/%m/%Y') AS payment_date,
        gross_salary,
        total_deductions,
        net_salary
      FROM 
        ${escapedPayroll} 
      WHERE 
        employee_id = ? AND payment_status = 'paid'
      ORDER BY 
        pay_period_start DESC;
    `;

    const [historyRows] = await promiseConn.query(query, [employeeId]);
    res.status(200).json(historyRows);
  } catch (err) {
    console.error("Error fetching payroll history:", err);
    res.status(500).json({ message: "Internal server error" });
  }
});

export default router;
