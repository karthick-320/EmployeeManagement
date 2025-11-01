import express from "express";
import { verifyToken } from "../middleware.mjs/verifyToken.mjs";
import { conn } from "../db/connection.mjs";

const router = express.Router();
const promiseConn = conn.promise(); 

router.get("/api/dashboard", verifyToken, async (req, res) => {

  const EMP_TABLE = conn.escapeId(process.env.EmployeeTable_Name);
  const USER_TABLE = conn.escapeId(process.env.UserTable_Name);
  const DEPT_TABLE = process.env.DepartmentLookup_Table;
  const DESIGNATION_TABLE = process.env.DesignationLookup_Table;

  const searchQuery = `
    SELECT 
      e.id AS employee_id,
      e.first_name,
      e.last_name,
      e.phone,
      e.uuid,
      d.name AS department,     
      des.name AS designation,   
      e.joining_date,
      e.employee_type,
      e.work_mode,
      e.profile_pic,
      u.id AS user_id,
      u.email AS user_email,
      u.role AS user_role
    FROM ${EMP_TABLE} AS e
    JOIN ${USER_TABLE} AS u ON u.id = e.user_id
    LEFT JOIN ${DEPT_TABLE} AS d ON d.id = e.department_id
    LEFT JOIN ${DESIGNATION_TABLE} AS des ON des.id = e.designation_id
    ORDER BY e.first_name ASC;
  `;

  try {
    const [rows] = await promiseConn.query(searchQuery);

    if (rows.length === 0) {
      return res.status(404).json({ message: "No employees found" });
    }

    const employees = rows.map((emp) => ({
      ...emp,
      full_name: [emp.first_name, emp.last_name].filter(Boolean).join(" "),
    }));

    res.status(200).json({
      message: "All employee details fetched successfully",
      data: employees,
    });
  } catch (err) {
    console.error("Database error:", err);
    return res.status(500).json({ message: "Internal server error" });
  }
});

export default router;
