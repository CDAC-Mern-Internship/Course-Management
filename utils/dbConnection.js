const mysql  = require('mysql2/promise')
const dotenv = require('dotenv').config()

const db = mysql.createPool({

    host : process.env.DB_HOST,
    user : process.env.DB_USER,
    password : process.env.DB_PASSWORD,
    name: process.env.DB_NAME,
})