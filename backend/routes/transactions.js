const express = require("express");
const Transaction = require("../models/Transaction");
const Offer = require("../models/Offer");
const Product = require("../models/Product");

const router = express.Router();

async function restoreStock(decremented) {
  await Promise.all(
    decremented.map(({ barcode, quantity }) =>
      Product.updateOne({ barcode }, { $inc: { stock: quantity } })
    )
  );
}

router.post("/", async (req, res) => {
  const { phoneNumber, items } = req.body;

  if (!phoneNumber) {
    return res.status(400).json({ message: "Customer phone number is required" });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: "At least one product is required" });
  }

  const decremented = [];

  try {
    const normalizedItems = [];

    for (const item of items) {
      const quantity = Number(item.quantity);
      if (!item.barcode || !Number.isFinite(quantity) || quantity <= 0) {
        throw new Error("Invalid item in cart");
      }

      const product = await Product.findOneAndUpdate(
        { barcode: item.barcode, isActive: true, stock: { $gte: quantity } },
        { $inc: { stock: -quantity } },
        { new: true }
      );

      if (!product) {
        throw new Error(`${item.name || item.barcode} is out of stock or insufficient quantity`);
      }

      decremented.push({ barcode: product.barcode, quantity });

      normalizedItems.push({
        barcode: product.barcode,
        name: product.name,
        price: product.price,
        quantity,
      });
    }

    const txn = await Transaction.create({
      ...req.body,
      phoneNumber,
      items: normalizedItems,
    });

    if (req.body.offerCode) {
      await Offer.findOneAndUpdate({ code: req.body.offerCode }, { $inc: { usageCount: 1 } });
    }

    res.json(txn);
  } catch (err) {
    if (decremented.length > 0) {
      await restoreStock(decremented).catch(() => undefined);
    }
    res.status(400).json({ message: err.message });
  }
});

router.get("/", async (req, res) => {
  try {
    const txns = await Transaction.find().sort({ createdAt: -1 }).limit(500);
    res.json(txns);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
