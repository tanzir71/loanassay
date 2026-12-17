import type { Draft, Brief, Guide, Finding } from '../app/Voice';
import { maker, now } from './portfolio';
const guide: Guide = {
  id: 'sample',
  name: 'Sample · Demo Bank',
  tone: 'Use plain words. Name the service and explain the next step.',
  banned: { 'hassle-free': 'simple', revolutionary: '', 'instant approval': 'a decision after review' },
  required: ['Demo Bank'],
  reading: 55,
  limits: { post: 280, email: 1500, page: 4500, release: 3000 },
};
function checked(text: string, brief: Brief) {
  const findings: Finding[] = [];
  const flag = (kind: string, start: number, end: number, note: string) =>
    findings.push({
      kind,
      start: Array.from(text.slice(0, start)).length,
      end: Array.from(text.slice(0, end)).length,
      note,
    });
  for (const m of text.matchAll(/\bhassle-free\b|revolutionary|instant approval/gi))
    flag('Banned', m.index, m.index + m[0].length, 'Remove or replace this phrase');
  for (const m of text.matchAll(/demo bank/gi))
    if (m[0] !== 'Demo Bank') flag('Casing', m.index, m.index + m[0].length, 'Use Demo Bank');
  for (const sentence of text.matchAll(/.+?(?:[.!?।](?=\s|$)|\n|$)/gs)) {
    if (
      Array.from(sentence[0].matchAll(/\[(\d+)\]/g)).some(
        (m) => +m[1] > 0 && +m[1] <= brief.sources.split('\n').filter((t) => t.trim()).length,
      )
    )
      continue;
    for (const m of sentence[0].matchAll(/\d+(?:\.\d+)?%?|\b(?:fastest|best|guaranteed|risk[- ]free)\b/gi))
      flag('Claim', sentence.index + m.index, sentence.index + m.index + m[0].length, 'Add a source marker');
  }
  const limit = guide.limits[brief.format];
  if (Array.from(text).length > limit)
    flag('Length', Array.from(text).slice(0, limit).join('').length, text.length, 'Shorten the draft');
  const words = text.toLowerCase().match(/[a-z]+/g) || [];
  const score =
    /[\u0980-\u09ff]/.test(text) || !words.length
      ? null
      : Math.round(
          (206.835 -
            (1.015 * words.length) / Math.max(1, text.match(/[.!?]+/g)?.length || 0) -
            (84.6 * words.reduce((n, w) => n + (w.replace(/e$/, '').match(/[aeiouy]+/g)?.length || 1), 0)) /
              words.length) *
            10,
        ) / 10;
  if (score !== null && score < guide.reading) flag('Reading', 0, text.length, 'Use shorter sentences');
  return { text, brief, rules: guide, findings: findings.sort((a, b) => a.start - b.start), score, limit };
}
function sample(id: string): Draft {
  const v = checked('demo bank offers the fastest hassle-free loans. Get guaranteed approval in 2 days.', {
    format: 'post',
    audience: 'Small business owners',
    points: 'Invite owners to review the list of documents.',
    sources: 'Sample product sheet, section 1',
  });
  return {
    id,
    owner: maker,
    status: 'draft',
    revision: 1,
    sample: true,
    versions: [v],
    guide: 'sample',
    events: [{ actor: maker, at: now(), event: 'draft_saved' }],
  };
}
let drafts = [sample('post')];
export function resetWriting() {
  drafts = [sample('post')];
}
export function writingDemo(path: string, body: unknown, actor: string) {
  const [route, query] = path.split('?');
  const [, id, action] = route.split('/');
  const input = body as { brief: Brief; text: string; id?: string; note?: string };
  if (!id && !input)
    return { drafts: drafts.filter((d) => actor === maker || d.status !== 'draft'), guides: [guide] };
  const key = id || input?.id;
  const existing = drafts.find((d) => d.id === key);
  const d = existing || sample('post' + drafts.length);
  if (!existing) drafts.unshift(d);
  const record = (event: string) => {
    d.events.push({ actor, event, at: now(), note: input?.note });
    d.revision++;
  };
  if (!id) {
    if (!existing) {
      d.versions = [];
      d.events = [];
      d.sample = false;
    }
    d.versions.push(checked(input.text, input.brief));
    record('draft_saved');
  }
  if (action === 'submit') {
    d.status = 'in_review';
    record('submitted');
  }
  if (action === 'return' || action === 'approve') {
    if (actor === maker) throw Error('A different editor is needed.');
    if ((action === 'return' || d.versions.at(-1)!.findings.length) && !input.note)
      throw Error('Explain outstanding flags or requested changes.');
    d.status = action === 'return' ? 'draft' : 'approved';
    if (action === 'approve') d.hash = 'Sample approval · v' + d.versions.length;
    record(action === 'return' ? 'returned' : 'approved');
  }
  if (action === 'export') {
    if (!d.hash) throw Error('Approve this copy first');
    d.status = 'exported';
    record('exported');
    const v = d.versions.at(-1)!;
    const value = v.text + (v.brief.sources ? '\n\nSources\n' + v.brief.sources : '');
    return query === 'format=html'
      ? '<meta charset="utf-8"><pre>' +
          value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;') +
          '</pre>'
      : value;
  }
  return d;
}
