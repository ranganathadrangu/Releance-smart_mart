export interface Product {
  barcode: string;
  name: string;
  price: number;
}

const products: Product[] = [
  { barcode: "8901030123456", name: "Milk", price: 50 },
  { barcode: "8901030123457", name: "Bread", price: 30 },
  { barcode: "8901030123458", name: "Eggs", price: 60 },
  { barcode: "8901030123459", name: "Butter", price: 40 },
];

export function getProductByBarcode(barcode: string): Product | undefined {
  return products.find(p => p.barcode === barcode);
}