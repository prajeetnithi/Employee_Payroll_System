const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
require('dotenv').config();

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Database connection pool
const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

pool.getConnection()
    .then(connection => {
        console.log('Connected to MySQL database:', process.env.DB_NAME);
        connection.release();
    })
    .catch(err => console.error('Error connecting to MySQL database:', err));

// --- Auth Routes ---

app.post('/api/admin/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        const [rows] = await pool.query('SELECT * FROM admin WHERE username = ? AND password = ?', [username, password]);
        if (rows.length > 0) res.json({ success: true, message: 'Admin login successful', adminId: rows[0].id });
        else res.status(401).json({ success: false, message: 'Invalid credentials' });
    } catch (error) { res.status(500).json({ success: false, message: 'Server error' }); }
});

app.post('/api/employee/login', async (req, res) => {
    try {
        const { employee_id, password } = req.body;
        const [rows] = await pool.query(`
            SELECT e.employee_id, e.name, d.dept_name as department 
            FROM employee e 
            JOIN department d ON e.dept_id = d.dept_id 
            WHERE e.employee_id = ? AND e.password = ?`, [employee_id, password]);
            
        if (rows.length > 0) res.json({ success: true, message: 'Login successful', employee: rows[0] });
        else res.status(401).json({ success: false, message: 'Invalid credentials' });
    } catch (error) { res.status(500).json({ success: false, message: 'Server error' }); }
});

// --- Departments ---
app.get('/api/admin/departments', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM department');
        res.json({ success: true, departments: rows });
    } catch (error) { res.status(500).json({ success: false }); }
});

// --- Employee Operations (Cascades to Salary) ---
app.get('/api/admin/employees', async (req, res) => {
    try {
        const [rows] = await pool.query(`
            SELECT e.employee_id, e.name, d.dept_name as department, s.basic_salary, s.per_day_allowance 
            FROM employee e 
            JOIN department d ON e.dept_id = d.dept_id
            LEFT JOIN salary s ON e.employee_id = s.employee_id
        `);
        res.json({ success: true, employees: rows });
    } catch (error) { res.status(500).json({ success: false }); }
});

app.post('/api/admin/employees', async (req, res) => {
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        const { name, dept_id, password, basic_salary, per_day_allowance } = req.body;
        
        // 1. Insert Employee
        const [empRes] = await connection.query('INSERT INTO employee (name, dept_id, password) VALUES (?, ?, ?)', [name, dept_id, password]);
        const newEmpId = empRes.insertId;
        
        // 2. Insert Salary structure
        await connection.query('INSERT INTO salary (employee_id, basic_salary, per_day_allowance) VALUES (?, ?, ?)', [newEmpId, basic_salary || 0, per_day_allowance || 0]);
        
        await connection.commit();
        res.status(201).json({ success: true, employee_id: newEmpId });
    } catch (error) {
        await connection.rollback();
        console.error(error);
        res.status(500).json({ success: false });
    } finally {
        connection.release();
    }
});

app.put('/api/admin/employees/:id', async (req, res) => {
    const connection = await pool.getConnection();
    try {
        const { id } = req.params;
        const { name, dept_id, password, basic_salary, per_day_allowance } = req.body;
        await connection.beginTransaction();

        // Update Employee
        if (password) {
            await connection.query('UPDATE employee SET name=?, dept_id=?, password=? WHERE employee_id=?', [name, dept_id, password, id]);
        } else {
            await connection.query('UPDATE employee SET name=?, dept_id=? WHERE employee_id=?', [name, dept_id, id]);
        }

        // Update Salary
        await connection.query('UPDATE salary SET basic_salary=?, per_day_allowance=? WHERE employee_id=?', [basic_salary, per_day_allowance, id]);

        await connection.commit();
        res.json({ success: true });
    } catch (error) {
        await connection.rollback();
        res.status(500).json({ success: false });
    } finally {
        connection.release();
    }
});

app.delete('/api/admin/employees/:id', async (req, res) => {
    try {
        // ON DELETE CASCADE will handle salary, attendance, and payroll_history
        await pool.query('DELETE FROM employee WHERE employee_id = ?', [req.params.id]);
        res.json({ success: true });
    } catch (error) { res.status(500).json({ success: false }); }
});

// --- Attendance Operations (Triggers Salary History) ---
app.post('/api/admin/attendance', async (req, res) => {
    try {
        const { employee_id, date, status } = req.body;
        // The MySQL Trigger will automatically intercept this insert and calculate Payroll History!
        await pool.query('INSERT INTO attendance (employee_id, date, status) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE status=VALUES(status)', [employee_id, date, status]);
        res.status(201).json({ success: true, message: 'Attendance recorded and Payroll Trigger fired.' });
    } catch (error) { 
        console.error(error);
        res.status(500).json({ success: false }); 
    }
});

app.get('/api/admin/attendance', async (req, res) => {
    try {
        const [rows] = await pool.query(`
            SELECT a.*, e.name FROM attendance a 
            JOIN employee e ON a.employee_id = e.employee_id 
            ORDER BY a.date DESC
        `);
        res.json({ success: true, attendance: rows });
    } catch (error) { res.status(500).json({ success: false }); }
});

// --- Payroll Operations (Views and History) ---

// 1. Get Live Calculated Salary (Uses MySQL VIEW - 3NF Compliant)
app.get('/api/admin/payroll_live', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM vw_calculated_salary');
        res.json({ success: true, payrollRecords: rows });
    } catch (error) { res.status(500).json({ success: false }); }
});

// 2. Get Historical Payroll (Cached by MySQL Triggers)
app.get('/api/admin/payroll_history', async (req, res) => {
    try {
        const [rows] = await pool.query(`
            SELECT p.*, e.name 
            FROM payroll_history p 
            JOIN employee e ON p.employee_id = e.employee_id 
            ORDER BY p.month_year DESC
        `);
        res.json({ success: true, history: rows });
    } catch (error) { res.status(500).json({ success: false }); }
});

// Employee specific routes
app.get('/api/employee/payroll/:id', async (req, res) => {
    try {
        // Fetch historical log generated by triggers
        const [rows] = await pool.query('SELECT * FROM payroll_history WHERE employee_id = ? ORDER BY month_year DESC', [req.params.id]);
        res.json({ success: true, payrollRecords: rows });
    } catch (error) { res.status(500).json({ success: false }); }
});

app.get('/api/employee/attendance/:id', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM attendance WHERE employee_id = ? ORDER BY date DESC', [req.params.id]);
        res.json({ success: true, attendanceRecords: rows });
    } catch (error) { res.status(500).json({ success: false }); }
});

app.listen(port, () => console.log(`Server listening on port ${port}`));
