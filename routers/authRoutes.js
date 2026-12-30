const express=require('express')
const db=require('../utils/dbConnection')
const dotenv=require('dotenv').config()
const {success,error}=require('../utils/apiResponse')
const router=express.Router()
const {authentication}=require('../middlewares/authMiddleware')

router.get("/",authentication,async(req,res)=>
{
const express = require('express')
const dotenv = require('dotenv').config()

const db = require('../utils/dbConnection')
const {success,error} = require('../utils/apiResponse')
const router = express.Router()
const {authentication} = require('../middlewares/authMiddleware')

router.get("/", authentication, async(req,res) => {

   const sql="select * from teaching_logs";
   const [teaching_logs]=await db.execute(sql)
   
    res.json(success({"sign in":"successfull sign in", teaching_logs}))
   
})

module.exports=router;
module.exports = router
