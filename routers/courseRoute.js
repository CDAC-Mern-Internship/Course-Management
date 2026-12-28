const express=require('express')
const db=require('../utils/dbConnection')
const dotenv=require('dotenv')
dotenv.config()

const {success,error}=require('../utils/apiResponse')

const router=express.Router()

router.get('/',async(req,res)=>{
    try{
    const sql='select * from courses';
    const [rows]= await db.execute(sql);
    if(rows[0])
        res.json(success(rows))
    else
        res.json(error("Course data not found"))
   }
   catch(err)
   {
   res.json(error(err.message))
   }

})

router.post('/',async(req,res)=>{
    const {course_id,course_name,description,start_date,end_date,total_planned_hours,status}=req.body;
    const sql="insert into courses(course_id,course_name,description,start_date,end_date,total_planned_hours,status) values(?,?,?,?,?,?,?)";
    const [result]=await db.execute(sql,[course_id,course_name,description,start_date,end_date,total_planned_hours,status])
    if(result.affectedRows===1)
        res.json(success("new course save successfully."))
    else 
        res.json(error("course not saved"))

})

router.put("/:course_id",async(req,res)=>{
    const {course_id,course_name,description,start_date,end_date,total_planned_hours,status}=req.body;
    const sql="update courses set course_name=?,description=?,start_date=?,end_date=?,total_planned_hours=?,status=? where course_id=?"
    const [result]=await db.execute(sql,[course_name,description,start_date,end_date,total_planned_hours,status,req.params.course_id])
    if(result.affectedRows===1)
        res.json(success("course details updated successfully."))
    else 
        res.json(error("course not found"))
})

router.patch("/:course_id", async (req, res) => {
    const { status } = req.body;

    const sql = "UPDATE courses SET status=? WHERE course_id=?";

    const [result] = await db.execute(sql, [
        status,
        req.params.course_id
    ]);

    if (result.affectedRows === 1)
        res.json(success("Course status updated successfully."));
    else
        res.json(error("Course not found"));
});


router.delete("/:course_id",async(req,res)=>{
    const sql="delete from courses where course_id=?";
    const [result]=await db.execute(sql,[req.params.course_id])
    if(result.affectedRows===1)
        res.json(success("course deleted successfully."))
    else 
        res.json(error("course not found"))

})
//course Routes now remaining

module.exports=router;
