import type { Meta, StoryObj } from '@storybook/react-vite';
import { KpiCell, SparkBars, SeverityBar, Ring, Bullet, ClassSquares, RiskGrade, RatingScale, gradeFrom } from '../components';

function KpiRow() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 2 }}>
      <KpiCell label="Open cases" value="128" viz={<SparkBars values={[6, 7, 7, 8, 9, 9, 10, 10, 11, 11, 12, 12]} />} delta="▲ 12 vs last week" />
      <KpiCell label="Flagged" value="17" viz={<SeverityBar parts={[{ n: 4, color: '#b42318' }, { n: 6, color: '#d9773a' }, { n: 7, color: '#e9c46a' }]} />} delta="4 critical · 6 high · 7 med" />
      <KpiCell label="Awaiting docs" value="23" viz={<Ring pct={62} />} delta="Median wait 2.4 days" />
      <KpiCell label="Median review" value="11 min" viz={<Bullet value={11} target={20} max={30} />} delta="▼ from 34 min · inside SLA" />
      <KpiCell label="CIB below rule" value="6" viz={<ClassSquares colors={['#e9c46a', '#e9c46a', '#e9c46a', '#d9773a', '#d9773a', '#b42318']} />} delta="SMA 3 · SS 2 · BL 1" />
      <KpiCell label="Synced today" value="46" viz={<Ring pct={98} color="#1a7f52" />} delta="1 retried · 0 dead letter" />
    </div>
  );
}

const meta: Meta<typeof KpiRow> = { title: 'Data display/Metrics and ratings', component: KpiRow };
export default meta;
export const KpiTiles: StoryObj<typeof KpiRow> = {};
export const RiskGrades: StoryObj<typeof KpiRow> = {
  render: () => (
    <div style={{ display: 'grid', gap: 10, background: '#fff', padding: 16, width: 280 }}>
      {([[92, 'UC'], [74, 'UC'], [68, 'SMA'], [61, 'SS'], [34, 'SMA']] as const).map(([a, c]) => (
        <div key={a} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
          <span>authenticity {a} · {c}</span><RiskGrade grade={gradeFrom(a, c)} />
        </div>
      ))}
    </div>
  ),
};
export const Ratings: StoryObj<typeof KpiRow> = {
  render: () => (
    <div style={{ display: 'grid', gap: 18, background: '#fff', padding: 16, width: 260 }}>
      <RatingScale title="ICRRS grade" steps={['1', '2', '3', '4', '5', '6']} active={3} valueLabel="Marginal · 4 of 6" />
      <RatingScale title="CIB status · worst party" steps={['UC', 'SMA', 'SS', 'DF', 'BL']} active={1} valueLabel="SMA" color="#c98a14" />
      <RatingScale title="Cash flow rating" steps={['Weak', 'Fair', 'Good', 'Strong']} active={1} valueLabel="Fair · 63" color="#c98a14" />
    </div>
  ),
};
