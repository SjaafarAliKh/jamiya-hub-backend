// imports
const express = require("express") //importing express package
const app = express() // creates a express application
const dotenv = require("dotenv").config() //this allows me to use my .env values in this file
const morgan = require('morgan')
const cors = require('cors')
const connectToDB = require('./config/db.js')


// Routes Import
const authRoutes = require('./routes/auth.routes')
const jamiyaRoutes = require('./routes/jamiya.routes')
const membershipRoutes = require('./routes/membership.routes')
const CycleRoutes = require ('./routes/cycle.routes')
// Middleware
app.use(
    cors({
        origin: process.env.CLIENT_URL || 'http://localhost:5173',
    })
);
app.use(express.json())
app.use(morgan('dev'))



// Routes
app.use('/auth', authRoutes)
app.use('/jamiyas', jamiyaRoutes)
app.use('/memberships', membershipRoutes)
app.use('/cycles' , CycleRoutes)


// connect to database and listen on Port 3000
async function startServer() {
    const PORT = process.env.PORT || 3000;
    await connectToDB();

    app.listen(PORT, () => {
        console.log(`App is running on port ${PORT}`);
    });
}
startServer();