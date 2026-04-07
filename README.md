# Employee Payroll Management System

A full-stack, responsive web application for managing enterprise employees and their payroll processing.

## Tech Stack
- **Frontend:** Vanilla HTML, CSS, JavaScript
- **Backend:** Node.js, Express.js
- **Database:** MySQL

## Prerequisites
- **Node.js**: Ensure you have Node.js installed (v14+ recommended).
- **MySQL**: Ensure you have a MySQL server running locally.

## How to Run the Project

### 1. Database Setup
First, make sure your MySQL server is running. Then, open a terminal and initialize your database using the script provided:
```powershell
cd "c:\Projects\dbms project\backend"
mysql -u root -p < database.sql
```
*(It will prompt you for your MySQL root password).*

### 2. Start the Backend (API Server)
Next, you need to run the Node.js server. Open a terminal and navigate to the backend folder:
```powershell
cd "c:\Projects\dbms project\backend"
npm install
node server.js
```
*Make sure your `.env` file in the `backend` folder has your correct MySQL password (e.g. `DB_PASSWORD=YOUR_PASSWORD`).*

### 3. Start the Frontend (Web UI)
Finally, open a **new** terminal window (so you don't close the backend) and navigate to the frontend folder to start a local static file server:
```powershell
cd "c:\Projects\dbms project\frontend"
npx http-server ./ -p 8080 -c-1
```
> **Note:** If port 8080 is already in use (you see an error like `EADDRINUSE: address already in use 0.0.0.0:8080`), you can just run `npx http-server ./ -p 8081 -c-1` to use a different port!

Once everything is running, you can open your web browser and go to your server address (default is `http://localhost:8080`).

---

## Default Login Credentials

**Administrator:**
- Username: `admin`
- Password: `admin123`

**Employees:**
- Created by the administrator from the Admin Dashboard. Wait for your manager to assign you an Employee ID and Password.
