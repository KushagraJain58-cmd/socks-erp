const mongoose = require('mongoose');
const { DATABASE_URL,DATABASE_USER,DATABASE_PASS,DATABASE_NAME } = process.env;
mongoose
    .connect(DATABASE_URL, { family: 4, useNewUrlParser: true, useUnifiedTopology: true, dbName: "socksERP" })
    .catch((error) => {
        // Log instead of crashing the process (an unhandled rejection kills the serverless function).
        console.error('MongoDB connection failed. Check DATABASE_URL and Atlas Network Access:', error.message);
    });
const database = mongoose.connection;

database.on('error', (error) => {
    console.log(error)
})

database.once('connected', () => {
    console.log('Database Connected');
})