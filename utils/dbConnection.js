const mysql  = require('mysql2/promise')
const dotenv = require('dotenv').config()

const db = mysql.createPool({

    host : process.env.DB_HOST,
    user : process.env.DB_USER,
    password : process.env.DB_PASSWORD,
    database : process.env.DB_DATABASENAME,
    port : process.env.DB_PORT || 3306
    
})

module.exports = db