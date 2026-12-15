const express = require("express");
const UpiPayment = require("../models/UpiPayment");
const { finalizeApproval } = require("../services/paymentFinalize");

const router = express.Router();

const ENV_NAME = String(process.env.PHONEPE_ENV || "sandbox").toLowerCase();
const IS_LIVE = ["production", "prod", "live"].includes(ENV_NAME);

const AUTH_URL = IS_LIVE
  ? "https://api.phonepe.com/apis/identity-manager/v1/oauth/token"
  : "https://api-preprod.phonepe.com/apis/pg-sandbox/v1/oauth/token";
const PAY_URL = IS_LIVE
  ? "https://api.phonepe.com/apis/pg/checkout/v2/pay"
  : "https://api-preprod.phonepe.com/apis/pg-sandbox/checkout/v2/pay";
const STATUS_URL = IS_LIVE
  ? "https://api.phonepe.com/apis/pg/checkout/v2/order"
  : "https://api-preprod.phonepe.com/apis/pg-sandbox/checkout/v2/order";

const CLIENT_ID = process.env.PHONEPE_CLIENT_ID || "";
const CLIENT_SECRET = process.env.PHONEPE_CLIENT_SECRET || "";
const CLIENT_VERSION = process.env.PHONEPE_CLIENT_VERSION || "1";
const PAYEE = process.env.UPI_PAYEE_NUMBER || "7483392370";
const FRONTEND_URL = String(process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/+$/, "");

const isConfigured = Boolean(CLIENT_ID && CLIENT_SECRET);

let tokenCache = { token: "", expiresAt: 0 };

async function getAccessToken(force = false) {
  const now = Date.now();
  if (!force && tokenCache.token && now < tokenCache.expiresAt - 60000) {
    return tokenCache.token;
  }

  const body = new URLSearchParams({
    client_id: CLIENT_ID,
    client_version: CLIENT_VERSION,
    client_secret: CLIENT_SECRET,
    grant_type: "client_credentials",
  });

  const response = await fetch(AUTH_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.access_token) {
    throw new Error(data.message || data.error || "Could not authenticate with PhonePe");
  }

  const expiresAt = Number(data.expires_at)
    ? Number(data.expires_at) * 1000
    : now + 60 * 60 * 1000;

  tokenCache = { token: data.access_token, expiresAt };
  return tokenCache.token;
}

async function phonepeRequest(url, options = {}) {
  let token = await getAccessToken();
  let response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
      Authorization: `O-Bearer ${token}`,
    },
  });

  if (response.status === 401) {
    token = await getAccessToken(true);
    response = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
        Authorization: `O-Bearer ${token}`,
      },
    });
  }

  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, data };
}

async function fetchOrderStatus(merchantOrderId) {
  const url = `${STATUS_URL}/${encodeURIComponent(merchantOrderId)}/status?details=true`;
  return phonepeRequest(url, { method: "GET" });
}

function pickUtr(data) {
  const details = Array.isArray(data.paymentDetails) ? data.paymentDetails : [];
  for (const detail of details) {
    if (detail && detail.rail && detail.rail.utr) return String(detail.rail.utr);
    if (detail && Array.isArray(detail.splitInstruments)) {
      const split = detail.splitInstruments.find((s) => s && s.rail && s.rail.utr);
      if (split) return String(split.rail.utr);
    }
  }
  return "";
}

async function resolvePayment(merchantOrderId, verifiedBy) {
  const payment = await UpiPayment.findOne({ merchantOrderId, gateway: "phonepe" });
  if (!payment) return { payment: null, state: "NOT_FOUND" };
  if (payment.status === "approved") return { payment, state: "COMPLETED" };

  const { ok, data } = await fetchOrderStatus(merchantOrderId);
  if (!ok) return { payment, state: "PENDING", message: data.message };

  const state = String(data.state || "").toUpperCase();
  payment.gatewayState = state;

  const utr = pickUtr(data || {});
  if (utr) payment.utr = utr;

  if (state === "COMPLETED") {
    const approved = await finalizeApproval(payment, verifiedBy);
    return { payment: approved, state: "COMPLETED" };
  }

  if (state === "FAILED") {
    payment.status = "rejected";
    payment.note = data.errorCode || "Payment failed";
    payment.verifiedBy = verifiedBy;
    payment.verifiedAt = new Date();
    await payment.save();
    return { payment, state: "FAILED" };
  }

  await payment.save();
  return { payment, state: "PENDING" };
}

router.get("/config", (req, res) => {
  res.json({ configured: isConfigured, environment: IS_LIVE ? "production" : "sandbox" });
});

router.post("/create", async (req, res) => {
  try {
    if (!isConfigured) {
      return res.status(503).json({
        message:
          "PhonePe is not configured. Add PHONEPE_CLIENT_ID and PHONEPE_CLIENT_SECRET to backend/.env to enable instant UPI payments.",
      });
    }

    const { phoneNumber, items, subtotal, gst, total, discount, offerCode } = req.body || {};

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: "Cart is empty" });
    }

    const amount = Number(total);
    if (!(amount > 0)) {
      return res.status(400).json({ message: "Invalid payable amount" });
    }

    const merchantOrderId = `SM${Date.now().toString(36).toUpperCase()}${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`;

    const payment = await UpiPayment.create({
      phoneNumber: phoneNumber || "",
      utr: "",
      merchantOrderId,
      gateway: "phonepe",
      amount: Math.round(amount * 100) / 100,
      subtotal: Number(subtotal) || 0,
      gst: Number(gst) || 0,
      discount: Number(discount) || 0,
      offerCode: offerCode || "",
      items,
      paymentMethod: "phonepe",
      payee: PAYEE,
      status: "pending",
    });

    const redirectUrl = `${FRONTEND_URL}/?phonepe=return&orderId=${encodeURIComponent(merchantOrderId)}`;

    const { ok, data } = await phonepeRequest(PAY_URL, {
      method: "POST",
      body: JSON.stringify({
        merchantOrderId,
        amount: Math.round(amount * 100),
        expireAfter: 1200,
        paymentFlow: {
          type: "PG_CHECKOUT",
          message: "SmartMart self-checkout payment",
          merchantUrls: { redirectUrl },
        },
      }),
    });

    if (!ok || !data.redirectUrl) {
      payment.status = "rejected";
      payment.note = data.message || "PhonePe order creation failed";
      payment.verifiedBy = "phonepe";
      payment.verifiedAt = new Date();
      await payment.save();
      return res.status(502).json({
        message: data.message || "Could not start the PhonePe payment. Please try again.",
      });
    }

    payment.gatewayOrderId = data.orderId || "";
    payment.gatewayState = String(data.state || "PENDING").toUpperCase();
    await payment.save();

    return res.status(201).json({
      paymentId: payment._id,
      merchantOrderId,
      redirectUrl: data.redirectUrl,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

router.get("/status/:merchantOrderId", async (req, res) => {
  try {
    const { merchantOrderId } = req.params;
    const payment = await UpiPayment.findOne({ merchantOrderId, gateway: "phonepe" });
    if (!payment) {
      return res.status(404).json({ message: "Payment order not found" });
    }

    if (payment.status === "approved") {
      return res.json({
        status: "approved",
        transactionId: payment.transactionId,
        utr: payment.utr,
        amount: payment.amount,
      });
    }

    if (payment.status === "rejected") {
      return res.json({ status: "rejected", note: payment.note });
    }

    if (!isConfigured) {
      return res.json({ status: "pending", note: "PhonePe is not configured" });
    }

    const { payment: resolved, state, message } = await resolvePayment(merchantOrderId, "phonepe");

    if (state === "COMPLETED" && resolved) {
      return res.json({
        status: "approved",
        transactionId: resolved.transactionId,
        utr: resolved.utr,
        amount: resolved.amount,
      });
    }
    if (state === "FAILED" && resolved) {
      return res.json({ status: "rejected", note: resolved.note || "Payment failed" });
    }

    return res.json({ status: "pending", note: message });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

router.post("/webhook", async (req, res) => {
  try {
    const body = req.body || {};
    const payload = body.payload || body;
    const merchantOrderId = payload.merchantOrderId || body.merchantOrderId;

    if (!merchantOrderId) {
      return res.status(200).json({ ok: true, ignored: true });
    }

    if (!isConfigured) {
      return res.status(200).json({ ok: true, ignored: true });
    }

    await resolvePayment(String(merchantOrderId), "phonepe-webhook");
    return res.status(200).json({ ok: true });
  } catch (err) {
    return res.status(200).json({ ok: false, message: err.message });
  }
});

module.exports = router;
