import type { Meta, StoryObj } from '@storybook/react-vite';
import { Tag } from '../components';

export default { title: 'Components/Tag', component: Tag } satisfies Meta<typeof Tag>;

export const Statuses: StoryObj<typeof Tag> = {
  render: () => (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      <Tag tone="neutral">Under review</Tag><Tag tone="amber">Awaiting docs</Tag><Tag tone="green">Approved · synced</Tag>
      <Tag tone="red">Flagged</Tag><Tag tone="blue">Reading files</Tag><Tag tone="orange">Check enum</Tag>
    </div>
  ),
};
