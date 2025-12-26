const mongoose = require("mongoose")


const connectDB =()=>{
    mongoose.connect(process.env.MONGODB_URI)
    .then(()=>{
        console.log("review DB connected successfully")
    })
    .catch(()=>{
        console.log("db connection failed")
        process.exit(1)
    })
}

module.exports= connectDB