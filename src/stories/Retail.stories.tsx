import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import {
  AddressBar, CheckRow, ChecklistItem, ConsentField, CoverageBars, ExportFileCard, FileStatus,
  MobileButton, MonthDots, OfferCard, ProductCard, RetailQueueRow,
} from '../components';

/* Retail add-on (v4). Mock data only; bank and applicant names are fictional. Figma: page "Assay v2 · Retail" 6671:3648. */
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const coverage = months.map((label, i) => ({ label, share: i === 7 ? 0.45 : 0.82 + ((i * 7) % 5) / 30 }));
const phone = { width: 360, background: '#f2f4f6', padding: 16, borderRadius: 16, display: 'grid', gap: 12 } as const;

const meta: Meta<typeof CheckRow> = { title: 'Retail/File checks', component: CheckRow, args: { title: 'Matches the Bengal Ledger CSV format', detail: 'Expected columns and date format · 1,486 rows' } };
export default meta;
type S = StoryObj<typeof CheckRow>;

export const Pass: S = { args: { status: 'pass' } };
export const Review: S = { args: { status: 'warn', title: 'Fewer SMS in August', detail: 'SMS on 14 of 31 days · phone change, or messages deleted' } };
export const Fail: S = { args: { status: 'fail', title: 'File seen on another application', detail: 'Same file hash as LN-R-26-0917' } };

export const BankFileChecks: S = {
  name: 'B2 · File checks',
  render: () => (
    <div style={{ width: 640, display: 'grid', gap: 12 }}>
      <FileStatus pass={6} review={1} />
      <div style={{ background: '#fff', padding: '4px 16px', borderRadius: 4 }}>
        <CheckRow title="Matches the Bengal Ledger CSV format" detail="Expected columns and date format · 1,486 rows" />
        <CheckRow title="Covers the 12 months asked for" detail="1 Jan to 31 Dec 2026" />
        <CheckRow title="Salary matches the bank statement" detail="6 of 6 overlapping months within 1%" />
        <CheckRow title="No sign the file was edited" detail="Row order, running totals and timestamps agree" />
        <CheckRow title="Not seen on another application" detail="File hash checked against 2,184 earlier files" />
        <CheckRow title="Phone number matches the applicant" detail="Same number as on the NID check" />
        <CheckRow status="warn" title="Fewer SMS in August" detail="SMS on 14 of 31 days · phone change, or messages deleted" />
      </div>
      <CoverageBars months={coverage} />
    </div>
  ),
};

export const Queue: S = {
  name: 'B1 · Retail queue rows',
  render: () => (
    <div role="table" style={{ width: 860 }}>
      <RetailQueueRow id="LN-R-26-1182" applicant="Nusrat Jahan" product="Wedding loan" amount="৳1,50,000" file="review" sent="2 h ago" />
      <RetailQueueRow id="LN-R-26-1179" applicant="Arif Hossain" product="Personal loan" amount="৳80,000" file="checked" sent="5 h ago" />
      <RetailQueueRow id="LN-R-26-1174" applicant="Farzana Akter" product="Travel loan" amount="৳2,00,000" file="none" sent="Yesterday" />
      <RetailQueueRow id="LN-R-26-1170" applicant="Mahmud Karim" product="Education loan" amount="৳1,20,000" file="reading" sent="Yesterday" />
    </div>
  ),
};

export const ApplicantChooseLoan: S = {
  name: 'R1 · Choose a loan',
  render: function R1() {
    const [pick, setPick] = useState(0);
    return (
      <div style={phone}>
        <AddressBar />
        <ProductCard name="Wedding loan" amount="Up to ৳3,00,000 · 6 to 18 months" rate="9.5%" note="Lower rate with a Bengal Ledger export" selected={pick === 0} onSelect={() => setPick(0)} />
        <ProductCard name="Personal loan" amount="Up to ৳5,00,000 · 12 to 36 months" rate="11%" selected={pick === 1} onSelect={() => setPick(1)} />
        <MobileButton>Continue</MobileButton>
      </div>
    );
  },
};

export const ApplicantDocuments: S = {
  name: 'R2 · Documents',
  render: () => (
    <div style={phone}>
      <AddressBar />
      <div style={{ background: '#fff', padding: '0 14px', borderRadius: 6 }}>
        <ChecklistItem title="NID, front and back" detail="Photo or PDF" state="added" />
        <ChecklistItem title="Selfie" detail="Matched to the NID photo" state="added" />
        <ChecklistItem title="Salary statement, 6 months" detail="PDF from your bank" />
        <ChecklistItem title="Bengal Ledger export" detail="CSV, up to 12 months · lowers the rate" state="optional" />
        <ChecklistItem title="What the loan is for" detail="Optional · a venue booking, admission letter or quote" state="optional" />
      </div>
      <MobileButton>Continue</MobileButton>
    </div>
  ),
};

export const ApplicantUpload: S = {
  name: 'R4 · Check the file before sending',
  render: () => (
    <div style={phone}>
      <AddressBar />
      <ExportFileCard name="bengal-ledger-2026.csv" size="412 KB" rows={1486} onReplace={() => {}} />
      <div style={{ background: '#0e1a27', color: '#fff', padding: 14, borderRadius: 6, display: 'grid', gap: 8 }}>
        <small style={{ font: '400 9px/1 var(--la-mono)', color: '#7fd3dc' }}>JAN – DEC 2026 · READ ON THIS PHONE</small>
        <b style={{ fontSize: 18 }}>12 months</b>
        <CoverageBars months={coverage} dark />
      </div>
      <div style={{ background: '#fff', padding: '0 14px', borderRadius: 6 }}>
        <ConsentField label="Every row in the file" detail="As Bengal Ledger exported it" />
        <ConsentField label="Monthly totals worked out from it" detail="Money in and out, spending groups" />
        <ConsentField label="Your SMS inbox" detail="Only the file you upload is sent" shared={false} />
      </div>
      <MobileButton>Send with my application</MobileButton>
      <MobileButton variant="link">Choose another file</MobileButton>
    </div>
  ),
};

export const ApplicantOffer: S = {
  name: 'R6 · Offer',
  render: () => (
    <div style={phone}>
      <AddressBar />
      <OfferCard amount="৳1,50,000" rate="9.5%" months={12} monthly="৳13,152" />
      <div style={{ background: '#fff', padding: 14, borderRadius: 6, display: 'grid', gap: 14 }}>
        <MonthDots label="Salary arrived on time" months={months.map(() => true)} />
        <MonthDots label="Bills paid on time" months={months.map((_, i) => i !== 7)} />
      </div>
      <MobileButton>Accept and read the agreement</MobileButton>
      <MobileButton variant="link">Change amount</MobileButton>
    </div>
  ),
};
