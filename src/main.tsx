import { createRoot } from 'react-dom/client';
import './tokens.css';
import './components/components.css';
import { Landing } from './landing/Landing';
import { detectRegion, fallback, regional, remember, selectedRegion, type Region } from './landing/markets';
const root = createRoot(document.getElementById('root')!);
const title = document.title;
let generation = 0;

function render(region: Region, automatic: boolean) {
  document.documentElement.lang = region.language;
  document.title =
    region.code === 'BD' && region.language === 'en' ? title : 'LoanAssay · ' + regional(region).t.title;
  root.render(
    <Landing
      key={region.code + region.language}
      market={region}
      automatic={automatic}
      selectMarket={(value) => {
        remember(value);
        start();
      }}
    />,
  );
}
function start() {
  const id = ++generation;
  const manual = selectedRegion();
  render(manual || fallback, !manual);
  if (!manual)
    detectRegion().then((region) => {
      if (id === generation) render(region, true);
    });
}
window.addEventListener('popstate', () => {
  if (selectedRegion()) start();
});
start();
