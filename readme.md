# Employee Management System

This is a full-stack application designed to be a comprehensive and modern platform for managing all aspects of an employee's lifecycle within a company. It provides a robust backend built with Node.js, Express.js, and MySQL to handle everything from employee onboarding and profile management to detailed payroll processing and performance reviews.

---

## Key Features
    Employee Profile Management: A central record for all employee information, including:
        * Personal details (DOB, marital status, blood type)
        * Contact information (phone, address)
        * Job details (joining date, department, designation, manager)
        * Official documents (PAN, Aadhaar, UAN)
    Advanced Payroll Module:
        * Customizable payroll structures(basic pay %, HRA %, PF %, tax).
        * Generates detailed monthly payslips.
        * Calculates Gross Salary, all deductions (PF, TDS, Professional Tax), and Net Salary.
    Company Structure:** Manages "lookup" tables for all company departments and designations.

---

## Tech Stack

    Backend: Node.js, Express.js
    Database: MySQL (using the `mysql2` driver)
    Environment: `dotenv` for managing environment variables
    Frontend: HTML,CSS

---

##  Getting Started

Follow these instructions to get the backend server up and running on your local machine.

### 1. Prerequisites

    * Node.js(v16 or later)
    * MySQL Server running on your machine.

### 2. Installation


1.  Install backend dependencies:
        npm install


### 3. Running the Application

1. Start the backend first by excuting the following command
    npm start

2. Open the Login.html file from the frontend folder with the Open live server.

3. The username and the password will be as
    - username: admin@gmail.com
    - password : admin