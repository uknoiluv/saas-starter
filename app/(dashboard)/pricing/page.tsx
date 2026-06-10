import { checkoutAction } from '@/lib/payments/actions';
import { Check } from 'lucide-react';
import { getStripePrices, getStripeProducts } from '@/lib/payments/stripe';
import { getTeamForUser } from '@/lib/db/queries';
import { SubmitButton } from './submit-button';

// Prices are fresh for one hour max
export const revalidate = 3600;

export default async function PricingPage() {
  const [prices, products, team] = await Promise.all([
    getStripePrices(),
    getStripeProducts(),
    getTeamForUser()
  ]);

  const product = products[0];
  const price = prices.find((p) => p.productId === product?.id) ?? prices[0];
  const owned = !!team?.purchasedAt;

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="max-w-md mx-auto">
        <PricingCard
          name={product?.name || 'Lifetime License'}
          price={price?.unitAmount || 9900}
          features={[
            'Unlimited Usage',
            'Unlimited Workspace Members',
            'Email Support',
            'Lifetime Access'
          ]}
          priceId={price?.id}
          owned={owned}
        />
      </div>
    </main>
  );
}

function PricingCard({
  name,
  price,
  features,
  priceId,
  owned
}: {
  name: string;
  price: number;
  features: string[];
  priceId?: string;
  owned: boolean;
}) {
  return (
    <div className="pt-6">
      <h2 className="text-2xl font-medium text-gray-900 mb-2">{name}</h2>
      <p className="text-sm text-gray-600 mb-4">One-time payment</p>
      <p className="text-4xl font-medium text-gray-900 mb-6">
        ${price / 100}{' '}
        <span className="text-xl font-normal text-gray-600">
          lifetime
        </span>
      </p>
      <ul className="space-y-4 mb-8">
        {features.map((feature, index) => (
          <li key={index} className="flex items-start">
            <Check className="h-5 w-5 text-orange-500 mr-2 mt-0.5 flex-shrink-0" />
            <span className="text-gray-700">{feature}</span>
          </li>
        ))}
      </ul>
      {owned ? (
        <p className="text-green-600 font-medium">You own this license.</p>
      ) : (
        <form action={checkoutAction}>
          <input type="hidden" name="priceId" value={priceId} />
          <SubmitButton />
        </form>
      )}
    </div>
  );
}
