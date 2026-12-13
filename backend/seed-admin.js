require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const Admin = require("./models/Admin");

const PHONE = process.env.ADMIN_PHONE || "7483392370";
const PASSWORD = process.env.ADMIN_PASSWORD || "Salaga@1024";

(async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    const password = await bcrypt.hash(PASSWORD, 10);
    const admin = await Admin.findOneAndUpdate(
      { phoneNumber: PHONE },
      { phoneNumber: PHONE, password },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
    );
    console.log(`Admin ready: ${admin.phoneNumber}`);
  } catch (err) {
    console.error("Seed admin failed:", err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
