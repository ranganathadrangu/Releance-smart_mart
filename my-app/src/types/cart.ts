import type { ProductOffer } from "./offers.ts";

export interface Product {
  barcode: string;
  name: string;
  price: number;
}

export interface CartItem extends Product {
  barcode: string;
  name: string;
  price: number;
  quantity: number;
  stock?: number;
  productOffer?: ProductOffer;
}