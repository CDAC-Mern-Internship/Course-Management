const dotenv = require('dotenv').config()
const express = require('express')

const jwt = require('jsonwebtoken')
const db = require('../utils/dbConnection')

const router = express.Router()
const {success,error} = require('../utils/apiResponse')

const authentication = (req,res,next) => { 
   
    const token = req.headers.authorization?.split(" ")[1];
    if(!token)
    {

        res.json(error("invalid token"))
        return

    }

    req.user = jwt.verify(token, process.env.JWT_SECRET)
    console.log({"req url":req.url, "req user":req.user})

    next()

}

module.exports = {authentication}