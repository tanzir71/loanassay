import { api } from './ui';
export const modelOff = 'Connect a model your bank runs to generate drafts';
export async function generate<T>(module: string, payload: unknown) {
  const { job } = await api<{ job: number }>(module + '/generate', payload);
  for (let i = 0; i < 360; i++) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const row = await api<{ state: string; result: T; error?: string }>(module + '/jobs/' + job);
    if (row.error) throw Error(row.error);
    if (row.state === 'Done') return row.result;
  }
  throw Error('Draft is still pending. You can continue manually.');
}
