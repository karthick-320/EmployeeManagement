import express from "express";
import dotenv from "dotenv";
dotenv.config();
import { conn } from "../db/connection.mjs";

const router = express.Router();
const promiseConn = conn.promise();

router.get("/api/employee/:id", async (req, res) => {
  const employeeId = req.params.id;

  if (!employeeId) {
    return res.status(400).json({ message: "No employee ID provided" });
  }

  const USER_TABLE = conn.escapeId(process.env.UserTable_Name);
  const EMP_TABLE = conn.escapeId(process.env.EmployeeTable_Name);
  const DEPT_TABLE = process.env.DepartmentLookup_Table;
  const DESIGNATION_TABLE = process.env.DesignationLookup_Table;
  const BANK_TABLE = process.env.BankTable_Name;
  const CONTACT_TABLE = process.env.EmergencyContact_Name;

  const searchQuery = `
    SELECT 
      user.id AS user_id,
      user.email,
      user.role,

      e.id AS employee_record_id,
      e.first_name,
      e.last_name,
      CONCAT(e.first_name, ' ', e.last_name) AS full_name,
      e.phone,

      e.dob,
      e.native,
      e.blood_type,
      e.marital_status,

      e.profile_pic,
      e.annual_ctc,
      e.pan,
      e.uan,
      e.tax_regime,

      e.residential_address,
      e.permanent_address,

      b.bank_name,
      b.ifsc_code,
      b.account_number,

      c.name AS emergency_name,
      c.relationship AS emergency_relationship,
      c.phone AS emergency_phone,

      e.status,
      e.created_at

    FROM ${EMP_TABLE} AS e
    INNER JOIN ${USER_TABLE} AS user ON user.id = e.user_id

    LEFT JOIN ${DEPT_TABLE} AS d ON d.id = e.department_id
    LEFT JOIN ${DESIGNATION_TABLE} AS des ON des.id = e.designation_id
    LEFT JOIN ${BANK_TABLE} AS b ON b.employee_id = e.id AND b.is_primary = TRUE
    LEFT JOIN ${CONTACT_TABLE} AS c ON c.employee_id = e.id AND c.is_primary = TRUE

    WHERE e.uuid = ?;
  `;

  try {
    const [rows] = await promiseConn.query(searchQuery, [employeeId]);

    if (rows.length === 0) {
      return res.status(404).json({ message: "Employee not found" });
    }

    return res.status(200).json({
      message: "Employee details fetched successfully",
      data: rows[0],
    });
  } catch (err) {
    console.error("Database error:", err);
    return res.status(500).json({ message: "Internal server error" });
  }
});

router.get("/api/employee_detail/:id", async (req, res) => {
  const employeeId = req.params.id;

  if (!employeeId) {
    return res.status(400).json({ message: "No Employee ID provided" });
  }

    const EMP_TABLE = conn.escapeId(process.env.EmployeeTable_Name);
    const DEPT_TABLE = process.env.DepartmentLookup_Table;
    const DESIGNATION_TABLE = process.env.DesignationLookup_Table;

  const searchQuery = `
    SELECT 
      e.employee_id,                
      des.name AS designation_title,      
      d.name AS department_name,          
      e.reporting_manager_id,             
      e.employee_type,
                        
      e.work_mode,

      e.joining_date AS date_of_joining,
      e.office_branch AS location,     
      e.work_shift,                        
      e.status AS current_status,
      e.work_email                   
      
    FROM ${EMP_TABLE} AS e
    
    LEFT JOIN ${DEPT_TABLE} AS d ON d.id = e.department_id
    LEFT JOIN ${DESIGNATION_TABLE} AS des ON des.id = e.designation_id
    
    WHERE e.uuid = ?;
  `;

  try {
    const [rows] = await promiseConn.query(searchQuery, [employeeId]);

    if (rows.length === 0) {
      return res.status(404).json({ message: "Employee not found" });
    }

    return res.status(200).json({
      message: "Employee details fetched successfully",
      data: rows[0],
    });
  } catch (err) {
    console.error("Database error:", err);
    return res.status(500).json({ message: "Internal server error" });
  }
});

export default router;
