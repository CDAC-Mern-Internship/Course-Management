const  express = require('express')
const dotenv = require('dotenv').config()
const app = express()
app.use(express.json())

const staffRoutes = require('./routers/staffRoutes')

app.use("/staff", staffRoutes)

app.listen(process.env.PORT, (err) => {

    console.log(`Server started at port ${process.env.PORT}`)
    
})
