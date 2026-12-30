/** What looks like a key or a password is not written down. A net with holes. Pure. */
const CODES = [
  /\b(?:sk|pk|rk)-[\w-]{16,}/g, /\bgh[pousr]_\w{20,}/g, /\bgithub_pat_\w{20,}/g, /\bxox[abprs]-[\w-]{10,}/g, /\bAKIA[0-9A-Z]{16}\b/g, /\bAIza[\w-]{30,}/g,
  /\beyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]+/g, /(?<=\bBearer )[\w.~+/-]{16,}=*/gi, /(?<=(?:password|passwd|secret|token|(?:api|access|private|secret)[_-]?key)\\?["']?\s{0,8}[=:]\s{0,8}\\?["']?)[^\s"']{8,}/gi,
  /(?<=--?(?:password|passwd|secret|token|api-?key) ["']?)[^\s"'-][^\s"']{7,}/gi, /(?<=:\/\/[^\s/:@]{1,80}:)[^\s/@]{3,}(?=@)/g, /(?<=\bBasic )[\w+/]{12,}=*/g,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g,
];
export const masked = (text: string): string => CODES.reduce((t, code) => t.replace(code, '(a code)'), text);
