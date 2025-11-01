import express from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import cookieParser from "cookie-parser";
import { conn } from "../db/connection.mjs";
import dotenv from "dotenv";
dotenv.config();

const router = express.Router();
router.use(cookieParser());

router.post("/api/login", async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password)
    return res.status(400).json({ message: "Email and password are required" });

  // Harder Coded
  if (email === "admin@gmail.com" && password === "admin") {
    console.warn("--- DEVELOPMENT: Hardcoded admin login used! ---");

  
    const adminUser = {
      id: "admin_root",
      email: "admin@gmail.com",
      role: "admin", 
      status: "active",
    };

    const token = jwt.sign(
      {
        id: adminUser.id,
        email: adminUser.email,
        role: adminUser.role,
      },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    res.cookie("token", token, {
      httpOnly: true,
      secure: true,
      sameSite: "none", 
      maxAge: 24 * 60 * 60 * 1000,
    });

    return res.status(200).json({
      message: "Admin login successful (development).",
      user: {
        id: adminUser.id,
        email: adminUser.email,
        role: adminUser.role,
        status: adminUser.status,
      },
    });
  }
  //END - Hardcoded

  try {
    conn.query(
      `SELECT * FROM ${process.env.UserTable_Name} WHERE email = ?`,
      [email],
      async (err, rows) => {
        if (err) return res.status(500).json({ message: "Database error" });
        if (rows.length === 0)
          return res
            .status(400)
            .json({ message: "No account found with this email" });

        const user = rows[0];

        const pepperedPassword = password + process.env.PEPPER;
        const isValid = await bcrypt.compare(
          pepperedPassword,
          user.password_hash
        );

        if (!isValid)
          return res.status(400).json({ message: "Invalid credentials" });

        if (user.status && user.status !== "active") {
          const updateStatusQuery = `
            UPDATE ${process.env.UserTable_Name}
            SET status = 'active'
            WHERE id = ?
          `;
          conn.query(updateStatusQuery, [user.id], (updateErr) => {
            if (updateErr)
              console.error("Error updating user status:", updateErr);
          });
        }
        const token = jwt.sign(
          {
            id: user.id,
            email: user.email,
            role: user.role,
          },
          process.env.JWT_SECRET,
          { expiresIn: "1d" }
        );

        res.cookie("token", token, {
          httpOnly: true,
          secure: true,
          sameSite: "none",
          maxAge: 24 * 60 * 60 * 1000,
        });

        return res.status(200).json({
          message: "Login successfull..",
          user: {
            id: user.id,
            email: user.email,
            role: user.role,
            status: user.status, 
          },
        });
      }
    );
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});

export default router;
