import type { Meta } from '@storybook/react-vite';
import {
  IndustryBand,
  IndustryHero,
  IndustryPage,
  TeamTile,
  FlowCard,
  IndustryTile,
} from '../landing/IndustryPage';
import { FactRow } from '../landing/Solutions';
import { FlaggedText } from '../components';
import { industries } from '../landing/industries';

export default { title: 'Pages/Industries', parameters: { layout: 'fullscreen' } } satisfies Meta;
const [docs, policy, voice] = industries;
export const DocumentIntake = () => <IndustryPage page={docs} />;
export const PolicyTraining = () => <IndustryPage page={policy} />;
export const BrandVoice = () => <IndustryPage page={voice} />;
export const BeyondBanking = () => (
  <div className="lp">
    <IndustryBand />
  </div>
);
export const Tile = () => (
  <div className="lp">
    <IndustryTile page={voice} />
  </div>
);
export const Hero = () => (
  <div className="lp ip">
    <IndustryHero page={docs} />
  </div>
);
export const Team = () => (
  <div className="lp ip">
    <TeamTile team={policy.teams[0]} slug={policy.slug} />
  </div>
);
export const Flow = () => (
  <div className="lp ip">
    <FlowCard page={docs} index={2} />
  </div>
);
export const Facts = () => (
  <div className="lp ip">
    <div className="lp-sec lp-sec--ink">
      <FactRow facts={voice.facts} />
    </div>
  </div>
);
export const Flag = () => (
  <p>
    Use a <FlaggedText>game-changing</FlaggedText> approach.
  </p>
);
