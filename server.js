const  express = require('express')
const dotenv = require('dotenv').config()
const app = express()
app.use(express.json())

// Import routers

const moduleRoutes = require("./routers/moduleRoutes");
const courseRoutes=require("./routers/courseRoutes");
const staffRoutes = require('./routers/staffRoutes')
const teaching_logRoute=require('./routers/teaching_logRoute')
const authRoute=require('./routers/authRoutes')

app.use("/staff", staffRoutes)
app.use("/teaching_log",teaching_logRoute)
app.use("/auth",authRoute)
app.use("/course",courseRoutes)
app.use("/modules", moduleRoutes);


app.listen(process.env.PORT, (err) => {

    console.log(`Server started at port ${process.env.PORT}`)
    
})
