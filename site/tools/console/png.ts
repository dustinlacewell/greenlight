/** Dots of grey and share as a picture file. */
import { crc32, deflateSync } from 'node:zlib';

function part(name: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(name, 'latin1'), data]);
  const [head, foot] = [Buffer.alloc(4), Buffer.alloc(4)];
  head.writeUInt32BE(data.length);
  foot.writeUInt32BE(crc32(body));
  return Buffer.concat([head, body, foot]);
}
/** `dots`: red, green, blue, share, one byte each. */
export function png(wide: number, high: number, dots: Uint8Array): Buffer {
  const head = Buffer.alloc(13);
  head.writeUInt32BE(wide, 0); head.writeUInt32BE(high, 4); head[8] = 8; head[9] = 6;
  const rows = Buffer.alloc(high * (wide * 4 + 1));
  for (let y = 0; y < high; y++) Buffer.from(dots.buffer, dots.byteOffset + y * wide * 4, wide * 4).copy(rows, y * (wide * 4 + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('IDAT', deflateSync(rows, { level: 9 })), part('IEND', Buffer.alloc(0))]);
}
