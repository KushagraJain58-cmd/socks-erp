
const bcrypt = require("bcrypt");
const { MongoClient } = require("mongodb");

const uri = "mongodb://localhost:27017/";
const dbName = "socksERP";
const collectionName = "users";
const saltRounds = 10;

const adminUser = {
  firstName: "System",
  lastName: "Admin",
  email: "admin@socks.com",
  phone: "9876543210",
  role: "Admin",
  plainPassword: "Admin@123",
  isActive: true,
  lastLoginAt: null,
  createdBy: null
};

async function importAdminUser() {
  let client;

  try {
    client = new MongoClient(uri);
    await client.connect();

    const db = client.db(dbName);
    const collection = db.collection(collectionName);

    const hashedPassword = await bcrypt.hash(adminUser.plainPassword, saltRounds);
    const now = new Date();

    const payload = {
      firstName: adminUser.firstName,
      lastName: adminUser.lastName,
      email: adminUser.email.toLowerCase().trim(),
      phone: adminUser.phone,
      role: adminUser.role,
      password: hashedPassword,
      isActive: adminUser.isActive,
      lastLoginAt: adminUser.lastLoginAt,
      createdBy: adminUser.createdBy,
      createdAt: now,
      updatedAt: now
    };

    const result = await collection.updateOne(
      { email: payload.email },
      { $set: payload },
      { upsert: true }
    );

    if (result.upsertedCount > 0) {
      console.log("Inserted dummy admin user successfully.");
    } else if (result.modifiedCount > 0) {
      console.log("Updated existing admin user successfully.");
    } else {
      console.log("Admin user already exists and is unchanged.");
    }

    console.log("Login email:", adminUser.email);
    console.log("Login password:", adminUser.plainPassword);
  } catch (error) {
    console.error("Failed to import admin user:", error);
    process.exitCode = 1;
  } finally {
    if (client) {
      await client.close();
    }
  }
}

importAdminUser();
