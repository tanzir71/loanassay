import type { Meta, StoryObj } from '@storybook/react-vite';
import { Logo } from '../components';

const swatches = [
  ['navy', '#01295f'], ['ink', '#0e1a27'], ['teal', '#0b7a87'], ['teal tint', '#e8f6f7'],
  ['text', '#3e4b5b'], ['muted', '#5f6b7a'], ['canvas', '#f2f4f6'], ['hairline', '#dfe3e8'],
  ['red', '#b42318'], ['orange', '#d9773a'], ['amber', '#c98a14'], ['green', '#1a7f52'],
];

function Foundations() {
  return (
    <div style={{ display: 'grid', gap: 32 }}>
      <div style={{ display: 'flex', gap: 24, alignItems: 'center', flexWrap: 'wrap' }}>
        <Logo />
        <span style={{ background: '#0e1a27', padding: 12, borderRadius: 4 }}><Logo tone="dark" /></span>
        <Logo wordmark={false} size={32} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(108px, 1fr))', maxWidth: 780, gap: 12 }}>
        {swatches.map(([n, h]) => (
          <div key={n} style={{ background: '#fff', borderRadius: 4, overflow: 'hidden' }}>
            <div style={{ height: 48, background: h }} />
            <div style={{ padding: 8, fontSize: 11 }}>{n}<br /><code>{h}</code></div>
          </div>
        ))}
      </div>
      <div style={{ display: 'grid', gap: 8, background: '#fff', padding: 16, borderRadius: 4 }}>
        <span style={{ fontSize: 18, fontWeight: 600, color: '#0e1a27' }}>18 · KPI number 128</span>
        <span style={{ fontSize: 17, fontWeight: 600, color: '#0e1a27' }}>17 · Page title · Cases</span>
        <span style={{ fontSize: 13 }}>13 · Tabs and buttons</span>
        <span style={{ fontSize: 12 }}>12 · Body and table cells</span>
        <span style={{ fontSize: 11, color: '#5f6b7a' }}>11 · Meta and chips</span>
        <span style={{ fontSize: 10, color: '#5f6b7a', textTransform: 'uppercase', letterSpacing: '.04em' }}>10 · Column heads</span>
      </div>
    </div>
  );
}

const meta: Meta<typeof Foundations> = { title: 'Foundations/Brand, colour and type', component: Foundations };
export default meta;
export const Default: StoryObj<typeof Foundations> = {};
