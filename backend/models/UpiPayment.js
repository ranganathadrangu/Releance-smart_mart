const mongoose = require("mongoose");

const itemSchema = new mongoose.Schema(
  {
    barcode: String,
    name: String,
    price: Number,
    quantity: Number,
  },
  { _id: false }
);

const upiPaymentSchema = new mongoose.Schema(
  {
    phoneNumber: { type: String, default: "" },
    utr: { type: String, default: "", index: true },
    merchantOrderId: { type: String, default: "", index: true },
    gateway: { type: String, default: "manual" },
    gatewayOrderId: { type: String, default: "" },
    gatewayState: { type: String, default: "" },
    amount: { type: Number, required: true },
    subtotal: { type: Number, default: 0 },
    gst: { type: Number, default: 0 },
    discount: { type: Number, default: 0 },
    offerCode: { type: String, default: "" },
    items: { type: [itemSchema], default: [] },
    paymentMethod: { type: String, default: "upi" },
    payee: { type: String, default: process.env.UPI_PAYEE_NUMBER || "7483392370" },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },
    note: { type: String, default: "" },
    transactionId: { type: String, default: "" },
    verifiedBy: { type: String, default: "" },
    verifiedAt: { type: Date },
  },
  { timestamps: true }
);

module.exports = mongoose.model("UpiPayment", upiPaymentSchema);
