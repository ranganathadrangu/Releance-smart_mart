require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const bcrypt = require("bcryptjs");

const adminRoutes = require("./routes/admin");
const transactionRoutes = require("./routes/transactions");
const offerRoutes = require("./routes/offers");
const productRoutes = require("./routes/products");
const scanRoutes = require("./routes/scan");
const paymentRoutes = require("./routes/payments");
const phonepeRoutes = require("./routes/phonepe");
const recommendationRoutes = require("./routes/recommendations");
const chatbotRoutes = require("./routes/chatbot");
const Product = require("./models/Product");
const Admin = require("./models/Admin");

const app = express();

app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "2mb" }));

const DEFAULT_PRODUCTS = [
  { barcode: "8901030123456", name: "Milk", price: 50, stock: 50 },
  { barcode: "8901030123457", name: "Bread", price: 30, stock: 50 },
  { barcode: "8901030123458", name: "Eggs", price: 60, stock: 50 },
  { barcode: "8901030123459", name: "Butter", price: 40, stock: 50 },
];

async function seedProducts() {
  const count = await Product.countDocuments();
  if (count === 0) {
    await Product.insertMany(DEFAULT_PRODUCTS);
    console.log("Seeded default products");
  }
}

async function seedAdmin() {
  const phoneNumber = process.env.ADMIN_PHONE || "7483392370";
  const password = process.env.ADMIN_PASSWORD || "Salaga@1024";
  const existing = await Admin.findOne({ phoneNumber });
  if (!existing) {
    await Admin.create({ phoneNumber, password: await bcrypt.hash(password, 10) });
    console.log(`Seeded admin ${phoneNumber}`);
  }
}

mongoose.connect(process.env.MONGODB_URI)
  .then(async () => {
    console.log("MongoDB Connected");
    try {
      await seedProducts();
    } catch (err) {
      console.log("Product seed error:", err.message);
    }
    try {
      await seedAdmin();
    } catch (err) {
      console.log("Admin seed error:", err.message);
    }
  })
  .catch((err) => console.log("MongoDB connection error:", err.message));

app.get("/", (req, res) => {
  res.send("Backend Running");
});

app.use("/api/admin", adminRoutes);
app.use("/api/transactions", transactionRoutes);
app.use("/api/offers", offerRoutes);
app.use("/api/products", productRoutes);
app.use("/api", scanRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/payments/phonepe", phonepeRoutes);
app.use("/api/recommendations", recommendationRoutes);
app.use("/api/chatbot", chatbotRoutes);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
