/** The offer after the officer confirms (R6). Figma: "Offer card" 6670:3748. Navy fill, no shadow. */
export function OfferCard({ amount, rate, months, monthly, validity = 'Valid 7 days' }: { amount: string; rate: string; months: number; monthly: string; validity?: string }) {
  return (
    <div className="la-offer">
      <small>Your offer · {validity}</small>
      <strong>{amount}</strong>
      <dl>
        <div><dt>Rate</dt><dd>{rate}</dd></div>
        <div><dt>Months</dt><dd>{months}</dd></div>
        <div><dt>Monthly</dt><dd>{monthly}</dd></div>
      </dl>
    </div>
  );
}
