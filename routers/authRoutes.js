const express=require('express')
const db=require('../utils/dbConnection')
const dotenv=require('dotenv')
dotenv.config()
const {success,error}=require('../utils/apiResponse')
const router=express.Router()
const {authontication}=require('../middlewares/authMiddleware')

router.get("/",authontication,async(req,res)=>
{
   const sql="select * from teaching_logs";
   const [teaching_logs]=await db.execute(sql);
   
    res.json(success({"sign in":"successfull sign in",
        teaching_logs}))
   

})

module.exports=router;

