import express from "express";
import { conn } from "../db/connection.mjs";
import dotenv from "dotenv";
dotenv.config();

const router = express.Router();
const LEAVE_TABLE = process.env.LeaveTable_Name;
const EMP_TABLE = process.env.EmployeeTable_Name;

router.use(express.json());

router.get("/api/leave", async (req, res) => {
  try {
    const [rows] = await conn.promise().query(
      `SELECT l.*, e.first_name, e.last_name 
       FROM ${conn.escapeId(LEAVE_TABLE)} l
       JOIN ${conn.escapeId(EMP_TABLE)} e ON l.employee_id = e.id
       ORDER BY l.applied_at DESC`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/api/leave", async (req, res) => {
  try {
    const { employee_id, start_date, end_date, type, reason } = req.body;
    if (!employee_id || !start_date || !end_date)
      return res.status(400).json({ message: "Missing required fields" });

    const [result] = await conn.promise().query(
      `INSERT INTO ${conn.escapeId(LEAVE_TABLE)} 
       (employee_id, start_date, end_date, type, reason)
       VALUES (?, ?, ?, ?, ?)`,
      [employee_id, start_date, end_date, type, reason]
    );

    res.json({ message: "Leave request created", id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put("/api/leave/:id", async (req, res) => {
  try {
    const { status, decided_by } = req.body;
    const { id } = req.params;
    if (!status) return res.status(400).json({ message: "Status required" });

    await conn.promise().query(
      `UPDATE ${conn.escapeId(LEAVE_TABLE)} 
       SET status=?, decided_by=?, decided_at=NOW() WHERE id=?`,
      [status, decided_by || null, id]
    );

    res.json({ message: "Leave request updated" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/api/leave/:id", async (req, res) => {
  try {
    const { id } = req.params;
    await conn
      .promise()
      .query(`DELETE FROM ${conn.escapeId(LEAVE_TABLE)} WHERE id=?`, [id]);
    res.json({ message: "Leave request deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
