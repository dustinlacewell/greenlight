/** One way to the server, that says in plain words when it was not reached. */
export async function reach(path: string, body: unknown, most?: number): Promise<Response> {
  try {
    return await fetch(`/api/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      ...(most ? { signal: AbortSignal.timeout(most) } : {}) });
  } catch {
    throw new TypeError('It did not arrive. It is still here: send it once more.');
  }
}
