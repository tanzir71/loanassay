export async function api<T>(path: string, body?: unknown): Promise<T> {
  const form = body instanceof FormData;
  const r = await fetch('/api/' + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      'X-LoanAssay': '1',
      ...(!form && body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: form ? body : JSON.stringify(body),
  });
  if (!r.ok) {
    if (r.status === 401 && path !== 'login') window.dispatchEvent(new Event('signedout'));
    const error = await r.json().catch(() => ({}));
    throw new Error(error.detail || 'The server could not complete the request.');
  }
  if (r.headers.get('content-type')?.startsWith('text/')) return (await r.text()) as T;
  return r.json();
}
