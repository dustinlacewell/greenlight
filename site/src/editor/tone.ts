/** What a clip's small frames say of it: its colour on the line. Pure. */

/** The richest colour of a picture, bright: the light of the clip and not its dark. Nothing for a black one. */
export function toneOf(dots: ArrayLike<number>): string | undefined {
  const sum = [0, 0, 0];
  let all = 1;
  for (let i = 0; i < dots.length; i += 4) {
    const weight = Math.max(dots[i], dots[i + 1], dots[i + 2]) ** 2;
    for (let c = 0; c < 3; c++) sum[c] += dots[i + c] * weight;
    all += weight;
  }
  const most = Math.max(...sum) / all;
  return most < 1 ? undefined : `rgb(${sum.map((v) => Math.round((v / all / most) * 200)).join(' ')})`;
}
