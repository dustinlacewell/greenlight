/** The sign of who is at work: beside it their number, and a dot while anyone works. */
import { Icon } from '../../deck/icons.tsx';

export const WorkSign = ({ count, works }: { count: number; works: boolean }) => <><Icon name="crew" size={17} /><i className={`dt-work-count${works ? ' works' : ''}`}>{count}</i></>;
