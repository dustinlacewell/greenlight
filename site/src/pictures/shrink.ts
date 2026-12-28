/** A picture as it goes to us: the right way up, no larger than needed, and without what the camera wrote into it. */
import { smaller, unreadable } from './rules.ts';

/** a screenshot stays sharp as PNG; one larger than this is a photo */
const PNG_MOST = 3_000_000;

const blobOf = (canvas: HTMLCanvasElement, type: string) => new Promise<Blob>((done, fail) =>
  canvas.toBlob((b) => (b ? done(b) : fail(new Error('The picture could not be made smaller.'))), type, 0.88));

export async function shrink(file: Blob & { name?: string }): Promise<Blob> {
  const picture = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => { throw new Error(unreadable(file)); });
  const { width, height } = smaller(picture.width, picture.height);
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const pen = canvas.getContext('2d')!;
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(picture, 0, 0, width, height);
  picture.close();
  if (file.type !== 'image/jpeg') {
    const png = await blobOf(canvas, 'image/png');
    if (png.size <= PNG_MOST) return png;
  }
  // A JPEG has no clear parts: they would turn black.
  pen.globalCompositeOperation = 'destination-over';
  pen.fillStyle = 'white';
  pen.fillRect(0, 0, width, height);
  return blobOf(canvas, 'image/jpeg');
}
