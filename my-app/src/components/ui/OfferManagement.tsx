import { Button } from "./button";
import { Card } from "./card";

interface OfferManagementProps {
  onBack: () => void;
}

export function OfferManagement({ onBack }: OfferManagementProps) {
  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        <Button onClick={onBack} className="mb-4">Back to Dashboard</Button>
        <Card className="p-6">
          <h2 className="text-2xl font-bold mb-4">Offer Management</h2>
          <p className="text-gray-600">Use the "Product Offers" page to create and manage coupon offers stored in MongoDB.</p>
        </Card>
      </div>
    </div>
  );
}
