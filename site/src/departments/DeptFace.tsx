/** The small square picture of a department, `face.png` in its folder. */
import type { Pic } from '../../server/departments/shapes.ts';
import { thumbUrl } from '../api.ts';

/** `width`: twice as wide as it is shown, for sharp screens */
export const DeptFace = ({ face, className = '', width = 96 }: { face: Pic; className?: string; width?: number }) => (
  <img className={`dept-face ${className}`} src={thumbUrl(face.path, face.mtime, width)} alt="" draggable={false} />
);
