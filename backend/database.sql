CREATE DATABASE IF NOT EXISTS payroll_db;
USE payroll_db;

-- Drop obsolete tables and views to wipe clean
DROP VIEW IF EXISTS vw_calculated_salary;
DROP TABLE IF EXISTS payroll_history;
DROP TABLE IF EXISTS attendance;
DROP TABLE IF EXISTS salary;
DROP TABLE IF EXISTS payroll;
DROP TABLE IF EXISTS employee;
DROP TABLE IF EXISTS department;
DROP TABLE IF EXISTS admin;

-- 1. Department Table (Independent Entity)
CREATE TABLE department (
    dept_id INT AUTO_INCREMENT PRIMARY KEY,
    dept_name VARCHAR(100) NOT NULL UNIQUE
);

-- Insert default departments
INSERT INTO department (dept_name) VALUES ('HR'), ('IT'), ('Finance'), ('Engineering'), ('Marketing') ON DUPLICATE KEY UPDATE dept_name=VALUES(dept_name);

-- 2. Admin Table (Independent Entity)
CREATE TABLE admin (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL
);

INSERT INTO admin (username, password) VALUES ('admin', 'admin123') ON DUPLICATE KEY UPDATE username='admin';

-- 3. Employee Table (3NF: dept_id references department)
CREATE TABLE employee (
    employee_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    dept_id INT NOT NULL,
    password VARCHAR(255) NOT NULL,
    FOREIGN KEY (dept_id) REFERENCES department(dept_id)
);

-- 4. Salary Table (Non-computed base values)
CREATE TABLE salary (
    salary_id INT AUTO_INCREMENT PRIMARY KEY,
    employee_id INT NOT NULL UNIQUE,
    basic_salary DECIMAL(10, 2) NOT NULL,
    per_day_allowance DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    FOREIGN KEY (employee_id) REFERENCES employee(employee_id) ON DELETE CASCADE
);

-- 5. Attendance Table
CREATE TABLE attendance (
    attendance_id INT AUTO_INCREMENT PRIMARY KEY,
    employee_id INT NOT NULL,
    date DATE NOT NULL,
    status ENUM('Present', 'Absent', 'Leave') NOT NULL,
    UNIQUE KEY emp_date (employee_id, date),
    FOREIGN KEY (employee_id) REFERENCES employee(employee_id) ON DELETE CASCADE
);

-- 6. Payroll History Table (Generated via Trigger)
CREATE TABLE payroll_history (
    payroll_id INT AUTO_INCREMENT PRIMARY KEY,
    employee_id INT NOT NULL,
    month_year VARCHAR(7) NOT NULL, -- e.g., '2026-03'
    days_present INT NOT NULL DEFAULT 0,
    calculated_allowance DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    gross_salary DECIMAL(10, 2) NOT NULL,
    tax DECIMAL(10, 2) NOT NULL,
    net_salary DECIMAL(10, 2) NOT NULL,
    UNIQUE KEY emp_month (employee_id, month_year),
    FOREIGN KEY (employee_id) REFERENCES employee(employee_id) ON DELETE CASCADE
);

-- Requirement: SQL Queries for Salary Calculation (Using VIEW for live 3NF querying)
-- This view calculates the dynamic monthly salary of an employee based on attendance.
CREATE VIEW vw_calculated_salary AS
SELECT 
    e.employee_id,
    e.name,
    d.dept_name,
    s.basic_salary,
    s.per_day_allowance,
    IFNULL(COUNT(a.attendance_id), 0) AS days_present,
    (IFNULL(COUNT(a.attendance_id), 0) * s.per_day_allowance) AS total_allowance,
    (s.basic_salary + (IFNULL(COUNT(a.attendance_id), 0) * s.per_day_allowance)) AS gross_salary,
    ((s.basic_salary + (IFNULL(COUNT(a.attendance_id), 0) * s.per_day_allowance)) * 0.10) AS tax_deduction,
    ((s.basic_salary + (IFNULL(COUNT(a.attendance_id), 0) * s.per_day_allowance)) * 0.90) AS net_salary
FROM employee e
JOIN department d ON e.dept_id = d.dept_id
JOIN salary s ON e.employee_id = s.employee_id
LEFT JOIN attendance a ON e.employee_id = a.employee_id AND a.status = 'Present' 
    AND DATE_FORMAT(a.date, '%Y-%m') = DATE_FORMAT(CURRENT_DATE, '%Y-%m')
GROUP BY e.employee_id, e.name, d.dept_name, s.basic_salary, s.per_day_allowance;

-- Requirement: Triggers for automatic salary updates
-- Whenever attendance is marked, automatically recalculate and update the employee's payroll_history for the month.
DELIMITER //

CREATE TRIGGER after_attendance_insert
AFTER INSERT ON attendance
FOR EACH ROW
BEGIN
    DECLARE base_salary DECIMAL(10, 2);
    DECLARE day_allowance DECIMAL(10, 2);
    DECLARE current_month VARCHAR(7);
    DECLARE d_present INT;
    DECLARE tot_allowance DECIMAL(10, 2);
    DECLARE gross DECIMAL(10, 2);
    DECLARE tot_tax DECIMAL(10, 2);
    DECLARE net DECIMAL(10, 2);

    -- Get basic salary and per day allowance from salary table
    SELECT basic_salary, per_day_allowance INTO base_salary, day_allowance
    FROM salary WHERE employee_id = NEW.employee_id LIMIT 1;

    -- Only proceed if the employee has a base salary configured
    IF base_salary IS NOT NULL THEN
        SET current_month = DATE_FORMAT(NEW.date, '%Y-%m');

        -- Calculate total days present in the month
        SELECT COUNT(*) INTO d_present FROM attendance 
        WHERE employee_id = NEW.employee_id AND status = 'Present' AND DATE_FORMAT(date, '%Y-%m') = current_month;

        -- Calculations
        SET tot_allowance = d_present * day_allowance;
        SET gross = base_salary + tot_allowance;
        SET tot_tax = gross * 0.10;
        SET net = gross - tot_tax;

        -- Insert or Update payroll_history
        INSERT INTO payroll_history (employee_id, month_year, days_present, calculated_allowance, gross_salary, tax, net_salary)
        VALUES (NEW.employee_id, current_month, d_present, tot_allowance, gross, tot_tax, net)
        ON DUPLICATE KEY UPDATE 
            days_present = d_present,
            calculated_allowance = tot_allowance,
            gross_salary = gross,
            tax = tot_tax,
            net_salary = net;
    END IF;
END //

CREATE TRIGGER after_attendance_update
AFTER UPDATE ON attendance
FOR EACH ROW
BEGIN
    DECLARE base_salary DECIMAL(10, 2);
    DECLARE day_allowance DECIMAL(10, 2);
    DECLARE current_month VARCHAR(7);
    DECLARE d_present INT;
    DECLARE tot_allowance DECIMAL(10, 2);
    DECLARE gross DECIMAL(10, 2);
    DECLARE tot_tax DECIMAL(10, 2);
    DECLARE net DECIMAL(10, 2);

    -- Get basic salary and per day allowance from salary table
    SELECT basic_salary, per_day_allowance INTO base_salary, day_allowance
    FROM salary WHERE employee_id = NEW.employee_id LIMIT 1;

    -- Only proceed if the employee has a base salary configured
    IF base_salary IS NOT NULL THEN
        SET current_month = DATE_FORMAT(NEW.date, '%Y-%m');

        -- Calculate total days present in the month
        SELECT COUNT(*) INTO d_present FROM attendance 
        WHERE employee_id = NEW.employee_id AND status = 'Present' AND DATE_FORMAT(date, '%Y-%m') = current_month;

        -- Calculations
        SET tot_allowance = d_present * day_allowance;
        SET gross = base_salary + tot_allowance;
        SET tot_tax = gross * 0.10;
        SET net = gross - tot_tax;

        -- Insert or Update payroll_history
        INSERT INTO payroll_history (employee_id, month_year, days_present, calculated_allowance, gross_salary, tax, net_salary)
        VALUES (NEW.employee_id, current_month, d_present, tot_allowance, gross, tot_tax, net)
        ON DUPLICATE KEY UPDATE 
            days_present = d_present,
            calculated_allowance = tot_allowance,
            gross_salary = gross,
            tax = tot_tax,
            net_salary = net;
    END IF;
END //

DELIMITER ;
