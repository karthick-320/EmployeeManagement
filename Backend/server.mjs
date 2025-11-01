import dotenv from "dotenv";
dotenv.config();

import express from "express";
import Routes from "./routes/Routes.mjs";
import { initDb } from "./db/connection.mjs";
import cors from "cors";
import path from "path";
import cookieParser from "cookie-parser";
import "./scheduler.mjs";

const app = express();

app.use(
  cors({
    origin: ["http://127.0.0.1:5500", "http://localhost:5500"],
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  })
);

await initDb;

app.use(express.json());
app.use(cookieParser());
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));
app.use(Routes);
const PORT = process.env.PORT;

app.listen(PORT, () => {
  console.log(`Server is started in the port ${PORT}`);
});
