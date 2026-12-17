import { Tag, type TagTone } from '../Tag';

/** A retail application in the bank queue (B1). Figma: "Retail queue row" 6674:3754. */
export type FileState = 'checked' | 'review' | 'none' | 'reading';
const FILE: Record<FileState, [string, TagTone]> = { checked: ['File checked', 'green'], review: ['File to review', 'amber'], none: ['Documents only', 'neutral'], reading: ['Reading file', 'blue'] };

export function RetailQueueRow({ id, applicant, product, amount, file, sent }: { id: string; applicant: string; product: string; amount: string; file: FileState; sent: string }) {
  const [label, tone] = FILE[file];
  return (
    <div className="la-rqrow" role="row">
      <code role="cell">{id}</code>
      <b role="cell">{applicant}</b>
      <span role="cell">{product}</span>
      <span role="cell" className="la-rqrow__amt">{amount}</span>
      <span role="cell"><Tag tone={tone}>{label}</Tag></span>
      <span role="cell" className="la-rqrow__sent">{sent}</span>
    </div>
  );
}
