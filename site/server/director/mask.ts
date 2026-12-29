/** What looks like a key or a password is not written down. A net with holes. Pure. */
const CODES = [
  /\b(?:sk|pk|rk)-[\w-]{16,}/g, /\bgh[pousr]_\w{20,}/g, /\bgithub_pat_\w{20,}/g, /\bxox[abprs]-[\w-]{10,}/g, /\bAKIA[0-9A-Z]{16}\b/g, /\bAIza[\w-]{30,}/g,
  /\beyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]+/g, /(?<=\bBearer )[\w.~+/-]{16,}=*/gi, /(?<=\b(?:password|passwd|secret|token|api[_-]?key)["']?\s*[=:]\s*["']?)[^\s"']{8,}/gi,
];
export const masked = (text: string): string => CODES.reduce((t, code) => t.replace(code, '(a code)'), text);
