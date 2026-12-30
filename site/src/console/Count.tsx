/** How many of something: its sign, and the number beside it. The dot says that they work right now. */
import { Icon, type IconName } from '../deck/icons.tsx';

interface Props { sign: IconName; count: number; size?: number; works?: boolean }
export const Count = ({ sign, count, size = 17, works }: Props) => <><Icon name={sign} size={size} /><i className={`count${works ? ' works' : ''}`}>{count}</i></>;
