/** A picture (red, green, blue, share) `of` times smaller: each dot the mean of the dots it covers, a clear one without a say in the colour. */
export function mean(from: ArrayLike<number>, wide: number, of: number): Uint8ClampedArray<ArrayBuffer> {
  const [w, h] = [wide / of, from.length / 4 / wide / of];
  const to = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const sum = [0, 0, 0, 0];
    for (let j = 0; j < of; j++) for (let i = 0; i < of; i++) {
      const at = ((y * of + j) * wide + x * of + i) * 4, share = from[at + 3];
      for (let c = 0; c < 3; c++) sum[c] += from[at + c] * share;
      sum[3] += share;
    }
    const at = (y * w + x) * 4;
    for (let c = 0; c < 3; c++) to[at + c] = sum[3] ? sum[c] / sum[3] : 0;
    to[at + 3] = sum[3] / of / of;
  }
  return to;
}
