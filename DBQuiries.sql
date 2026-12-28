create database Course_Management_System;
use Course_Management_System;
show tables;

create table users 
(
  user_id int auto_increment primary key,
  name varchar(100) not null,
  email varchar(100) not null unique,
  password varchar(255) unique,
  phone varchar(15) unique,
  designation varchar(100),
  role enum('staff','admin'),
  status enum('active','inactive')
);



INSERT INTO users(name, email, password, phone, designation, role, status)
VALUES
('Amar','Amar@gmail.com','Amar@123',9845463454,'Lecturer','staff','active'),
('Bhumi', 'Bhumi@gmail.com', 'Bhumi@123', 9876543210, 'Professor', 'staff', 'active'),
('Sakshi', 'Sakshi@gmail.com', 'Sakshi@123', 9765432108, 'HOD', 'admin', 'active'),
('Rahul', 'Rahul@gmail.com', 'Rahul@123', 9898765432, 'Assistant Professor', 'staff', 'active'),
('Priya', 'Priya@gmail.com', 'Priya@123', 9123456780, 'Lecturer', 'staff', 'active'),
('Sneha', 'Sneha@gmail.com', 'Sneha@123', 9988776655, 'Coordinator', 'admin', 'active'),
('Rohan', 'Rohan@gmail.com', 'Rohan@123', 9876501234, 'Lecturer', 'staff', 'active'),
('Neha', 'Neha@gmail.com', 'Neha@123', 9012345678, 'Professor', 'staff', 'inactive'),
('Amit', 'Amit@gmail.com', 'Amit@123', 9098765432, 'Assistant Professor', 'staff', 'active');


--   create course table

create table courses
(
 course_id int primary key,
 course_name varchar(150) not null,
 description text,
 start_date date not null,
 end_date date not null,
 total_planned_hours decimal(8,2) check(total_planned_hours>0),
 status enum('completed','not completed')
)

ALTER TABLE courses
MODIFY status ENUM('completed', 'ongoing', 'planned');

alter table course rename to courses;
insert into courses values(101,'Mern Full stack','mern full stack with express.js','2026-10-10','2026-10-11',7,'completed');

INSERT INTO courses
VALUES
(102, 'Java Programming', 'Core Java with OOP concepts', '2026-10-12', '2026-11-12', 40, 'completed'),
(103, 'Python Programming', 'Python basics and advanced concepts', '2026-10-15', '2026-11-15', 45, 'completed'),
(104, 'Data Structures', 'DSA using Java', '2026-10-20', '2026-12-20', 60, 'ongoing'),
(105, 'Database Management', 'MySQL and database concepts', '2026-10-22', '2026-11-22', 35, 'completed'),
(106, 'Machine Learning', 'ML algorithms and model building', '2026-11-01', '2027-01-01', 50, 'ongoing'),
(107, 'Artificial Intelligence', 'AI fundamentals and applications', '2026-11-05', '2027-01-05', 55, 'ongoing'),
(108, 'Web Development', 'HTML, CSS, JavaScript and Bootstrap', '2026-11-10', '2027-01-10', 45, 'ongoing'),
(109, 'Cloud Computing', 'Cloud fundamentals and AWS', '2026-11-15', '2027-01-15', 40, 'planned'),
(110, 'Data Analytics', 'Data analysis using Python and Power BI', '2026-11-20', '2027-02-20', 60, 'planned');

select * from courses;


-- create table modules

create table modules
(
  module_id int primary key,
  course_id int ,foreign key(course_id) references courses(course_id),
  module_name varchar(150) not null,
  description text,
  planned_hours decimal(8,2),
   status ENUM('pending', 'ongoing', 'completed', 'cancelled')
    DEFAULT 'pending'
);

INSERT INTO modules
(module_id, course_id, module_name, description, planned_hours, status)
VALUES
(201, 101, 'HTML Fundamentals', 'Introduction to HTML tags and webpage structure', 10.00, 'completed'),
(202, 101, 'CSS Styling', 'CSS selectors, properties and layouts', 12.00, 'completed'),
(203, 101, 'JavaScript', 'JavaScript fundamentals and DOM manipulation', 15.00, 'ongoing'),
(204, 102, 'Java Basics', 'Variables, data types and operators', 10.00, 'completed'),
(205, 103, 'Python Basics', 'Variables, loops and functions', 12.00, 'completed'),
(206, 104, 'Arrays and Strings', 'Array operations and string manipulation', 15.00, 'ongoing'),
(207, 105, 'SQL Fundamentals', 'SQL queries and database operations', 10.00, 'completed'),
(208, 106, 'Regression', 'Linear and logistic regression algorithms', 18.00, 'pending'),
(209, 107, 'AI Fundamentals', 'Introduction to artificial intelligence', 15.00, 'pending'),
(210, 108, 'Bootstrap', 'Responsive web design using Bootstrap', 12.00, 'ongoing');


select * from modules;

-- create table schedules
create table schedules
(
  schedule_id int primary key,
  course_id int, foreign key(course_id) references courses(course_id),
  module_id int,foreign key(module_id) references modules(module_id),
  staff_id int,foreign key(staff_id) references users(user_id),
  schedule_date date,
  start_time time,
  end_time time,
  session_type enum('Lecturer','Lab'),
  topic varchar(250),
  status enum('scheduled', 'ongoing', 'completed', 'cancelled'),
  created_by int,foreign key(created_by) references users(user_id),
  created_at timestamp
);


INSERT INTO schedules
(schedule_id, course_id, module_id, staff_id, schedule_date,
 start_time, end_time, session_type, topic, status, created_by, created_at)
VALUES
(301, 101, 201, 1, '2026-12-22', '09:00:00', '10:00:00', 'Lecturer', 'Introduction to HTML', 'completed', 3, CURRENT_TIMESTAMP),

(302, 101, 202, 2, '2026-12-22', '10:00:00', '11:00:00', 'Lab', 'CSS Practical Session', 'completed', 3, CURRENT_TIMESTAMP),

(303, 101, 203, 4, '2026-12-23', '09:00:00', '11:00:00', 'Lecturer', 'JavaScript Fundamentals', 'scheduled', 3, CURRENT_TIMESTAMP),

(304, 102, 204, 5, '2026-12-23', '11:00:00', '12:00:00', 'Lab', 'Java Programming Practical', 'scheduled', 3, CURRENT_TIMESTAMP),

(305, 103, 205, 6, '2026-12-24', '09:00:00', '10:30:00', 'Lecturer', 'Python Basics', 'scheduled', 3, CURRENT_TIMESTAMP),

(306, 104, 206, 7, '2026-12-24', '11:00:00', '12:30:00', 'Lab', 'Arrays and Strings Practical', 'ongoing', 3, CURRENT_TIMESTAMP),

(307, 105, 207, 8, '2026-12-25', '09:00:00', '10:00:00', 'Lecturer', 'SQL Fundamentals', 'scheduled', 3, CURRENT_TIMESTAMP),

(308, 106, 208, 2, '2026-12-26', '10:00:00', '12:00:00', 'Lab', 'Linear Regression Implementation', 'scheduled', 3, CURRENT_TIMESTAMP),

(309, 107, 209, 4, '2026-12-27', '09:00:00', '10:30:00', 'Lecturer', 'Introduction to AI', 'cancelled', 3, CURRENT_TIMESTAMP),

(310, 108, 210, 9, '2026-12-28', '11:00:00', '12:00:00', 'Lab', 'Bootstrap Responsive Design', 'scheduled', 3, CURRENT_TIMESTAMP);

select * from schedules;
-- create table teaching_logs

create table teaching_logs
(
   log_id int primary key,
   schedule_id int,foreign key(schedule_id) references schedules(schedule_id),
   staff_id int,foreign key(staff_id) references users(user_id),
   topics_covered text,
   actual_start_time time,
   actual_end_time time,
   hours_completed decimal(5,2),
   remark text,
   status enum('submitted','Approved','Rejected'),
   reviewed_by int,foreign key(reviewed_by) references users(user_id),
   rejection_reason text,
   reviewed_at timestamp,
   submitted_at timestamp,
   updated_at timestamp   
);


INSERT INTO teaching_logs
(log_id, schedule_id, staff_id, topics_covered,
 actual_start_time, actual_end_time, hours_completed,
 remark, status, reviewed_by, rejection_reason,
 reviewed_at, submitted_at, updated_at)
VALUES

(1, 301, 1, 'Introduction to MERN Stack',
 '09:00:00', '10:00:00', 1.00,
 'Completed introduction successfully', 'Approved',
 2, NULL, '2026-12-15 14:20:00',
 '2026-12-15 10:15:22', '2026-12-15 14:20:00'),

(2, 302, 2, 'Core Java and OOP Concepts',
 '10:00:00', '11:30:00', 1.50,
 'Explained OOP concepts with examples', 'Approved',
 3, NULL, '2026-12-16 15:30:00',
 '2026-12-16 11:45:10', '2026-12-16 15:30:00'),

(3, 303, 3, 'Python Basics and Data Types',
 '09:00:00', '10:00:00', 1.00,
 'Covered variables and data types', 'submitted',
 NULL, NULL, NULL,
 '2026-12-17 10:20:35', '2026-12-17 10:25:00'),

(4, 304, 4, 'Arrays and Searching Algorithms',
 '11:00:00', '12:00:00', 1.00,
 'Completed searching algorithms', 'Approved',
 2, NULL, '2026-12-18 09:15:00',
 '2026-12-17 12:15:40', '2026-12-18 09:15:00'),

(5, 305, 5, 'SQL Queries and Joins',
 '10:00:00', '11:00:00', 1.00,
 'Explained different types of joins', 'submitted',
 NULL, NULL, NULL,
 '2026-12-18 11:30:15', '2026-12-18 11:35:00'),

(6, 306, 6, 'Introduction to Machine Learning',
 '09:30:00', '11:00:00', 1.50,
 'Covered supervised learning', 'Rejected',
 3, 'Teaching log details are incomplete',
 '2026-12-19 14:45:00',
 '2026-12-19 11:35:50', '2026-12-19 14:45:00'),

(7, 307, 7, 'HTML and CSS Fundamentals',
 '11:00:00', '12:00:00', 1.00,
 'Completed HTML forms and CSS styling', 'Approved',
 2, NULL, '2026-12-20 16:20:00',
 '2026-12-20 12:20:18', '2026-12-20 16:20:00'),

(8, 308, 8, 'Database Normalization',
 '09:00:00', '10:30:00', 1.50,
 'Explained 1NF, 2NF and 3NF', 'submitted',
 NULL, NULL, NULL,
 '2026-12-20 10:45:30', '2026-12-20 10:50:00'),

(9, 309, 9, 'Cloud Computing Fundamentals',
 '10:00:00', '11:00:00', 1.00,
 'Introduction to AWS services', 'Approved',
 3, NULL, '2026-12-21 15:10:00',
 '2026-12-21 11:15:45', '2026-12-21 15:10:00'),

(10, 310, 1, 'Data Analytics using Python',
 '11:00:00', '12:00:00', 1.00,
 'Covered Pandas and NumPy basics', 'submitted',
 NULL, NULL, NULL,
 '2026-12-22 12:10:25', '2026-12-22 12:15:00');

 
 


-- show tables
select * from users;
select * from courses;
select * from modules;
select * from schedules;
select * from teaching_logs;
