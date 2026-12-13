const Product = require("../models/Product");

function normalizeBarcode(barcode) {
  return String(barcode || "").trim();
}

async function lookupOpenFoodFacts(barcode) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=product_name,brands,categories`,
      { signal: controller.signal, headers: { "User-Agent": "SmartMart-Checkout/1.0" } }
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (data.status !== 1 || !data.product) return null;
    const p = data.product;
    const brand = (p.brands || "").split(",")[0].trim();
    const name = [brand, (p.product_name || "").trim()].filter(Boolean).join(" ").trim();
    if (!name) return null;
    return {
      name: name.slice(0, 120),
      category: (p.categories || "").split(",")[0].trim() || "Uncategorized",
      price: 0,
      source: "openfoodfacts",
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function extractWithGemini(barcode, base64Image) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;

  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const cleanBase64 = String(base64Image).replace(/^data:image\/\w+;base64,/, "");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `Extract the retail product details from this packaging image.
                         Barcode scanned: ${barcode}.
                         Return ONLY valid JSON:
                         {"barcode": "${barcode}", "name": "", "grams": "", "price": 0}`,
                },
                {
                  inline_data: {
                    mime_type: "image/jpeg",
                    data: cleanBase64,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
          },
        }),
      }
    );

    if (!response.ok) return null;
    const data = await response.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return null;

    const parsed = JSON.parse(text);
    const name = String(parsed.name || "").trim();
    if (!name) return null;
    const grams = String(parsed.grams || "").trim();
    const displayName = grams ? `${name} ${grams}`.trim() : name;

    return {
      name: displayName.slice(0, 120),
      category: "AI Detected",
      price: Number(parsed.price) > 0 ? Number(parsed.price) : 0,
      source: "gemini",
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function upsertProduct(barcode, info) {
  const fallbackPrice = Number(process.env.AUTO_PRODUCT_PRICE ?? 0);
  const price =
    info.price && Number(info.price) > 0
      ? Number(info.price)
      : Number.isFinite(fallbackPrice)
        ? fallbackPrice
        : 0;

  return Product.findOneAndUpdate(
    { barcode },
    {
      $set: {
        name: info.name,
        price,
        category: info.category || "Uncategorized",
        isActive: true,
      },
      $setOnInsert: { stock: 0 },
    },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
  );
}

module.exports = {
  normalizeBarcode,
  lookupOpenFoodFacts,
  extractWithGemini,
  upsertProduct,
};
