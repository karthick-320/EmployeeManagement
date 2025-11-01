import dotenv from "dotenv";
dotenv.config();
import express from "express";
import multer from "multer";
import bcrypt from "bcrypt";
import fs from "fs";
import path from "path";
import { conn } from "../db/connection.mjs";
import { randomUUID } from "crypto"; 

const router = express.Router();
router.use(express.json());


const USER_TABLE = process.env.UserTable_Name;
const EMP_TABLE = process.env.EmployeeTable_Name;
const BANK_TABLE = process.env.BankTable_Name;
const CONTACT_TABLE = process.env.EmergencyContact_Name;
const DEPT_TABLE = process.env.DepartmentLookup_Table;
const DESIGNATION_TABLE = process.env.DesignationLookup_Table;
const PAYROLL_STRUCTURE_TABLE =
  process.env.SalaryStructureTable_Name || "payroll_structure";


const uploadDir = path.join(process.cwd(), "uploads/profilePics");
fs.mkdirSync(uploadDir, { recursive: true });
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const safeName = file.originalname
      .replace(/\s+/g, "-")
      .replace(/[^a-zA-Z0-9._-]/g, "");
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, `${uniqueSuffix}-${safeName}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });



async function getOrCreateLookupId(promiseConn, tableName, name) {
  if (!name || name.trim() === "") return null;
  const escapedTable = conn.escapeId(tableName);
  const [existingRows] = await promiseConn.query(
    `SELECT id FROM ${escapedTable} WHERE name = ?`,
    [name]
  );
  if (existingRows.length > 0) {
    return existingRows[0].id;
  }
  const [insertResult] = await promiseConn.query(
    `INSERT INTO ${escapedTable} (name) VALUES (?)`,
    [name]
  );
  return insertResult.insertId;
}

async function getStructureIdByName(promiseConn, structureName) {
  if (!structureName || structureName.trim() === "") {
    throw new Error("Salary structure is required and was not provided.");
  }

  const escapedTable = conn.escapeId(PAYROLL_STRUCTURE_TABLE);

  const [rows] = await promiseConn.query(
    `SELECT id FROM ${escapedTable} WHERE category_name = ?`,
    [structureName]
  );

  if (rows.length > 0) {
    return rows[0].id;
  }

  throw new Error(
    `Invalid salary structure: '${structureName}' was not found.`
  );
}



router.post("/api/signup", upload.single("profile_pic"), async (req, res) => {
  console.log("Received Form Body:", req.body);

  const {
    department_name,
    designation_name,
    salary_structure_name,
    reporting_manager_id,
    email,
    password,
    role,
    first_name,
    last_name,
    phone,
    dob,
    marital_status,
    blood_type,
    native,
    pan,
    aadhaar,
    residential_address,
    permanent_address,
    joining_date,
    work_email,
    employee_type,
    work_mode,
    office_branch,
    work_shift,
    annual_ctc,
    tax_regime,
    uan,
    bank_name,
    account_number,
    ifsc_code,
    emergency_name,
    emergency_relationship,
    emergency_phone,
    status,
  } = req.body;

  if (!email || !password || !first_name || !last_name) {
    return res.status(400).json({ message: "Required fields are missing." });
  }

  const promiseConn = conn.promise();

  try {
    const pepperedPassword = password + process.env.PEPPER;
    const hashedPassword = await bcrypt.hash(pepperedPassword, 10);
    await promiseConn.beginTransaction();

    
    const departmentId = await getOrCreateLookupId(
      promiseConn,
      DEPT_TABLE,
      department_name
    );
    const designationId = await getOrCreateLookupId(
      promiseConn,
      DESIGNATION_TABLE,
      designation_name
    );
    const salaryStructureId = await getStructureIdByName(
      promiseConn,
      salary_structure_name
    );

    
    const [userResult] = await promiseConn.query(
      `INSERT INTO ${conn.escapeId(
        USER_TABLE
      )} (email, password_hash, role) VALUES (?, ?, ?)`,
      [email, hashedPassword, role || "employee"]
    );
    const userId = userResult.insertId;

    
    const profile_pic = req.file
      ? `/uploads/profilePics/${req.file.filename}`
      : null;

    
    const newEmployeeUUID = randomUUID();

    
    const insertEmployeeQuery = `
      INSERT INTO ${conn.escapeId(EMP_TABLE)}
      (user_id, uuid, first_name, last_name, phone, dob, marital_status, blood_type, native, pan, aadhaar, residential_address, permanent_address,
       joining_date, work_email, department_id, designation_id, employee_type, work_mode, office_branch, work_shift, reporting_manager_id,
       salary_structure_id, annual_ctc, tax_regime, uan, status, profile_pic)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    
    const [employeeResult] = await promiseConn.query(insertEmployeeQuery, [
      userId,
      newEmployeeUUID, 
      first_name,
      last_name,
      phone,
      dob,
      marital_status,
      blood_type,
      native,
      pan,
      aadhaar,
      residential_address,
      permanent_address,
      joining_date,
      work_email,
      departmentId,
      designationId,
      employee_type,
      work_mode,
      office_branch,
      work_shift,
      reporting_manager_id || null,
      salaryStructureId,
      parseFloat(annual_ctc),
      tax_regime,
      uan,
      status,
      profile_pic,
    ]);
    const employeeId = employeeResult.insertId;

    
    const generatedEmpId = `EMP${100 + employeeId}`;
    await promiseConn.query(
      `UPDATE ${conn.escapeId(EMP_TABLE)} SET employee_id = ? WHERE id = ?`,
      [generatedEmpId, employeeId]
    );

    
    if (account_number && bank_name && ifsc_code) {
      await promiseConn.query(
        `INSERT INTO ${conn.escapeId(
          BANK_TABLE
        )} (employee_id, bank_name, ifsc_code, account_number) VALUES (?, ?, ?, ?)`,
        [employeeId, bank_name, ifsc_code, account_number]
      );
    }

    
    if (emergency_name && emergency_phone) {
      await promiseConn.query(
        `INSERT INTO ${conn.escapeId(
          CONTACT_TABLE
        )} (employee_id, name, relationship, phone) VALUES (?, ?, ?, ?)`,
        [employeeId, emergency_name, emergency_relationship, emergency_phone]
      );
    }

    await promiseConn.commit();

    return res.status(201).json({
      message: "Employee and lookup data created successfully",
      employee_id: generatedEmpId,
      uuid: newEmployeeUUID, 
    });
  } catch (err) {
    await promiseConn.rollback();
    console.error("Signup Error:", err);
    console.error("err.errno", err.errno);
    console.error("err.sqlMessage", err.sqlMessage);
    console.error("err.sqlState", err.sqlState);
    console.error("err.sql", err.sql);

    if (err.message.includes("Invalid salary structure")) {
      return res.status(400).json({ message: err.message });
    }
    if (err.message.includes("Salary structure is required")) {
      return res.status(400).json({ message: err.message });
    }

    if (err.code === "ER_DUP_ENTRY") {
      let message = "A unique value you entered already exists.";
      if (err.sqlMessage.includes("'email'")) {
        message = "This personal email is already registered.";
      } else if (err.sqlMessage.includes("'pan'")) {
        message = "This PAN number is already registered.";
      } else if (err.sqlMessage.includes("'aadhaar'")) {
        message = "This Aadhaar number is already registered.";
      } else if (err.sqlMessage.includes("'work_email'")) {
        message = "This work email is already in use by another employee.";
      } else if (err.sqlMessage.includes("'uuid'")) {
        message = "A system error occurred (UUID collision). Please try again.";
      }
      return res.status(409).json({ message });
    }

    if (err.code === "ER_NO_REFERENCED_ROW_2") {
      return res.status(400).json({
        message:
          "Invalid Reporting Manager ID. The selected manager does not exist.",
      });
    }
    return res.status(500).json({ message: "Internal server error" });
  }
});

export default router;
