const UpiPayment = require("../models/UpiPayment");
const Transaction = require("../models/Transaction");
const Product = require("../models/Product");

async function finalizeApproval(payment, verifiedBy) {
  if (payment.status === "approved") return payment;

  const utr = String(payment.utr || "").trim();
  if (utr) {
    const duplicate = await UpiPayment.findOne({
      utr,
      status: "approved",
      _id: { $ne: payment._id },
    });
    if (duplicate) {
      payment.status = "rejected";
      payment.note = "Duplicate UTR already used for another bill";
      payment.verifiedAt = new Date();
      await payment.save();
      const err = new Error("This UTR was already approved for another bill");
      err.code = "DUPLICATE";
      throw err;
    }
  }

  const txn = await Transaction.create({
    phoneNumber: payment.phoneNumber || "unknown",
    items: payment.items,
    subtotal: payment.subtotal,
    gst: payment.gst,
    total: payment.amount,
    paymentMethod: payment.paymentMethod || "upi",
    utrNumber: utr,
    discount: payment.discount || 0,
    offerCode: payment.offerCode || "",
    date: new Date(),
  });

  await Promise.all(
    (payment.items || []).map((item) =>
      Product.updateOne(
        { barcode: item.barcode, stock: { $gte: item.quantity } },
        { $inc: { stock: -item.quantity } }
      )
    )
  );

  payment.status = "approved";
  payment.verifiedAt = new Date();
  payment.verifiedBy = verifiedBy || "admin";
  payment.transactionId = String(txn._id);
  await payment.save();
  return payment;
}

module.exports = { finalizeApproval };
