/** The small form of a film the crew made. Opened: OpenedClip.tsx. */
import { SmallFile, type FileProps } from './SmallFile.tsx';

export const Clip = (props: FileProps) => <SmallFile {...props} icon="play" />;
