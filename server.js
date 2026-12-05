// imports
const express = require("express")
const app = express()
const dotenv = require("dotenv").config()

const morgan = require('morgan')
const cors = require('cors')
const helmet = require('helmet')
const connectToDB = require('./config/db.js')
const { standardLimiter } = require('./middleware/rateLimiters')


// Routes Import
const authRoutes = require('./routes/auth.routes')
const jamiyaRoutes = require('./routes/jamiya.routes')
const membershipRoutes = require('./routes/membership.routes')
const cycleRoutes = require ('./routes/cycle.routes')
const announcementRoutes = require('./routes/announcement.routes')
const paymentRoutes = require('./routes/payment.routes')
const joinRequestRoutes = require('./routes/joinRequest.routes')
const userRoutes = require('./routes/user.routes')

// Middleware
app.use(helmet())
app.use(cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true
}))
app.use(express.json())
app.use(morgan('dev'))

// Apply Standard Rate Limiter to all requests
app.use(standardLimiter)

app.get('/', (req, res) => {
  res.status(200).json({ message: 'Jamiya Hub API is running' });
});

// Health Check Route
app.get('/health', (req, res) => res.status(200).json({ status: 'ok' }))

// Routes
app.use('/auth', authRoutes)
app.use('/jamiyas', jamiyaRoutes)
app.use('/memberships', membershipRoutes)
app.use('/cycles' , cycleRoutes)
app.use('/announcements', announcementRoutes)
app.use('/payments', paymentRoutes)
app.use('/join-requests', joinRequestRoutes)
app.use('/users', userRoutes)

// Connect to database and start server
async function startServer() {
    try {
        const PORT = process.env.PORT || 3000

        await connectToDB();

        app.listen(PORT, () => {
            console.log(`App is running on port ${PORT}`);
        })

    } catch (error) {
        console.error('Failed to start server:', error.message)
        process.exit(1)
    }
}


startServer()
