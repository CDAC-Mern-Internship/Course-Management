const express = require('express')
const {success, error} = require('../utils/apiResponse')
const db = require("../utils/dbConnection")

const router = express.Router()
const app = (express.json())

router.post("/add", async (req, res) => {

    const sql = "INSERT INTO users (name, email, password, phone, designation, role, status) VALUES (?, ?, ?, ?, ?, ?, ?)"
    const {name, email, password, phone, designation, role, status} = req.body
    const [result] = await db.execute(sql, [name, email, password, phone, designation, role, status])
    if (result.affectedRows === 1)
        res.json(success({
            user_id: result.insertId,name, email, phone, designation
        }))
    else
        res.json(error("Staff Not Saved"))
     
})

router.get("/all", async (req, res) => {

    const sql = 'SELECT * FROM users'
    const [rows] = await db.execute(sql, )
    res.json(success(rows))

}) 

router.get("/:user_id", async (req,res) => {

    const sql = "SELECT * FROM users WHERE user_id = ?"
    const [result] = await db.execute(sql, [req.params.user_id])
    if(result[0])
        res.json(success(result[0]))
    else
        res.json(error("Staff not found"))

})

router.put("/update/:user_id", async (req, res) => {

    const sql = "UPDATE users SET name=?, email=?, password=?, phone=?, designation=?, role=?, status=? WHERE user_id = ?"
    const {name, email, password, phone, designation, role, status} = req.body
    const [result] = await db.execute(sql, [name, email, password, phone, designation, role, status, req.params.user_id])
    res.json(success({count: result.affectedRows}))

})

router.delete("/deactivate/:user_id", async (req, res) => {

    const sql = `UPDATE users SET status='inactive' WHERE user_id=? AND role='Staff'`
    const [result] = await db.execute(sql, [req.params.user_id])
    res.json(success({ count: result.affectedRows }))

})

router.put("/activate/:user_id", async (req, res) => {

    const sql = `UPDATE users SET status='active' WHERE user_id=? AND role='Staff'`
    const [result] = await db.execute(sql, [req.params.user_id])
    res.json(success({ count: result.affectedRows }))
    
})

module.exports = router