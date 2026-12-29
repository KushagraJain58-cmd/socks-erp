require('dotenv').config();

// connect to MongoDB database
require('../src/config/config.database');

const express = require('express');
const http = require('http');
// const socketHandler = require('./config/socket');
const { logger } = require('./middleware/logger');
const errorHandler = require('./middleware/errorHandler');
const cors = require('cors');
const bodyParser = require('body-parser');
const cookieParser = require('cookie-parser');
const createError = require("http-errors");
const PORT = process.env.PORT || 8100;
const app = express();
const server = http.createServer(app);

// handle cors
app.use(cors());
app.use(express.json()); 
app.use(express.static('uploads')); 
app.use('/uploads', express.static('uploads'));

//Bithday reminder notification
// runBirthdayScheduler();
// runEventScheduler();

const userRoutes = require('../src/routes/user.route');
const authRoutes = require('../src/routes/auth.route');
const brandRoutes = require('../src/routes/brand.route');
const qualityRoutes = require('../src/routes/quality.route');
const machineRoutes = require('../src/routes/machine.route');
const categoryRoutes = require('../src/routes/category.route');
const itemRoutes = require('../src/routes/item.route');
const processFlowRoutes = require('../src/routes/processFlow.route');
const inventoryRoutes = require('../src/routes/inventory.route');
const auditLogRoutes = require("../src/routes/auditLog.route")

app.get("/", (req, res) => res.status(200).json({
    status: true,
    message: "Welcome to polstrat. This is the staging server"
}));

app.use(bodyParser.urlencoded({ extended: false }))
app.use(cookieParser())
app.use(bodyParser.json())

// routers
app.use("/api/users", userRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/brands", brandRoutes);
app.use("/api/qualities", qualityRoutes);
app.use("/api/machines", machineRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/items", itemRoutes);
app.use("/api/process-flow", processFlowRoutes);
app.use("/api/inventory", inventoryRoutes);
app.use("/api/auditLog",auditLogRoutes);
// catch 404 and forward to error handler
app.use((req, res, next) => {
    next(createError(404));
});

//place errorhandler at the end just before when we call our listner
app.use(errorHandler);

// Vercel runs the exported app as a serverless function, so only listen locally.
if (!process.env.VERCEL) {
    server.listen(PORT, (err) => {
        if (err) {
            console.log(err);
        } else {
            console.log(`Server is live at localhost:${PORT}`)
        }
    });
}

module.exports = app;
