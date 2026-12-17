import type { Review } from '../app/Documents';
import { maker, checker, now } from './portfolio';

function example(invoice = true): Review {
  const kind = invoice ? 'Invoice' : 'Contract';
  return {
    id: invoice ? 'invoices' : 'contract',
    kind,
    owner: maker,
    at: now(),
    files: invoice ? 3 : 1,
    status: 'review',
    sample: true,
    revision: 2,
    review: invoice ? 4 : 0,
    events: [{ actor: maker, at: now(), event: 'read' }],
    documents: Array.from({ length: invoice ? 3 : 1 }, (_, i) => {
      const lines = invoice
        ? [
            'SAMPLE INVOICE',
            'Invoice no: INV-00' + (i + 1),
            'Supplier: Sample Paper Works',
            'Date: 2025-02-15',
            'BIN: 12345678' + (i + 1),
            'Item 1    8200',
            'Item 2    4200',
            'Total: ' + (i ? '12400' : '12900'),
          ]
        : [
            'SAMPLE CONTRACT',
            'Parties: Demo Bank and Sample Paper Works',
            'Start date: 2025-01-01',
            'Renewal: Annual',
            'Notice period: 30 days',
            'Termination: Written notice',
          ];
      return {
        id: String(i),
        file: 'Sample ' + kind + ' ' + (i + 1) + '.pdf',
        pages: 1,
        lines,
        fields: lines.flatMap((l, n) => {
          if (!l.includes(': ')) return [];
          const [label, value] = l.split(': ');
          return [
            {
              key: label,
              label,
              value,
              original: value,
              page: 1,
              confidence: 1,
              box: [0.09, 0.082 + n * 0.049, 0.9, 0.113 + n * 0.049],
              items: label === 'Total' ? ['8200', '4200'] : [],
              problems:
                label === 'BIN'
                  ? ['Check against register']
                  : label === 'Total' && !i
                    ? ['Items add up to 12400']
                    : [],
            },
          ];
        }),
      };
    }),
  };
}
let batches = [example(), example(false)];
export const resetDocuments = () => {
  batches = [example(), example(false)];
};
export function documentDemo(id: string, operation: string, body: unknown, actor: string) {
  const data = body as {
    document: string;
    key: string;
    value: string;
    reason: string;
    ids: string[];
    format: string;
  };
  if (!id) return { batches, kinds: [] };
  if (id === 'sample') {
    resetDocuments();
    return batches;
  }
  if (id === 'export') {
    const selected = batches.filter((b) => data.ids.includes(b.id));
    if (selected.some((b) => b.status === 'review')) throw Error('Sign off each batch.');
    for (const b of selected) {
      b.status = 'exported';
      b.events.push({ actor, at: now(), event: 'exported' });
    }
    if (data.format === 'json') return selected;
    return [
      ['file', 'field', 'value'],
      ...selected.flatMap((b) => b.documents.flatMap((d) => d.fields.map((f) => [d.file, f.label, f.value]))),
    ]
      .map((r) => r.map((c) => '"' + c.replace(/^[\s]*[=+@-]/, "'$&").replaceAll('"', '""') + '"').join(','))
      .join('\r\n');
  }
  const b = batches.find((b) => b.id === id)!;
  if (!b) throw Error('Sample batch unavailable.');
  if (!operation) return b;
  if (b.status !== 'review') throw Error('Signed batch');
  if (operation === 'field') {
    const field = b.documents.find((d) => d.id === data.document)!.fields.find((v) => v.key === data.key)!;
    if (
      !data.value.trim() ||
      (data.key === 'Total' && Number(data.value.replaceAll(',', '')) !== 12400) ||
      (data.key === 'BIN' && data.value !== field.original)
    )
      throw Error('Check this value against the sample.');
    Object.assign(field, { value: data.value, problems: [], by: actor, reason: data.reason });
    b.review = b.documents.flatMap((d) => d.fields).filter((v) => v.problems.length).length;
    b.events.push({ actor, at: now(), event: 'field_changed', note: data.key + ' · ' + data.reason });
  } else if (operation === 'signoff') {
    if (b.review || actor !== checker || b.events.some((e) => e.actor === actor))
      throw Error('An independent checker is required.');
    b.status = 'signed_off';
    b.signedBy = actor;
    b.events.push({ actor, at: now(), event: 'signed_off' });
  }
  return b;
}
