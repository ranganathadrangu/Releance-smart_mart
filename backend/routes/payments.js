const express = require("express");
const UpiPayment = require("../models/UpiPayment");
const Transaction = require("../models/Transaction");
const Product = require("../models/Product");

const router = express.Router();
const PAYEE = process.env.UPI_PAYEE_NUMBER || "7483392370";

function extractAmount(text) {
  const matches = [...text.matchAll(/(?:rs\.?|inr|₹)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/gi)];
  if (matches.length === 0) return null;
  const value = parseFloat(matches[0][1].replace(/,/g, ""));
  return Number.isFinite(value) ? value : null;
}

function extractUtr(text) {
  const labeled = text.match(
    /(?:utr|rrn|ref(?:erence)?\s*(?:no\.?|number)?|upi\s*(?:ref|txn|transaction)?)[^0-9]{0,15}(\d{12})/i
  );
  if (labeled) return labeled[1];
  const any = text.match(/(?:^|\D)(\d{12})(?:\D|$)/);
  return any ? any[1] : null;
}

async function finalizeApproval(payment, verifiedBy) {
  if (payment.status === "approved") return payment;

  const duplicate = await UpiPayment.findOne({
    utr: payment.utr,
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

  const txn = await Transaction.create({
    phoneNumber: payment.phoneNumber || "unknown",
    items: payment.items,
    subtotal: payment.subtotal,
    gst: payment.gst,
    total: payment.amount,
    paymentMethod: payment.paymentMethod || "upi",
    utrNumber: payment.utr,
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

router.post("/upi", async (req, res) => {
  try {
    const { phoneNumber, utr, items, subtotal, gst, total, paymentMethod, discount, offerCode } = req.body;
    const cleanUtr = String(utr || "").replace(/\s/g, "");

    if (!/^\d{12}$/.test(cleanUtr)) {
      return res.status(400).json({ message: "Enter the 12-digit UPI UTR from your payment" });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: "Cart is empty" });
    }
    if (!(Number(total) > 0)) {
      return res.status(400).json({ message: "Invalid payable amount" });
    }

    const alreadyApproved = await UpiPayment.findOne({ utr: cleanUtr, status: "approved" });
    if (alreadyApproved) {
      return res.status(409).json({ message: "This UTR was already used for another bill" });
    }

    const payment = await UpiPayment.create({
      phoneNumber: phoneNumber || "",
      utr: cleanUtr,
      amount: Number(total),
      subtotal: Number(subtotal) || 0,
      gst: Number(gst) || 0,
      discount: Number(discount) || 0,
      offerCode: offerCode || "",
      items,
      paymentMethod: paymentMethod || "upi",
      payee: PAYEE,
      status: "pending",
    });

    res.status(201).json({
      _id: payment._id,
      status: payment.status,
      utr: payment.utr,
      amount: payment.amount,
      payee: payment.payee,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

async function handleNotify(req, res) {
  try {
    const expected = process.env.UPI_NOTIFY_SECRET || "";
    const provided =
      req.get("x-upi-token") || req.query.token || (req.body && req.body.token) || "";
    if (expected && provided !== expected) {
      return res.status(401).json({ ok: false, message: "Invalid verification token" });
    }

    const body = req.body || {};
    const text = String(
      body.text || body.message || body.body || body.msg || body.sms || req.query.text || req.query.message || ""
    ).trim();
    if (!text) {
      return res.status(400).json({ ok: false, message: "No message text provided" });
    }

    const utr = extractUtr(text);
    const amount = extractAmount(text);

    let payment = null;
    if (utr) {
      payment = await UpiPayment.findOne({ utr, status: "pending" });
    } else if (amount != null) {
      const since = new Date(Date.now() - 30 * 60 * 1000);
      const candidates = await UpiPayment.find({ status: "pending", amount, createdAt: { $gte: since } });
      if (candidates.length === 1) payment = candidates[0];
    }

    if (!payment) {
      console.log(`[upi-notify] no match utr=${utr} amount=${amount}`);
      return res.json({ ok: true, matched: false, utr, amount, message: "No pending payment matched this message" });
    }

    if (amount != null && Math.abs(amount - payment.amount) > 1) {
      console.log(`[upi-notify] amount mismatch utr=${utr} got=${amount} expected=${payment.amount}`);
      return res.json({
        ok: true,
        matched: false,
        utr,
        amount,
        message: `Amount mismatch: message ${amount} vs bill ${payment.amount}`,
      });
    }

    await finalizeApproval(payment, "sms");
    console.log(`[upi-notify] auto-approved payment=${payment._id} utr=${payment.utr} amount=${payment.amount}`);
    return res.json({
      ok: true,
      matched: true,
      approved: true,
      paymentId: payment._id,
      utr: payment.utr,
      amount: payment.amount,
    });
  } catch (err) {
    const status = err.code === "DUPLICATE" ? 409 : 500;
    return res.status(status).json({ ok: false, matched: true, approved: false, message: err.message });
  }
}

router.post("/upi/notify", handleNotify);
router.get("/upi/notify", handleNotify);

router.get("/upi", async (req, res) => {
  try {
    const filter = req.query.status ? { status: String(req.query.status) } : {};
    const payments = await UpiPayment.find(filter).sort({ createdAt: -1 }).limit(200);
    res.json(payments);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.get("/upi/:id", async (req, res) => {
  try {
    const payment = await UpiPayment.findById(req.params.id);
    if (!payment) return res.status(404).json({ message: "Payment not found" });
    res.json(payment);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post("/upi/:id/approve", async (req, res) => {
  try {
    const payment = await UpiPayment.findById(req.params.id);
    if (!payment) return res.status(404).json({ message: "Payment not found" });
    await finalizeApproval(payment, "admin");
    res.json(payment);
  } catch (err) {
    res.status(err.code === "DUPLICATE" ? 409 : 500).json({ message: err.message });
  }
});

router.post("/upi/:id/reject", async (req, res) => {
  try {
    const payment = await UpiPayment.findById(req.params.id);
    if (!payment) return res.status(404).json({ message: "Payment not found" });
    if (payment.status === "approved") {
      return res.status(400).json({ message: "This payment is already approved" });
    }
    payment.status = "rejected";
    payment.note = String(req.body.note || "Payment not received");
    payment.verifiedBy = "admin";
    payment.verifiedAt = new Date();
    await payment.save();
    res.json(payment);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
