import type { Meta, StoryObj } from '@storybook/react-vite';
import { CibClass } from '../components';

export default { title: 'Components/CIB class', component: CibClass } satisfies Meta<typeof CibClass>;

export const Classifications: StoryObj<typeof CibClass> = {
  render: () => (
    <div style={{ display: 'grid', gap: 8 }}>
      {(['UC', 'SMA', 'SS', 'DF', 'BL'] as const).map((c) => <CibClass key={c} code={c} showLabel />)}
    </div>
  ),
};
