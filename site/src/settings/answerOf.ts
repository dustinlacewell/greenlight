/** An answer of the site, or its no as a plain sentence. */
const NO_LINE = 'Site offline';

export async function answerOf<T>(asked: Promise<Response>): Promise<T> {
  const answer = await asked.catch(() => { throw new Error(NO_LINE); });
  const data = await answer.json().catch(() => ({}));
  if (!answer.ok) throw new Error((data as { error?: string }).error ?? `The site said ${answer.status}.`);
  return data as T;
}
