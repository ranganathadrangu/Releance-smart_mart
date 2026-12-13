import { useEffect, useState } from "react";
import { Sparkles, History, Tag, Plus, Loader2 } from "lucide-react";
import { Card } from "./card";
import { Button } from "./button";
import { api } from "../../api";
import type { RecommendationResult, RecommendedProduct } from "../../api";

interface SuggestionsProps {
  phoneNumber: string;
  onAddItem: (barcode: string) => void;
}

function ProductChip({
  product,
  onAddItem,
}: {
  product: RecommendedProduct;
  onAddItem: (barcode: string) => void;
}) {
  const outOfStock = (product.stock ?? 0) <= 0;

  return (
    <div className="flex items-center justify-between gap-3 rounded-md border border-gray-200 bg-white px-3 py-2">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-gray-900">{product.name}</p>
        <p className="text-xs text-gray-500">
          ₹{Number(product.price).toFixed(2)}
          {product.category ? ` · ${product.category}` : ""}
        </p>
      </div>
      <Button
        size="sm"
        onClick={() => onAddItem(product.barcode)}
        disabled={outOfStock}
        className="h-8 shrink-0 bg-blue-600 px-2.5 text-white hover:bg-blue-700"
        title={outOfStock ? "Out of stock" : `Add ${product.name}`}
      >
        <Plus className="mr-1 h-3.5 w-3.5" />
        {outOfStock ? "Out" : "Add"}
      </Button>
    </div>
  );
}

export function Suggestions({ phoneNumber, onAddItem }: SuggestionsProps) {
  const [data, setData] = useState<RecommendationResult | null>(null);
  const [loadedPhone, setLoadedPhone] = useState<string | null>(null);

  useEffect(() => {
    if (!phoneNumber) return;
    let active = true;
    api
      .getRecommendations(phoneNumber)
      .then((res) => {
        if (!active) return;
        setData(res);
        setLoadedPhone(phoneNumber);
      })
      .catch(() => {
        if (!active) return;
        setData(null);
        setLoadedPhone(phoneNumber);
      });
    return () => {
      active = false;
    };
  }, [phoneNumber]);

  const loading = phoneNumber !== "" && loadedPhone !== phoneNumber;

  if (loading) {
    return (
      <Card className="mb-4 flex items-center gap-2 border border-gray-200 bg-white p-4 text-sm text-gray-500 shadow-sm">
        <Loader2 className="h-4 w-4 animate-spin" />
        Finding items picked for you...
      </Card>
    );
  }

  if (!data) return null;

  const hasBuyAgain = data.buyAgain.length > 0;
  const hasSuggested = data.suggested.length > 0;
  const hasOffers = data.offers.length > 0;

  if (!hasBuyAgain && !hasSuggested && !hasOffers) return null;

  return (
    <Card className="mb-6 border border-gray-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center gap-2">
        <Sparkles className="h-5 w-5 text-amber-500" />
        <h3 className="text-base font-semibold text-gray-900">
          {hasBuyAgain ? "Welcome back! Picked for you" : "Popular picks for you"}
        </h3>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <div className="mb-2 flex items-center gap-1.5 text-sm font-medium text-gray-700">
            <History className="h-4 w-4 text-blue-600" />
            {hasBuyAgain ? "Buy again from your last purchase" : "Suggested products"}
          </div>
          {hasBuyAgain || hasSuggested ? (
            <div className="space-y-2">
              {(hasBuyAgain ? data.buyAgain : data.suggested).map((product) => (
                <ProductChip key={product.barcode} product={product} onAddItem={onAddItem} />
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-500">No products to suggest yet.</p>
          )}
        </div>

        <div>
          <div className="mb-2 flex items-center gap-1.5 text-sm font-medium text-gray-700">
            <Tag className="h-4 w-4 text-green-600" />
            Offers for you
          </div>
          {hasOffers ? (
            <div className="space-y-2">
              {data.offers.map((offer) => (
                <div
                  key={offer.id}
                  className="rounded-md border border-dashed border-green-300 bg-green-50 px-3 py-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-semibold text-green-800">{offer.code}</span>
                    <span className="text-xs font-medium text-green-700">
                      {offer.discountType === "percentage"
                        ? `${offer.discountValue}% off`
                        : `₹${offer.discountValue} off`}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-green-800/80">
                    {offer.description || "Apply this code at checkout"}
                    {offer.minPurchase ? ` · Min ₹${offer.minPurchase}` : ""}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-500">No active offers right now.</p>
          )}
        </div>
      </div>
    </Card>
  );
}
