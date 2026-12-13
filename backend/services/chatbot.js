const Product = require("../models/Product");
const Offer = require("../models/Offer");
const Transaction = require("../models/Transaction");
const { buildRecommendations } = require("../routes/recommendations");

function isOfferLive(offer) {
  if (!offer || offer.isActive === false) return false;
  if (offer.validUntil) {
    const until = new Date(offer.validUntil);
    if (!Number.isNaN(until.getTime()) && until < new Date()) return false;
  }
  return true;
}

function describeOffer(offer) {
  const value =
    offer.discountType === "percentage"
      ? `${offer.discountValue}% off`
      : `₹${offer.discountValue} off`;
  const min = offer.minPurchase ? ` on purchases above ₹${offer.minPurchase}` : "";
  const desc = offer.description ? ` — ${offer.description}` : "";
  return `• ${offer.code}: ${value}${min}${desc}`;
}

async function buildContext(phoneNumber) {
  const [products, offers, recommendations] = await Promise.all([
    Product.find({ isActive: true }).sort({ name: 1 }).lean(),
    Offer.find({ isActive: true }).sort({ createdAt: -1 }).lean(),
    buildRecommendations(phoneNumber).catch(() => null),
  ]);

  return {
    products: products.map((p) => ({
      name: p.name,
      price: p.price,
      category: p.category || "Uncategorized",
      stock: p.stock ?? 0,
    })),
    offers: offers.filter(isOfferLive).map((o) => ({
      code: o.code,
      description: o.description || "",
      discountType: o.discountType,
      discountValue: o.discountValue,
      minPurchase: o.minPurchase || 0,
    })),
    buyAgain: recommendations?.buyAgain || [],
    suggested: recommendations?.suggested || [],
    hasHistory: recommendations?.hasHistory || false,
  };
}

function buildGeminiPrompt(message, context) {
  const productLines = context.products
    .slice(0, 40)
    .map((p) => `- ${p.name} (₹${p.price})${p.stock <= 0 ? " [out of stock]" : ""}`)
    .join("\n");
  const offerLines = context.offers.length
    ? context.offers
        .map((o) => `- ${o.code}: ${o.discountType === "percentage" ? `${o.discountValue}%` : `₹${o.discountValue}`} off${o.minPurchase ? ` above ₹${o.minPurchase}` : ""}${o.description ? ` (${o.description})` : ""}`)
        .join("\n")
    : "- No active offers right now.";
  const buyAgainLines = context.buyAgain.length
    ? context.buyAgain.map((p) => `- ${p.name} (₹${p.price})`).join("\n")
    : "- No previous purchases yet.";

  return `You are "SmartMart Assistant", a friendly customer-service and shopping helper for SmartMart, a self-service supermarket checkout app.

App facts:
- Customers log in with a phone number and a 6-digit OTP (demo code is 123456).
- They scan or type a barcode to add products to the cart, review the order, apply a promo code, and pay.
- Payment options: UPI/QR (Google Pay, PhonePe, Paytm) or debit/credit card. For UPI the customer pays via the store QR and submits the 12-digit UTR, which the store verifies.
- GST is 18% and is added to the discounted subtotal.
- After payment a receipt is shown and can be printed.

Known products:
${productLines || "- No products available yet."}

Active offers:
${offerLines}

This customer's previous purchases (buy again):
${buyAgainLines}

Rules:
- Reply in short, helpful, friendly sentences. Use ₹ for prices.
- Only talk about SmartMart, shopping, products, offers, payments, orders and app help.
- If asked for recommendations, prefer products the customer bought before, then active offers.
- Do not invent products, prices or offers that are not listed above. If unsure, say you are not sure and suggest asking store staff.

Customer message: ${message}`;
}

async function askGemini(message, context) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: buildGeminiPrompt(message, context) }] }],
          generationConfig: { temperature: 0.4, maxOutputTokens: 512 },
        }),
      }
    );
    if (!response.ok) return null;
    const data = await response.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    return text ? text.trim() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function ruleBasedReply(message, context) {
  const text = String(message || "").toLowerCase();
  const has = (...words) => words.some((w) => text.includes(w));

  const offerText = context.offers.length
    ? context.offers.map(describeOffer).join("\n")
    : "There are no active offers right now, but please check back soon.";

  if (/^(hi|hii|hey|hello|namaste|good (morning|afternoon|evening))\b/.test(text)) {
    return "Hello! I'm SmartMart Assistant. I can help you scan products, understand offers, choose a payment method, or suggest items based on your last purchase. What can I help you with?";
  }

  if (has("offer", "discount", "promo", "coupon", "deal", "cashback")) {
    return `Here are the current offers you can use at checkout:\n${offerText}\nEnter the code in the "Promo code" box on the checkout screen to apply it.`;
  }

  if (has("pay", "payment", "upi", "gpay", "google pay", "phonepe", "paytm", "card", "qr", "utr")) {
    return "You can pay by UPI/QR (Google Pay, PhonePe, Paytm) or debit/credit card. For UPI: scan the store QR, pay the exact total, then enter the 12-digit UTR on the payment screen so the store can verify it. GST (18%) is added to your discounted total.";
  }

  if (has("scan", "barcode", "add item", "add product", "how to shop", "how to buy", "checkout", "cart", "how do i use")) {
    return "To shop: type or scan a product barcode on the checkout screen and press Add. Use your camera button to scan. Adjust quantities in the cart, apply a promo code if you have one, then proceed to payment. Pre-registered products work instantly.";
  }

  if (has("recommend", "suggest", "what should i buy", "buy again", "reorder", "previous", "last buy", "last purchase", "restock")) {
    if (context.buyAgain.length) {
      const lines = context.buyAgain.map((p) => `• ${p.name} — ₹${p.price}`).join("\n");
      return `Based on your last purchase, you may want to restock:\n${lines}\nYou can tap Add on the suggestions above the cart to add them quickly.`;
    }
    if (context.suggested.length) {
      const lines = context.suggested.slice(0, 5).map((p) => `• ${p.name} — ₹${p.price}`).join("\n");
      return `You don't have purchase history yet. Some popular picks today:\n${lines}`;
    }
    return "I couldn't find products to suggest yet. Try scanning a product or ask the store staff for help.";
  }

  if (has("login", "log in", "sign in", "otp", "phone number", "account", "verify")) {
    return "To log in, choose Customer and enter your 10-digit phone number, then enter the 6-digit OTP. In demo mode the OTP is 123456. Staff/Admin log in with a password instead.";
  }

  if (has("receipt", "gst", "tax", "bill", "invoice")) {
    return "GST is 18% and is added to your discounted subtotal. After a successful payment your bill/receipt is shown and can be printed or saved.";
  }

  if (has("refund", "return", "cancel", "exchange")) {
    return "For refunds, returns or exchanges, please contact the store staff at the billing counter with your receipt. I can guide you through the app, but refunds are handled by store staff.";
  }

  if (has("admin", "staff", "manager", "dashboard", "product manage", "sales report")) {
    return "Staff/Admin can log in with a password to manage products, offers, pending UPI payments and view sales history from the dashboard.";
  }

  if (has("help", "support", "contact", "service", "problem", "issue", "error", "not working")) {
    return "I'm here to help! You can ask me about scanning items, promo codes/offers, payment methods, your receipt, or product suggestions. For issues that need a person, please reach the store staff at the billing counter.";
  }

  if (has("thank", "thanks", "thx")) {
    return "You're welcome! Happy shopping at SmartMart. Let me know if you need anything else.";
  }

  const matched = context.products.find((p) => text.includes(p.name.toLowerCase()));
  if (matched) {
    const stockText = matched.stock > 0 ? `${matched.stock} in stock` : "currently out of stock";
    return `${matched.name} is priced at ₹${matched.price} (${stockText}). Scan its barcode or search for it at the store to add it to your cart.`;
  }

  if (has("price", "cost", "how much", "stock", "available")) {
    const lines = context.products
      .slice(0, 6)
      .map((p) => `• ${p.name} — ₹${p.price}${p.stock > 0 ? "" : " (out of stock)"}`)
      .join("\n");
    return lines
      ? `Here are some available products:\n${lines}\nScan a barcode to see its exact price at checkout.`
      : "I don't have product prices right now. Please check with store staff.";
  }

  return "I'm not sure about that yet. I can help with scanning products, offers and promo codes, payment methods, receipts, login/OTP, and item suggestions. Could you rephrase or ask about one of those?";
}

async function answerChat(message, phoneNumber) {
  const context = await buildContext(phoneNumber);
  const aiReply = await askGemini(message, context);
  if (aiReply) {
    return { reply: aiReply, source: "gemini" };
  }
  return { reply: ruleBasedReply(message, context), source: "rules" };
}

module.exports = { answerChat, buildContext, ruleBasedReply };
