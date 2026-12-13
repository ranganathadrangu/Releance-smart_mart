export interface Offer {
  id: string;
  code: string;
  discountType: "percentage" | "fixed";
  discountValue: number;
  minPurchase: number;
  maxDiscount?: number;
  validUntil: string;
  isActive: boolean;
  usageCount: number;
}

export interface ProductOffer {
  barcode: string;
  offerType: "bogo" | "percentage";
  discountValue?: number;
  validFrom: string;
  validUntil: string;
  isActive: boolean;
}