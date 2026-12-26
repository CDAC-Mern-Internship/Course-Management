const express = require('express')
const db = require('mysql -u root ./db')
const {success, error} = require('../utils')

const router = express.Router()

router.get("/", async(req, res) => {

    const sql = "Select * from staff"
    const [rows] = await db.execute(sql)
    res.json(success(rows))

})

router.get("/:staff_id", async (req, res) => {

    const sql = "Select * from staff Where satff_id=?"
    const [rows] = await db.execute(sql)
    if(rows[0])
        res.json(success(rows[0]))
    else
        res.json(error("Staff Not Found"))
})

router.post("/", async (req,res) => {

    const sql = "Insert into satff values(?,?,?,?,?,?)"
    const {} = req.body
    const [result] = await db.execute(sql, [])
})