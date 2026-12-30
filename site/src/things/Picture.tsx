/** The small form of a picture. Opened: OpenedPicture.tsx. */
import { SmallFile, type FileProps } from './SmallFile.tsx';

export const Picture = (props: FileProps) => <SmallFile {...props} icon="zoom" />;
