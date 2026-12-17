import { retailDemo, resetRetail } from './retail';
import { trainingDemo, resetTraining } from './learning';
import { writingDemo, resetWriting } from './writing';
import { documentDemo, resetDocuments } from './documents';
// Only included in the Pages build. There is deliberately no server fallback.
import { type Document, type Queue, type Upload, open } from '../app/model';
import { type Action, type Detail, decisionWords } from '../app/caseData';
import {
  type Application,
  asLoan,
  assess,
  blankCase,
  checker,
  documentFor,
  maker,
  now,
  portfolio,
  products,
  required,
  sampleInputs,
  types,
} from './portfolio';

export const limit = 20000000;
export type Role = 'Maker' | 'Checker';
type Job = { id: number; at: number; ref: string; kind: string; state: string; detail: string };
type Change = Partial<Action> &
  Pick<Detail, 'revision' | 'parties' | 'flows' | 'financial'> & {
    source: string;
    files: Record<string, string>;
  };
const product = Object.keys(products)[0];
const empty = (): Upload => ({ documents: [], sheets: {}, matches: [] });
function initial() {
  return {
    cases: portfolio(),
    role: 'Maker' as Role,
    buffer: empty(),
    lastPull: 0,
    layouts: {} as Queue['layouts'],
    maps: new Map<string, Record<string, string>>(),
    jobs: [] as Job[],
    downloads: [] as { at: number; actor: string; ref: string; event: string }[],
    next: 382,
  };
}
export let store = initial();
export const reset = () => {
  resetDocuments();
  resetTraining();
  resetRetail();
  resetWriting();
  store = initial();
};
export const clear = () => {
  store.buffer = empty();
};

export function queue(search: string): Queue {
  const term = search.trim().toLowerCase();
  const items = store.cases
    .filter((c) =>
      [c.name, c.ref, c.external, c.cif, c.branch, c.product].some((v) => v.toLowerCase().includes(term)),
    )
    .map(asLoan);
  return {
    items,
    products,
    types,
    roles: ['Maker', 'Checker'],
    system: 'Sample',
    layouts: store.layouts,
    lastPull: store.lastPull,
    pending: store.jobs.filter((j) => j.state === 'Held').length,
  };
}

const companies = ['Padma Spice Works', 'Jamuna Paper Products', 'Surma Ceramics'];
export function loadSample(target: string) {
  clear();
  const [page, ref] = target.split('/');
  if (page === 'bulk') {
    store.buffer.sheets.Applications = [
      ['application_id', 'business_name', 'amount', 'product', 'branch_code', 'annual_turnover'],
      ...companies.map((name, i) => [
        'SHEET-' + (store.next + i),
        name,
        String((i + 2) * 1000000),
        product,
        '0112',
        '18000000',
      ]),
    ];
    return;
  }
  const dest = page === 'attach' ? store.cases.find((c) => c.ref === ref) : undefined;
  const name = dest?.name || 'Sundarban Foods';
  const kinds = dest
    ? dest.missing.length
      ? dest.missing
      : ['Bank statement']
    : required(products[product], 2500000, false, 'Proprietorship');
  store.buffer.documents = kinds.map((kind) => {
    const doc = documentFor(kind, crypto.randomUUID(), name);
    if (!dest) doc.fields = { name, amount: 2500000, product, branch: '0112', turnover: 18000000 };
    return doc;
  });
}
function attach(c: Detail, files: Application['files']) {
  for (const sample of store.buffer.documents) {
    const kind = files?.[sample.id];
    if (!kind || c.documents.some((d) => d.id === sample.id)) continue;
    const old = c.documents.find((d) => !d.superseded && d.file === sample.file);
    if (old) old.superseded = true;
    const doc: Document = { ...sample, version: (old?.version || 0) + 1, kind };
    c.documents.push(doc);
  }
}
function validate(a: Application) {
  if (!a.name?.trim() || !a.branch?.trim()) return 'Enter a business name and branch.';
  if (!Object.hasOwn(products, a.product)) return 'Choose a product from the list.';
  if (!Number.isFinite(+a.amount) || +a.amount <= 0 || +a.amount > products[a.product].maximum)
    return 'Check the amount.';
  if (a.turnover && (!Number.isFinite(+a.turnover) || +a.turnover < 0)) return 'Check the annual turnover.';
  if (a.external && store.cases.some((c) => c.external === a.external))
    return 'Application ID already in use.';
}
function create(a: Application, origin: string) {
  const error = validate(a);
  if (error) throw Error(error);
  const c = blankCase(a, 'LN-26-' + String(store.next++).padStart(4, '0'), origin);
  attach(c, a.files);
  if (c.documents.length) sampleInputs(c, 1, 'UC', now());
  if (c.documents.length)
    c.history.push({ operation: 'attach', at: now(), state: '', by: maker, reason: 'Sample documents' });
  store.cases.unshift(assess(c));
  return c.ref;
}
function batch({ rows, commit }: { rows: Application[]; commit: boolean }) {
  const errors: [number, string][] = [];
  const seen = new Set<string>();
  rows.forEach((a, i) => {
    const reason = validate(a) || (a.external && seen.has(a.external) ? 'Duplicate ID in this sheet.' : '');
    if (reason) errors.push([i + 1, reason]);
    if (a.external) seen.add(a.external);
  });
  return {
    errors,
    valid: rows.length - errors.length,
    refs: commit && !errors.length ? rows.map((a) => create(a, 'Spreadsheet')) : [],
  };
}
function job(ref: string, kind: string, state: string, detail: string) {
  store.jobs.unshift({ id: store.jobs.length + 1, at: now(), ref, kind, state, detail });
}
function pull() {
  let created = 0;
  companies.forEach((name, i) => {
    const external = 'LOS-' + (i + 1);
    if (store.cases.some((c) => c.external === external)) return;
    const ref = create({ external, name, branch: '0207', amount: 2000000 + i * 1000000, product }, 'LOS');
    job(ref, 'Import', 'Created', 'Fictional application ' + external);
    created++;
  });
  store.lastPull = now();
  return { received: companies.length, created, errors: [] };
}
function update(c: Detail, operation: string, input: Change) {
  if (input.revision !== c.revision || !open(asLoan(c))) throw Error('This case is closed or has changed.');
  const isDecision = operation === 'decision';
  if (store.role !== (isDecision ? 'Checker' : 'Maker')) throw Error('Switch roles to make this change.');
  const { state = '', reason = '', source } = input;
  const action: Action = { state, reason, operation, by: isDecision ? checker : maker, at: now() };
  switch (operation) {
    case 'financial':
      c.flows = input.flows;
      c.financial = Object.fromEntries(Object.entries(input.financial).map(([k, v]) => [k, Number(v)]));
      delete c.sampleScores;
      break;
    case 'cib':
      c.parties = input.parties;
      delete c.sampleScores;
      break;
    case 'verify':
    case 'label': {
      const d = c.documents.find((d) => d.id === source);
      if (!d) throw Error('Choose a document.');
      if (operation === 'verify') {
        d.verified = state;
        d.note = reason;
      } else d.kind = state;
      break;
    }
    case 'review': {
      const flag = c.flags.find((f) => f.id === source);
      if (!flag) throw Error('Choose a signal.');
      flag.review = action;
      break;
    }
    case 'attach':
      attach(c, input.files);
      break;
    case 'recommend':
      c.recommendation = action;
      c.stage = 'With checker';
      break;
    case 'decision': {
      if (c.stage !== 'With checker' || !c.recommendation || c.recommendation.by === action.by)
        throw Error('A maker must recommend an outcome first.');
      if (['Approve', 'Reject'].includes(state) && c.amount > limit) throw Error('Above the checker limit.');
      if (
        state === 'Approve' &&
        (c.blocked || c.referral || c.risk == null || c.missing.length || c.flags.some((f) => !f.review))
      )
        throw Error('Complete the outstanding checks first.');
      const stages: Record<string, string> = {
        Approve: 'Approved',
        Reject: 'Rejected',
        Escalate: 'Committee',
        Return: 'Under review',
      };
      c.stage = stages[state];
      if (state === 'Return') c.recommendation = null;
      if (!open(asLoan(c))) job(c.ref, 'Decision', 'Held', c.stage + ' · demo only');
      break;
    }
    default:
      throw Error('This action is unavailable in the demo.');
  }
  if (!isDecision && operation !== 'recommend' && c.stage === 'With checker') {
    c.stage = 'Under review';
    c.recommendation = null;
  }
  c.history.push(action);
  c.revision++;
  c.updated = action.at;
  assess(c);
  if (c.stage === 'Awaiting docs' && !c.missing.length) c.stage = 'Under review';
}
function audit(ref: string | null) {
  const rows = store.cases.flatMap((c) => [
    {
      at: c.created,
      actor: c.maker,
      ref: c.ref,
      event: 'Case created · ' + c.origin,
    },
    ...c.history.map((h) => ({
      at: h.at,
      actor: h.by,
      ref: c.ref,
      event: [decisionWords[h.operation], h.state, h.reason].filter(Boolean).join(' · '),
    })),
  ]);
  return rows
    .concat(store.downloads)
    .sort((a, b) => a.at - b.at)
    .map((r, i) => ({ ...r, id: i + 1, hash: 'demo-' + (i + 1) }))
    .filter((r) => !ref || r.ref === ref)
    .reverse();
}
function manual(action: string, refs: string[], commit: boolean) {
  if (action === 'reconcile') {
    if (store.role !== 'Maker') throw Error('Switch to Maker to apply sample changes.');
    const cases = store.cases.filter((c) => open(asLoan(c)) && c.stage !== 'Committee').slice(0, 2);
    if (!cases.length) throw Error('Reset the demo to try this sample.');
    const changes = cases.map((c, i) => ({
      ref: c.ref,
      before: [c.amount, c.financial.turnover || 0],
      after: [c.amount, (c.financial.turnover || 0) + 150000 * (i + 1)],
      reason: c.name + ' · revised annual statement',
    }));
    if (commit)
      cases.forEach((c, i) => {
        const { after, reason } = changes[i];
        c.financial.turnover = after[1];
        c.stage = 'Under review';
        c.recommendation = null;
        delete c.sampleScores;
        c.flags = [];
        c.updated = now();
        c.revision++;
        c.history.push({ operation: 'manual', by: maker, at: c.updated, reason, state: 'Reconciled' });
        assess(c);
      });
    return { changes, errors: [], committed: commit };
  }
  const cases = store.cases.filter((c) => refs.includes(c.ref));
  for (const c of cases)
    store.downloads.push({
      at: now(),
      actor: store.role === 'Maker' ? maker : checker,
      ref: c.ref,
      event: action === 'reports' ? 'Exported shadow review' : 'Manual sync · exported CSV',
    });
  const decision = (c: Detail) =>
    [...c.history].reverse().find((h) => h.operation === 'decision')?.state || '';
  if (action === 'reports')
    return {
      demo: true,
      exported: now(),
      reviews: cases.map((c) => ({
        mode: 'Shadow · fictional data',
        case: { ref: c.ref, name: c.name, amount: c.amount, stage: c.stage },
        policy: c.policy.name,
        rulesVersion: c.rules.version,
        documents: c.documents.map(({ kind, sha, version, verified }) => ({ kind, sha, version, verified })),
        missing: c.missing,
        flags: c.flags,
        history: c.history,
        mappedValues: { decision: decision(c), status: c.stage, authenticity: c.auth, cib: c.cib },
      })),
    };
  return cases.map((c) => ({
    application_id: c.external,
    reference: c.ref,
    revision: c.revision,
    business_name: c.name,
    product: c.product,
    branch_code: c.branch,
    amount: c.amount,
    annual_turnover: c.financial.turnover || 0,
    stage: c.stage,
    decision: decision(c),
    authenticity: c.auth,
    cib: c.worst,
    risk_grade: c.grade,
    updated: c.updated,
    reason: '',
  }));
}
function handle(path: string, body?: unknown) {
  const [route, query] = path.split('?');
  const [root, ref, operation] = route.split('/');
  const params = new URLSearchParams(query);
  switch (root) {
    case 'manual':
      return manual(ref, (body as { refs?: string[] }).refs || [], params.get('commit') === 'true');
    case 'retail':
      return retailDemo(path, body, store.role === 'Maker' ? maker : checker);
    case 'training':
      return trainingDemo(path, body, store.role === 'Maker' ? maker : checker);
    case 'voice':
      return writingDemo(path, body, store.role === 'Maker' ? maker : checker);
    case 'intake':
      return documentDemo(ref, operation, body, store.role === 'Maker' ? maker : checker);
    case 'sync':
      return { items: store.jobs, system: 'Sample', last: store.lastPull, failures: 0, interval: 0 };
    case 'pull':
      return pull();
    case 'audit':
      return audit(params.get('ref'));
    case 'layouts':
      store.layouts[params.get('scope')!] = body as Queue['layouts'][string];
      return;
    case 'mappings':
      if (body) {
        const { name, columns } = body as { name: string; columns: Record<string, string> };
        store.maps.set(name, columns);
      }
      return Object.fromEntries(store.maps);
    case 'batch':
      return batch(body as Parameters<typeof batch>[0]);
    case 'cases':
    case 'report': {
      if (!ref && root === 'cases') return create(body as Application, 'Manual');
      const c = store.cases.find((c) => c.ref === ref);
      if (!c) throw Error('Sample case not found.');
      if (root === 'report') return { demo: true, notice: 'Fictional data. For demonstration only.', ...c };
      if (operation) return update(c, operation, body as Change);
      return c;
    }
    default:
      throw Error('This action is unavailable in the demo.');
  }
}
export async function api<T>(path: string, body?: unknown): Promise<T> {
  return structuredClone(handle(path, body)) as T;
}
