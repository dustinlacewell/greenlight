/** The pen on the picture: taken up it goes on where a drawing was begun; put down, what was drawn goes away with it. */
import { draftAt, draftOn, dropDraft, unfinishedOn } from '../markup/drafts.ts';
import type { Stage } from './stage.ts';

export const drawnOn = (file: string): boolean => !!draftOn(file);

export function takeUp(stage: Stage): void {
  const begun = stage.media && unfinishedOn(stage.media.path)?.second;
  if (begun !== undefined) stage.seek(begun, false);
  stage.draw();
}
/** The second is let go too. */
export function putAway(stage: Stage): void {
  const draft = stage.drawing && stage.media ? draftAt(stage.media.path, stage.held) ?? draftOn(stage.media.path) : undefined;
  if (draft) dropDraft(draft.id);
  stage.letGo();
}
