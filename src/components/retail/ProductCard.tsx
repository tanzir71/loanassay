/** A loan the bank offers by link (R1). Figma: "Product card" 6670:3746. */
export function ProductCard({ name, amount, rate, note, selected = false, onSelect }: { name: string; amount: string; rate: string; note?: string; selected?: boolean; onSelect?: () => void }) {
  return (
    <button type="button" className="la-product" aria-pressed={selected} onClick={onSelect}>
      <div><b>{name}</b><span>{amount}</span></div>
      <strong>{rate}</strong>
      {note && <small>{note}</small>}
    </button>
  );
}
