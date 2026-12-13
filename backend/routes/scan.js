const express = require("express");
const Product = require("../models/Product");
const {
  normalizeBarcode,
  lookupOpenFoodFacts,
  extractWithGemini,
  upsertProduct,
} = require("../services/productLookup");

const router = express.Router();

router.post("/scan-ai", async (req, res) => {
  try {
    const barcode = normalizeBarcode(req.body.barcode);
    const base64Image = req.body.base64Image || req.body.image || "";
    if (!barcode) return res.status(400).json({ message: "barcode is required" });

    const existing = await Product.findOne({ barcode });
    if (existing && !/^Unnamed Product/i.test(existing.name)) {
      return res.json({
        ...existing.toObject(),
        autoDetected: true,
        created: false,
        source: "database",
      });
    }

    let info = null;
    if (base64Image) {
      info = await extractWithGemini(barcode, base64Image);
    }
    if (!info) {
      info = await lookupOpenFoodFacts(barcode);
    }
    if (!info) {
      info = {
        name: `Unnamed Product ${barcode}`,
        category: "Uncategorized",
        price: 0,
        source: "placeholder",
      };
    }

    const product = await upsertProduct(barcode, info);

    res.json({
      ...product.toObject(),
      autoDetected: info.source !== "placeholder",
      created: !existing,
      source: info.source,
    });
  } catch (error) {
    res.status(500).json({ error: "AI extraction failed", details: error.message });
  }
});

module.exports = router;
