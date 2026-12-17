import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { CaseTabs, type CaseTabItem } from '../components';

const queue: CaseTabItem[] = [
  { id: 'mine', label: 'My queue', count: 12 }, { id: 'review', label: 'Needs review', count: 41 },
  { id: 'flagged', label: 'Flagged', count: 17, flag: true }, { id: 'waiting', label: 'Waiting on applicant', count: 23 },
  { id: 'all', label: 'All cases', count: 128 },
];
const caseTabs: CaseTabItem[] = [
  { id: 'overview', label: 'Overview' }, { id: 'docs', label: 'Documents', count: 9, flag: true },
  { id: 'cib', label: 'CIB', count: 4, flag: true }, { id: 'score', label: 'Scorecard' },
  { id: 'cash', label: 'Statements & cash flow', count: 2 }, { id: 'forensics', label: 'Forensics', count: 6, flag: true },
  { id: 'decision', label: 'Decision' }, { id: 'audit', label: 'Audit' },
];

function Live({ items, start }: { items: CaseTabItem[]; start: string }) {
  const [v, setV] = useState(start);
  return <div style={{ background: '#fff' }}><CaseTabs items={items} value={v} onChange={setV} /></div>;
}

const meta: Meta<typeof Live> = { title: 'Components/Case tabs', component: Live };
export default meta;
export const QueueViews: StoryObj<typeof Live> = { args: { items: queue, start: 'review' } };
export const InsideACase: StoryObj<typeof Live> = { args: { items: caseTabs, start: 'overview' } };
