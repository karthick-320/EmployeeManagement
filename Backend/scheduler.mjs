import cron from "node-cron";
import { conn } from "./db/connection.mjs"; // Adjust the path to your db connection

const PAYROLL_TABLE = process.env.PayrollTable_Name;

console.log("🕒 Cron scheduler initialized. Waiting for scheduled tasks.");

// NOTE: This schedule "* * * * *" runs EVERY MINUTE.
// For a real monthly job (e.g., 5 AM on the 1st of the month), use: "0 5 1 * *"
cron.schedule(
  "* * * * *", // This runs every minute (good for testing)
  async () => {
    console.log("Running monthly payroll processing job...");

    const promiseConn = conn.promise();

    try {
      const now = new Date();
      // This gets the 1st day of the CURRENT month.
      const payPeriodStart = new Date(now.getFullYear(), now.getMonth(), 1);
      // --- Updated Query ---
      // This query now sets the status to 'paid' AND updates the 'payment_date'
      const updateQuery = `
      UPDATE ${conn.escapeId(PAYROLL_TABLE)}
      SET 
        payment_status = 'paid',
        payment_date = CURDATE() 
      WHERE pay_period_start = ? AND payment_status = 'pending';
    `;
      // We use CURDATE() to get the current date directly from the database.
      // --- End of Update ---

      const [result] = await promiseConn.query(updateQuery, [payPeriodStart]);

      if (result.affectedRows > 0) {
        console.log(
          `Payroll job successful. Updated ${
            result.affectedRows
          } records for ${payPeriodStart.toLocaleString("default", {
            month: "long",
            year: "numeric",
          })}.`
        );
      } else {
        console.log(
          `Payroll job ran, but no pending records were found for ${payPeriodStart.toLocaleString(
            "default",
            { month: "long", year: "numeric" }
          )}.`
        );
      }
    } catch (err) {
      console.error("Error during scheduled payroll processing:", err);
    }
  },
  {
    scheduled: true,
    timezone: "Asia/Kolkata",
  }
);
