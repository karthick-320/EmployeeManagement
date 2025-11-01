import mysql from "mysql2";
import dotenv from "dotenv";
dotenv.config();

const DB_NAME = process.env.DB_NAME;
const USER_TABLE = process.env.UserTable_Name;
const EMP_TABLE = process.env.EmployeeTable_Name;
const PAYROLL_TABLE = process.env.PayrollTable_Name;

const BANK_TABLE = process.env.BankTable_Name;
const CONTACT_TABLE = process.env.EmergencyContact_Name;
const DEPT_TABLE = process.env.DepartmentLookup_Table;
const DESIGNATION_TABLE = process.env.DesignationLookup_Table;

export const conn = mysql.createConnection({
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  multipleStatements: true,
});

const promiseConn = conn.promise();
const escapedDB = conn.escapeId(DB_NAME);
const escapedUser = conn.escapeId(USER_TABLE);
const escapedEmp = conn.escapeId(EMP_TABLE);
const escapedPayroll = conn.escapeId(PAYROLL_TABLE);

const escapedBank = conn.escapeId(BANK_TABLE);
const escapedContact = conn.escapeId(CONTACT_TABLE);
const escapedDept = conn.escapeId(DEPT_TABLE);
const escapedDesignation = conn.escapeId(DESIGNATION_TABLE);

const schemaSql = `
CREATE DATABASE IF NOT EXISTS ${escapedDB};
USE ${escapedDB};

-- -------------------------------------------------------------------
-- 1. LOOKUP TABLES
-- -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ${escapedDept} (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL 
);

CREATE TABLE IF NOT EXISTS ${escapedDesignation} (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL
);

-- -------------------------------------------------------------------
-- 2. PAYROLL RULES TABLE
-- -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payroll_structure (
  id INT AUTO_INCREMENT PRIMARY KEY,
  category_name VARCHAR(50) NOT NULL UNIQUE,
  basic_pay_percentage DECIMAL(5, 2) NOT NULL,
  hra_percentage_of_basic DECIMAL(5, 2) NOT NULL,
  pf_percentage_of_basic DECIMAL(5, 2) NOT NULL,
  professional_tax DECIMAL(10, 2) NOT NULL,
  tds_percentage DECIMAL(5, 2) NOT NULL,
  tds_annual_threshold DECIMAL(15, 2) DEFAULT 0,
  tds_higher_percentage DECIMAL(5, 2) DEFAULT 0
);

-- -------------------------------------------------------------------
-- 3. USER TABLE
-- -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ${escapedUser} (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin','employee', 'manager') NOT NULL DEFAULT 'employee',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- -------------------------------------------------------------------
-- 4. EMPLOYEE TABLE
-- -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ${escapedEmp} (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL UNIQUE,
  employee_id VARCHAR(100),
  uuid VARCHAR(36) NOT NULL UNIQUE, 
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  phone VARCHAR(50) NOT NULL,
  profile_pic VARCHAR(500),

  dob DATE NOT NULL,
  marital_status VARCHAR(30),
  blood_type VARCHAR(10), 
  native VARCHAR(150), 

  joining_date DATE NOT NULL,
  department_id INT,
  designation_id INT,
  work_email VARCHAR(255) UNIQUE, 
  employee_type ENUM('Full-time', 'Part-time', 'Contract', 'Intern') DEFAULT 'Full-time',
  work_mode ENUM('Onsite', 'Remote', 'Hybrid') DEFAULT 'Onsite',
  reporting_manager_id INT NULL,
  office_branch VARCHAR(50),
  work_shift VARCHAR(50),
  
  pan VARCHAR(10) NOT NULL UNIQUE,
  aadhaar VARCHAR(12) NOT NULL UNIQUE, 
  uan VARCHAR(12),
  annual_ctc DECIMAL(12,2) DEFAULT 0,
  salary_structure_id INT, 
  tax_regime ENUM('new', 'old') NOT NULL DEFAULT 'new', 

  residential_address TEXT,
  permanent_address TEXT,

  status ENUM('active','inactive') DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

  FOREIGN KEY (user_id) REFERENCES ${escapedUser}(id) ON DELETE CASCADE,
  FOREIGN KEY (reporting_manager_id) REFERENCES ${escapedEmp}(id) ON DELETE SET NULL,
  FOREIGN KEY (department_id) REFERENCES ${escapedDept}(id) ON DELETE SET NULL,
  FOREIGN KEY (designation_id) REFERENCES ${escapedDesignation}(id) ON DELETE SET NULL,
  FOREIGN KEY (salary_structure_id) REFERENCES payroll_structure(id) ON DELETE SET NULL
);

-- -------------------------------------------------------------------
-- 5. BANK DETAILS TABLE
-- -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ${escapedBank} (
    id INT AUTO_INCREMENT PRIMARY KEY,
    employee_id INT NOT NULL,
    bank_name VARCHAR(100) NOT NULL,
    ifsc_code VARCHAR(50) NOT NULL,
    account_number VARCHAR(100) NOT NULL,
    is_primary BOOLEAN DEFAULT TRUE,
    FOREIGN KEY (employee_id) REFERENCES ${escapedEmp}(id) ON DELETE CASCADE,
    UNIQUE KEY emp_account_unique (employee_id, account_number)
);

-- -------------------------------------------------------------------
-- 6. EMERGENCY CONTACT TABLE
-- -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ${escapedContact} (
    id INT AUTO_INCREMENT PRIMARY KEY,
    employee_id INT NOT NULL,
    name VARCHAR(150) NOT NULL,
    relationship VARCHAR(80),
    phone VARCHAR(50) NOT NULL,
    is_primary BOOLEAN NOT NULL DEFAULT true,
    FOREIGN KEY (employee_id) REFERENCES ${escapedEmp}(id) ON DELETE CASCADE
);

-- -------------------------------------------------------------------
-- 7. PAYROLL TABLE
-- -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ${escapedPayroll} (
  id INT AUTO_INCREMENT PRIMARY KEY,
  employee_id INT NOT NULL,
  pay_period_start DATE NOT NULL,
  pay_period_end DATE NOT NULL,
  monthly_ctc DECIMAL(12,2),
  basic_pay DECIMAL(12,2),
  hra DECIMAL(12,2),
  fixed_allowances DECIMAL(12,2),
  variable_pay DECIMAL(12,2),
  gross_salary DECIMAL(12,2) DEFAULT 0,
  pf_deduction DECIMAL(12,2),
  tds_deduction DECIMAL(12,2),
  other_deductions DECIMAL(12,2),
  total_deductions DECIMAL(12,2) DEFAULT 0,
  net_salary DECIMAL(12,2) DEFAULT 0,
  payment_date DATE,
  payment_status ENUM('draft', 'paid', 'pending') DEFAULT 'draft',
  generated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (employee_id) REFERENCES ${escapedEmp}(id) ON DELETE CASCADE,
  UNIQUE KEY emp_period_unique (employee_id, pay_period_start)
);
`;

export const initDb = (async () => {
  try {
    
    await promiseConn.query(schemaSql);
    console.log(`Database '${DB_NAME}' and all tables are ready.`);
  } catch (err) {
    
    console.error("!!! DATABASE INIT FAILED !!!", err.message);
    console.error(err.sql); 
    process.exit(1);
  }
})();
