/** A page as text and back, byte for byte, even where it is no UTF-8: such a byte becomes half of a pair, as Python's `surrogateescape` does it. */
const GOOD = /[\xc2-\xdf][\x80-\xbf]|\xe0[\xa0-\xbf][\x80-\xbf]|[\xe1-\xec\xee\xef][\x80-\xbf]{2}|\xed[\x80-\x9f][\x80-\xbf]|\xf0[\x90-\xbf][\x80-\xbf]{2}|[\xf1-\xf3][\x80-\xbf]{3}|\xf4[\x80-\x8f][\x80-\xbf]{2}|[\x80-\xff]/g;

export const asText = (bytes: Buffer): string =>
  bytes.toString('latin1').replace(GOOD, (part) => (part.length > 1 ? Buffer.from(part, 'latin1').toString('utf8') : String.fromCharCode(0xdc00 + part.charCodeAt(0))));
export const asBytes = (text: string): Buffer =>
  Buffer.concat(text.split(/([\udc80-\udcff])/u).map((part) => (/^[\udc80-\udcff]$/u.test(part) ? Buffer.from([part.charCodeAt(0) - 0xdc00]) : Buffer.from(part, 'utf8'))));
