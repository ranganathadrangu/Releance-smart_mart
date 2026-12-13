const express = require("express");
const Product = require("../models/Product");
const { lookupOpenFoodFacts } = require("../services/productLookup");

const router = express.Router();

router.post("/auto-detect", async (req, res) => {
  try {
    const barcode = String(req.body.barcode || "").trim();
    if (!barcode) return res.status(400).json({ message: "barcode is required" });

    const existing = await Product.findOne({ barcode });
    if (existing) {
      return res.json({ ...existing.toObject(), autoDetected: false, created: false });
    }

    const detected = await lookupOpenFoodFacts(barcode);
    const rawPrice = Number(process.env.AUTO_PRODUCT_PRICE ?? 0);
    const doc = {
      barcode,
      name: detected?.name || `Unnamed Product ${barcode}`,
      price: Number.isFinite(rawPrice) ? rawPrice : 0,
      stock: 0,
      category: detected?.category || "Uncategorized",
      isActive: true,
    };

    const product = await Product.findOneAndUpdate(
      { barcode },
      { $setOnInsert: doc },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
    );

    res.status(201).json({ ...product.toObject(), autoDetected: !!detected, created: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.get("/", async (req, res) => {
  try {
    const products = await Product.find().sort({ name: 1 });
    res.json(products);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.get("/:barcode", async (req, res) => {
  try {
    const product = await Product.findOne({ barcode: req.params.barcode });
    if (!product) {
      return res.status(404).json({ message: "Product not registered in database" });
    }
    res.json(product);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post("/", async (req, res) => {
  try {
    const { barcode, name, price, stock, category, isActive } = req.body;
    if (!barcode || !name || price === undefined) {
      return res.status(400).json({ message: "barcode, name and price are required" });
    }
    const existing = await Product.findOne({ barcode });
    if (existing) {
      return res.status(409).json({ message: "A product with this barcode already exists" });
    }
    const product = await Product.create({
      barcode,
      name,
      price,
      stock: stock ?? 0,
      category: category || "",
      isActive: isActive ?? true,
    });
    res.status(201).json(product);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.put("/:barcode", async (req, res) => {
  try {
    const product = await Product.findOneAndUpdate(
      { barcode: req.params.barcode },
      req.body,
      { new: true, runValidators: true }
    );
    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }
    res.json(product);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.delete("/:barcode", async (req, res) => {
  try {
    const product = await Product.findOneAndDelete({ barcode: req.params.barcode });
    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
