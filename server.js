const  express = require('express')
const dotenv = require('dotenv').config()
const app = express()
app.use(express.json())

// Import routers
const staffRoutes = require("./routers/staffRoutes");
const moduleRoutes = require("./routers/moduleRoutes");

// Use routers
app.use("/staff", staffRoutes);
app.use("/modules", moduleRoutes);


app.listen(process.env.PORT, (err) => {

    console.log(`Server started at port ${process.env.PORT}`)
    
})
