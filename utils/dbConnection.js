const mysql = require('mysql2');

const db = mysql.createPool({
    host: 'localhost',
    user: 'root',
    password:'root',
    database:'cousre_management',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    ssl: false,
    enableKeepAlive: true,
    allowPublicKeyRetrieval: true
});

module.exports = db.promise();