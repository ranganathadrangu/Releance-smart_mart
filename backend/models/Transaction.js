const mongoose = require("mongoose");

const transactionSchema = new mongoose.Schema({
  phoneNumber: { type: String, required: true },
  items: [{
    name: String,
    quantity: Number,
    price: Number,
    barcode: String,
  }],
  subtotal: Number,
  gst: Number,
  total: Number,
  paymentMethod: String,
  utrNumber: { type: String, default: "" },
  discount: { type: Number, default: 0 },
  offerCode: { type: String, default: "" },
  date: { type: Date, default: Date.now },
}, { timestamps: true });

module.exports = mongoose.model("Transaction", transactionSchema);
