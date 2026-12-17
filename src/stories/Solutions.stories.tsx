import type { Meta } from '@storybook/react-vite';
import { AuditEvent, BranchBar, CaptureItem, ExtractField, PackFile } from '../components';
import { IntakeSection, CaptureSection, TrainingSection, QuizPreview } from '../landing/Solutions';
import { copy } from '../landing/content';

export default { title: 'Components/Solutions', parameters: { layout: 'fullscreen' } } satisfies Meta;
export const ExtractFields = () => (
  <div className="sx-fields">
    {(['valid', 'review'] as const).map((state) => (
      <ExtractField key={state} state={state} label="Invoice total" value="৳ 4,86,200" source="p.1 · 99%" />
    ))}
  </div>
);
export const Audit = () => <AuditEvent time="10:02" event="Totals reconciled with line items" />;
export const QuizOptions = () => <QuizPreview {...copy.en.training} />;
export const CaptureItems = () => (
  <div className="sx-fields">
    {(['done', 'missing', 'todo'] as const).map((state, i) => (
      <CaptureItem
        key={state}
        state={state}
        title="Trade licence"
        meta={['3 pages · 98%', 'Needed before upload', 'Not scanned'][i]}
      />
    ))}
  </div>
);
export const PackFiles = () => (
  <>
    <PackFile name="loan-pack.pdf" meta="14 pages · contents page" ext="PDF" />
    <PackFile name="manifest.json" meta="fields, hashes, checklist" ext="JSON" />
  </>
);
export const BranchBars = () => (
  <div className="sx-panel sx-bars">
    <BranchBar branch="Motijheel" percent={96} />
    <BranchBar branch="Sylhet" percent={54} />
  </div>
);
export const Intake = () => (
  <div className="lp">
    <IntakeSection t={copy.en} />
  </div>
);
export const Capture = () => (
  <div className="lp">
    <CaptureSection t={copy.en} />
  </div>
);
export const Training = () => (
  <div className="lp">
    <TrainingSection t={copy.en} />
  </div>
);
