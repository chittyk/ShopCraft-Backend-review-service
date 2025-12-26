require("dotenv").config()
const express = require("express")
const cors  = require("cors")
const router = require("./routes/router")
const connectDB = require("./config/db")

const app = express()

app.use(express.json())
app.use(cors())

connectDB()

app.use('/api/review',router)

const PORT = process.env.PORT
app.listen(PORT,()=>{
    console.log("review server : ",PORT)
})
