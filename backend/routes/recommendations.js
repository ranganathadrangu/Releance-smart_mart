const express = require("express");
const Transaction = require("../models/Transaction");
const Product = require("../models/Product");
const Offer = require("../models/Offer");

const router = express.Router();

function isOfferLive(offer) {
  if (!offer || offer.isActive === false) return false;
  if (offer.validUntil) {
    const until = new Date(offer.validUntil);
    if (!Number.isNaN(until.getTime()) && until < new Date()) return false;
  }
  return true;
}

function toPlainProduct(product) {
  return {
    barcode: product.barcode,
    name: product.name,
    price: product.price,
    stock: product.stock ?? 0,
    category: product.category || "",
  };
}

async function buildRecommendations(phoneNumber) {
  const [transactions, products, offers, recentSales] = await Promise.all([
    phoneNumber
      ? Transaction.find({ phoneNumber }).sort({ createdAt: -1 }).limit(20).lean()
      : Promise.resolve([]),
    Product.find({ isActive: true }).lean(),
    Offer.find({ isActive: true }).lean(),
    Transaction.find().sort({ createdAt: -1 }).limit(300).lean(),
  ]);

  const productByBarcode = new Map(products.map((p) => [p.barcode, p]));

  const buyAgain = [];
  const seen = new Set();
  for (const txn of transactions) {
    for (const item of txn.items || []) {
      if (!item.barcode || seen.has(item.barcode)) continue;
      seen.add(item.barcode);
      const product = productByBarcode.get(item.barcode);
      if (!product) continue;
      buyAgain.push({
        ...toPlainProduct(product),
        lastQuantity: item.quantity || 1,
        lastBought: txn.createdAt || txn.date || null,
      });
      if (buyAgain.length >= 6) break;
    }
    if (buyAgain.length >= 6) break;
  }

  const popularity = new Map();
  for (const txn of recentSales) {
    for (const item of txn.items || []) {
      if (!item.barcode) continue;
      popularity.set(item.barcode, (popularity.get(item.barcode) || 0) + (item.quantity || 1));
    }
  }

  const boughtCategories = new Set(buyAgain.map((p) => p.category).filter(Boolean));

  const suggested = products
    .filter((p) => !seen.has(p.barcode) && (p.stock ?? 0) > 0)
    .map((p) => {
      const plain = toPlainProduct(p);
      return {
        ...plain,
        popularity: popularity.get(p.barcode) || 0,
        sameCategory: boughtCategories.has(plain.category) ? 1 : 0,
      };
    })
    .sort((a, b) => {
      if (b.sameCategory !== a.sameCategory) return b.sameCategory - a.sameCategory;
      if (b.popularity !== a.popularity) return b.popularity - a.popularity;
      return a.name.localeCompare(b.name);
    })
    .slice(0, 8)
    .map(({ popularity: _popularity, sameCategory: _sameCategory, ...rest }) => rest);

  const liveOffers = offers
    .filter(isOfferLive)
    .sort((a, b) => (b.discountValue || 0) - (a.discountValue || 0))
    .slice(0, 6)
    .map((o) => ({
      id: o._id,
      code: o.code,
      description: o.description || "",
      discountType: o.discountType,
      discountValue: o.discountValue,
      minPurchase: o.minPurchase || 0,
      maxDiscount: o.maxDiscount,
      validUntil: o.validUntil || "",
    }));

  return {
    phoneNumber,
    hasHistory: transactions.length > 0,
    buyAgain,
    suggested,
    offers: liveOffers,
  };
}

router.get("/:phoneNumber", async (req, res) => {
  const phoneNumber = String(req.params.phoneNumber || "").trim();
  try {
    const data = await buildRecommendations(phoneNumber);
    res.json(data);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
module.exports.buildRecommendations = buildRecommendations;
