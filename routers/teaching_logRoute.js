
const express=require('express')
const db=require('../utils/dbConnection')
const dotenv=require('dotenv')
dotenv.config()

const {success,error}=require('../utils/apiResponse')

const router=express.Router()


// GET all teaching logs
router.get('/',async(req,res)=>{
    try{
        const sql='select * from teaching_logs';
        const [rows]=await db.execute(sql);

        if(rows[0])
            res.json(success(rows))
        else
            res.json(error("Teaching log data not found"))
    }
    catch(err)
    {
        res.json(error(err.message))
    }
})


// POST new teaching log
router.post('/',async(req,res)=>{
    try{
        const {
            log_id,
            schedule_id,
            staff_id,
            topics_covered,
            actual_start_time,
            actual_end_time,
            hours_completed,
            remark,
            status,
            reviewed_by,
            rejection_reason,
            reviewed_at,
            submitted_at,
            updated_at
        }=req.body;

        const sql="INSERT INTO teaching_logs(log_id,schedule_id,staff_id,topics_covered,actual_start_time,actual_end_time,hours_completed,remark,status,reviewed_by,rejection_reason,reviewed_at,submitted_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)";

        const [result]=await db.execute(sql,[
            log_id,
            schedule_id,
            staff_id,
            topics_covered,
            actual_start_time,
            actual_end_time,
            hours_completed,
            remark,
            status,
            reviewed_by,
            rejection_reason,
            reviewed_at,
            submitted_at,
            updated_at
        ])

        if(result.affectedRows===1)
            res.json(success("New teaching log saved successfully."))
        else
            res.json(error("Teaching log not saved"))
    }
    catch(err)
    {
        res.json(error(err.message))
    }
})


// PUT update complete teaching log
router.put("/:log_id",async(req,res)=>{
    try{
        const {
            schedule_id,
            staff_id,
            topics_covered,
            actual_start_time,
            actual_end_time,
            hours_completed,
            remark,
            status,
            reviewed_by,
            rejection_reason,
            reviewed_at,
            submitted_at,
            updated_at
        }=req.body;

        const sql="UPDATE teaching_logs SET schedule_id=?,staff_id=?,topics_covered=?,actual_start_time=?,actual_end_time=?,hours_completed=?,remark=?,status=?,reviewed_by=?,rejection_reason=?,reviewed_at=?,submitted_at=?,updated_at=? WHERE log_id=?";

        const [result]=await db.execute(sql,[
            schedule_id,
            staff_id,
            topics_covered,
            actual_start_time,
            actual_end_time,
            hours_completed,
            remark,
            status,
            reviewed_by,
            rejection_reason,
            reviewed_at,
            submitted_at,
            updated_at,
            req.params.log_id
        ])

        if(result.affectedRows===1)
            res.json(success("Teaching log details updated successfully."))
        else
            res.json(error("Teaching log not found"))
    }
    catch(err)
    {
        res.json(error(err.message))
    }
})


// PATCH update teaching log status
router.patch("/:log_id",async(req,res)=>{
    try{
        const {status}=req.body;

        const sql="UPDATE teaching_logs SET status=? WHERE log_id=?";

        const [result]=await db.execute(sql,[
            status,
            req.params.log_id
        ])

        if(result.affectedRows===1)
            res.json(success("Teaching log status updated successfully."))
        else
            res.json(error("Teaching log not found"))
    }
    catch(err)
    {
        res.json(error(err.message))
    }
})


// DELETE teaching log
router.delete("/:log_id",async(req,res)=>{
    try{
        const sql="DELETE FROM teaching_logs WHERE log_id=?";

        const [result]=await db.execute(sql,[req.params.log_id])

        if(result.affectedRows===1)
            res.json(success("Teaching log deleted successfully."))
        else
            res.json(error("Teaching log not found"))
    }
    catch(err)
    {
        res.json(error(err.message))
    }
})


// Export teaching log routes
module.exports=router;
