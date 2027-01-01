create database Course_Management_System;
use Course_Management_System;
show tables;

CREATE TABLE users (
    user_id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(255),
    phone VARCHAR(15) UNIQUE,
    designation VARCHAR(100),
    role ENUM('admin', 'staff') DEFAULT 'staff',
    status ENUM('active', 'inactive') DEFAULT 'active'
);

INSERT INTO users
(user_id, name, email, password, phone, designation, role, status)
VALUES
(1, 'Admin User', 'admin@gmail.com', 'admin123', '9000000001', 'Administrator', 'admin', 'active'),
(2, 'Rahul Patil', 'rahul@gmail.com', 'rahul123', '9000000002', 'Java Trainer', 'staff', 'active'),
(3, 'Priya Sharma', 'priya@gmail.com', 'priya123', '9000000003', 'Python Trainer', 'staff', 'active'),
(4, 'Amit Joshi', 'amit@gmail.com', 'amit123', '9000000004', 'Web Developer Trainer', 'staff', 'active'),
(5, 'Sneha More', 'sneha@gmail.com', 'sneha123', '9000000005', 'Database Trainer', 'staff', 'active'),
(6, 'Neha Kulkarni', 'neha@gmail.com', 'neha123', '9000000006', 'React Trainer', 'staff', 'active'),
(7, 'Rohan Shah', 'rohan@gmail.com', 'rohan123', '9000000007', 'ML Trainer', 'staff', 'active');

CREATE TABLE courses (
    course_id INT PRIMARY KEY AUTO_INCREMENT,
    course_name VARCHAR(150) NOT NULL,
    description TEXT,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    total_planned_hours DECIMAL(8,2),
    status ENUM('upcoming', 'ongoing', 'completed') DEFAULT 'upcoming'
);

INSERT INTO courses
(course_id, course_name, description, start_date, end_date, total_planned_hours, status)
VALUES
(101, 'Java Programming', 'Core Java and OOP concepts', '2027-01-01', '2027-02-28', 60.00, 'upcoming'),
(102, 'Python Programming', 'Python basics and advanced concepts', '2027-01-05', '2027-03-05', 70.00, 'upcoming'),
(103, 'Web Development', 'HTML, CSS and JavaScript', '2027-01-10', '2027-03-10', 80.00, 'upcoming'),
(104, 'Database Management', 'MySQL and database concepts', '2027-01-15', '2027-03-15', 50.00, 'upcoming'),
(105, 'React Development', 'Frontend development using React', '2027-01-20', '2027-03-20', 65.00, 'upcoming'),
(106, 'Machine Learning', 'Introduction to machine learning', '2027-02-01', '2027-04-01', 75.00, 'upcoming'),
(107, 'Data Structures', 'Data structures and algorithms', '2027-02-05', '2027-04-05', 60.00, 'upcoming');

CREATE TABLE modules (
    module_id INT PRIMARY KEY AUTO_INCREMENT,
    course_id INT,
    module_name VARCHAR(150) NOT NULL,
    description TEXT,
    planned_hours DECIMAL(8,2),
    status ENUM('upcoming', 'ongoing', 'completed') DEFAULT 'upcoming',

    FOREIGN KEY (course_id) REFERENCES courses(course_id)
);

INSERT INTO modules
(module_id, course_id, module_name, description, planned_hours, status)
VALUES
(201, 101, 'Java Basics', 'Introduction to Java programming', 10.00, 'upcoming'),
(202, 102, 'Python Basics', 'Variables, data types and operators', 12.00, 'upcoming'),
(203, 103, 'HTML and CSS', 'Website structure and styling', 15.00, 'upcoming'),
(204, 104, 'SQL Basics', 'Introduction to SQL queries', 10.00, 'upcoming'),
(205, 105, 'React Fundamentals', 'Components and props in React', 12.00, 'upcoming'),
(206, 106, 'ML Introduction', 'Introduction to machine learning', 15.00, 'upcoming'),
(207, 107, 'Arrays and Linked Lists', 'Basic data structures', 10.00, 'upcoming');

CREATE TABLE weekly_schedules (
    weekly_schedule_id INT PRIMARY KEY AUTO_INCREMENT,
    course_id INT NOT NULL,
    module_id INT NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    working_days JSON NOT NULL,
    created_by INT NOT NULL,

    FOREIGN KEY (course_id) REFERENCES courses(course_id),
    FOREIGN KEY (module_id) REFERENCES modules(module_id),
    FOREIGN KEY (created_by) REFERENCES users(user_id)
);

INSERT INTO weekly_schedules
(weekly_schedule_id, course_id, module_id, start_date, end_date, working_days, created_by)
VALUES
(301, 101, 201, '2027-01-01', '2027-01-07', '["Monday","Tuesday","Wednesday","Thursday","Friday"]', 1),
(302, 102, 202, '2027-01-05', '2027-01-11', '["Monday","Tuesday","Wednesday","Thursday","Friday"]', 1),
(303, 103, 203, '2027-01-10', '2027-01-16', '["Monday","Tuesday","Wednesday","Thursday","Friday"]', 1),
(304, 104, 204, '2027-01-15', '2027-01-21', '["Monday","Tuesday","Wednesday","Thursday","Friday"]', 1),
(305, 105, 205, '2027-01-20', '2027-01-26', '["Monday","Tuesday","Wednesday","Thursday","Friday"]', 1),
(306, 106, 206, '2027-02-01', '2027-02-07', '["Monday","Tuesday","Wednesday","Thursday","Friday"]', 1),
(307, 107, 207, '2027-02-05', '2027-02-11', '["Monday","Tuesday","Wednesday","Thursday","Friday"]', 1);

CREATE TABLE schedules (
    schedule_id INT PRIMARY KEY AUTO_INCREMENT,
    course_id INT,
    module_id INT,
    weekly_schedule_id INT,
    staff_id INT,
    schedule_date DATE,
    start_time TIME,
    end_time TIME,
    session_type ENUM('theory', 'lab', 'practical') DEFAULT 'theory',
    topic VARCHAR(250),
    status ENUM('scheduled', 'completed', 'missed', 'cancelled') DEFAULT 'scheduled',
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (course_id) REFERENCES courses(course_id),
    FOREIGN KEY (module_id) REFERENCES modules(module_id),
    FOREIGN KEY (weekly_schedule_id) REFERENCES weekly_schedules(weekly_schedule_id),
    FOREIGN KEY (staff_id) REFERENCES users(user_id),
    FOREIGN KEY (created_by) REFERENCES users(user_id)
);

INSERT INTO schedules
(schedule_id, course_id, module_id, weekly_schedule_id, staff_id,
schedule_date, start_time, end_time, session_type, topic, status, created_by)
VALUES
(401, 101, 201, 301, 2, '2027-01-04', '09:00:00', '11:00:00', 'theory', 'Introduction to Java', 'scheduled', 1),
(402, 102, 202, 302, 3, '2027-01-06', '11:00:00', '13:00:00', 'theory', 'Python Variables and Data Types', 'scheduled', 1),
(403, 103, 203, 303, 4, '2027-01-11', '09:00:00', '12:00:00', 'practical', 'HTML Page Creation', 'scheduled', 1),
(404, 104, 204, 304, 5, '2027-01-18', '10:00:00', '12:00:00', 'theory', 'Introduction to SQL', 'scheduled', 1),
(405, 105, 205, 305, 6, '2027-01-21', '13:00:00', '15:00:00', 'practical', 'React Components', 'scheduled', 1),
(406, 106, 206, 306, 7, '2027-02-02', '09:00:00', '11:00:00', 'theory', 'Introduction to Machine Learning', 'scheduled', 1),
(407, 107, 207, 307, 2, '2027-02-08', '11:00:00', '13:00:00', 'practical', 'Arrays and Linked Lists', 'scheduled', 1);

CREATE TABLE schedule_staff (
    schedule_staff_id INT PRIMARY KEY AUTO_INCREMENT,
    schedule_id INT NOT NULL,
    staff_id INT NOT NULL,

    FOREIGN KEY (schedule_id) REFERENCES schedules(schedule_id),
    FOREIGN KEY (staff_id) REFERENCES users(user_id)
);

INSERT INTO schedule_staff
(schedule_staff_id, schedule_id, staff_id)
VALUES
(501, 401, 2),
(502, 402, 3),
(503, 403, 4),
(504, 404, 5),
(505, 405, 6),
(506, 406, 7),
(507, 407, 2);

CREATE TABLE teaching_logs (
    log_id INT PRIMARY KEY AUTO_INCREMENT,
    schedule_id INT,
    staff_id INT,
    topics_covered TEXT,
    actual_start_time TIME,
    actual_end_time TIME,
    hours_completed DECIMAL(5,2),
    remark TEXT,
    status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
    reviewed_by INT,
    rejection_reason TEXT,
    reviewed_at TIMESTAMP NULL,
    submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (schedule_id) REFERENCES schedules(schedule_id),
    FOREIGN KEY (staff_id) REFERENCES users(user_id),
    FOREIGN KEY (reviewed_by) REFERENCES users(user_id)
);

INSERT INTO teaching_logs
(log_id, schedule_id, staff_id, topics_covered,
actual_start_time, actual_end_time, hours_completed,
remark, status, reviewed_by, rejection_reason, reviewed_at)
VALUES
(601, 401, 2, 'Introduction to Java and Java features','09:00:00', '11:00:00', 2.00,'Session completed successfully', 'approved', 1, NULL, '2027-01-04 12:00:00'),

(602, 402, 3, 'Python variables and data types','11:00:00', '13:00:00', 2.00,'All topics covered', 'approved', 1, NULL, '2027-01-06 14:00:00'),

(603, 403, 4, 'HTML tags and page structure','09:00:00', '12:00:00', 3.00,'Practical completed', 'approved', 1, NULL, '2027-01-11 13:00:00'),

(604, 404, 5, 'SQL commands and database basics','10:00:00', '12:00:00', 2.00,'Session completed', 'pending', NULL, NULL, NULL),

(605, 405, 6, 'React components and props','13:00:00', '15:00:00', 2.00,'Practical session completed', 'approved', 1, NULL, '2027-01-21 16:00:00'),

(606, 406, 7, 'Machine learning introduction','09:00:00', '11:00:00', 2.00,'Topics explained with examples', 'rejected', 1, 'Some topics were not covered', '2027-02-02 12:00:00'),

(607, 407, 2, 'Arrays and linked lists','11:00:00', '13:00:00', 2.00,'Practical completed successfully', 'pending', NULL, NULL, NULL);

SELECT * FROM users;

SELECT * FROM courses;

SELECT * FROM modules;

SELECT * FROM weekly_schedules;

SELECT * FROM schedules;

SELECT * FROM schedule_staff;

SELECT * FROM teaching_logs;