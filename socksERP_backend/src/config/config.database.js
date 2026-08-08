const mongoose = require('mongoose');
const { DATABASE_URL,DATABASE_USER,DATABASE_PASS,DATABASE_NAME } = process.env;
mongoose.connect(DATABASE_URL,{family: 4, useNewUrlParser: true, useUnifiedTopology: true, dbName: "socksERP"});
const database = mongoose.connection;

database.on('error', (error) => {
    console.log(error)
})

database.once('connected', () => {
    console.log('Database Connected');
})