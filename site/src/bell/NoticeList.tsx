import type { Notice } from '../../shared/notices.ts';
import { NoticeRow } from './NoticeRow.tsx';
import '../styles/bell.css';

/** `on`: the comment that stands open beside the list. */
export function NoticeList({ rows, on, onGo }: { rows: Notice[]; on?: string; onGo?: () => void }) {
  if (!rows.length) return <p className="nothing-yet">Nothing yet. Replies to you and new films show up here.</p>;
  return <ol className="bl-list">{rows.map((n) => <NoticeRow key={n.key} of={n} on={!!on && n.tells.some((t) => t.key === on)} onGo={onGo} />)}</ol>;
}

export function ReadAll({ rows, read }: { rows: Notice[]; read: (rows: Notice['tells']) => void }) {
  const unread = rows.filter((n) => n.unread).flatMap((n) => n.tells);
  return <button type="button" className="bl-all" disabled={!unread.length} onClick={() => read(unread)}>Mark all as read</button>;
}
