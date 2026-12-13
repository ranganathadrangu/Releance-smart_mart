const express = require("express");
const bcrypt = require("bcryptjs");
const Admin = require("../models/Admin");

const router = express.Router();

router.get("/exists/:phoneNumber", async (req, res) => {
  try {
    const admin = await Admin.findOne({ phoneNumber: req.params.phoneNumber });
    res.json({ exists: !!admin });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post("/setup", async (req, res) => {
  try {
    const { phoneNumber, password } = req.body;
    if (!phoneNumber || !password) return res.status(400).json({ message: "Phone and password required" });
    const existing = await Admin.findOne({ phoneNumber });
    if (existing) return res.status(400).json({ message: "Admin already exists" });
    const hashed = await bcrypt.hash(password, 10);
    const admin = await Admin.create({ phoneNumber, password: hashed });
    res.json({ ok: true, admin: { phoneNumber: admin.phoneNumber } });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { phoneNumber, password } = req.body;
    const admin = await Admin.findOne({ phoneNumber });
    if (!admin) return res.status(404).json({ exists: false, message: "Admin not found" });
    const ok = await bcrypt.compare(password, admin.password);
    if (!ok) return res.status(401).json({ message: "Invalid credentials" });
    res.json({ ok: true, admin: { phoneNumber: admin.phoneNumber } });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post("/change-password", async (req, res) => {
  try {
    const { phoneNumber, newPassword } = req.body;
    if (!phoneNumber || !newPassword) return res.status(400).json({ message: "Missing fields" });
    const admin = await Admin.findOne({ phoneNumber });
    if (!admin) return res.status(404).json({ message: "Admin not found" });
    admin.password = await bcrypt.hash(newPassword, 10);
    await admin.save();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
