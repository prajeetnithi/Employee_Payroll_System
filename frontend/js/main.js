// Default config assuming backend runs on port 3000
const API_BASE_URL = 'http://localhost:3000/api';

const api = {
    // --- Auth ---
    async adminLogin(username, password) {
        const res = await fetch(`${API_BASE_URL}/admin/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        return res.json();
    },

    async employeeLogin(employee_id, password) {
        const res = await fetch(`${API_BASE_URL}/employee/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ employee_id, password })
        });
        return res.json();
    },

    // --- Admin: Departments ---
    async getDepartments() {
        const res = await fetch(`${API_BASE_URL}/admin/departments`);
        return res.json();
    },

    // --- Admin: Employee Management ---
    async getEmployees() {
        const res = await fetch(`${API_BASE_URL}/admin/employees`);
        return res.json();
    },

    async addEmployee(employeeData) {
        const res = await fetch(`${API_BASE_URL}/admin/employees`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(employeeData)
        });
        return res.json();
    },

    async updateEmployee(id, employeeData) {
        const res = await fetch(`${API_BASE_URL}/admin/employees/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(employeeData)
        });
        return res.json();
    },

    async deleteEmployee(id) {
        const res = await fetch(`${API_BASE_URL}/admin/employees/${id}`, {
            method: 'DELETE'
        });
        return res.json();
    },

    // --- Admin: Attendance ---
    async getAttendance() {
        const res = await fetch(`${API_BASE_URL}/admin/attendance`);
        return res.json();
    },

    async markAttendance(data) {
        const res = await fetch(`${API_BASE_URL}/admin/attendance`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        return res.json();
    },

    // --- Admin: Payroll Management ---
    async getLivePayroll() {
        const res = await fetch(`${API_BASE_URL}/admin/payroll_live`);
        return res.json();
    },

    async getPayrollHistory() {
        const res = await fetch(`${API_BASE_URL}/admin/payroll_history`);
        return res.json();
    },

    // --- Employee Views ---
    async getEmployeePayroll(employeeId) {
        const res = await fetch(`${API_BASE_URL}/employee/payroll/${employeeId}`);
        return res.json();
    },

    async getEmployeeAttendance(employeeId) {
        const res = await fetch(`${API_BASE_URL}/employee/attendance/${employeeId}`);
        return res.json();
    }
};

// Global utilities
function logout() {
    sessionStorage.clear();
    window.location.href = 'index.html';
}

function checkAuth(role) {
    const userRole = sessionStorage.getItem('userRole');
    if (userRole !== role) {
        window.location.href = role === 'admin' ? 'admin-login.html' : 'employee-login.html';
    }
}
