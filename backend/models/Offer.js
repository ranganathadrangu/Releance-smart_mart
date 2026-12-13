const mongoose = require("mongoose");

const offerSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true },
  description: { type: String, default: "" },
  discountType: { type: String, enum: ["percentage", "fixed"], required: true },
  discountValue: { type: Number, required: true },
  minPurchase: { type: Number, default: 0 },
  maxDiscount: { type: Number },
  validUntil: { type: String, default: "" },
  isActive: { type: Boolean, default: true },
  usageCount: { type: Number, default: 0 },
}, { timestamps: true });

module.exports = mongoose.model("Offer", offerSchema);
