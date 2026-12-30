/**
 * The bell in the top bar. Its regions at the desk, one below the other in a panel that hangs from the bell: a head with
 * its name and "Mark all as read"; the rows, newest first, which scroll; a foot that leads to the page of all.
 * On a phone a press goes to that page.
 */
import { useEffect, useRef, useState } from 'react';
import { Badge } from '../console/Badge.tsx';
import { Key, KeyLink } from '../console/Key.tsx';
import { Icon } from '../deck/icons.tsx';
import { Link } from '../ui/Link.tsx';
import { usePhone } from '../ui/useNarrow.ts';
import { NOTICES } from './lead.ts';
import { NoticeList, ReadAll } from './NoticeList.tsx';
import { useDirectorRead, useNotices } from './useNotices.ts';
import '../styles/bell.css';

/** The panel has the newest; the page has all. */
const NEWEST = 20;

function Sign({ count }: { count: number }) {
  return <><Icon name="bell" size={20} />{count > 0 && <em className="bell-count">{count > 99 ? '99+' : count}</em>}</>;
}
const called = (count: number) => (count ? `Notifications, ${count} not read` : 'Notifications');

/** `keys`: it is a key of the console. */
export function Bell({ keys }: { keys?: boolean }) {
  const { rows, count, read } = useNotices();
  useDirectorRead();
  const phone = usePhone();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); setOpen(false); box.current?.querySelector('button')?.focus(); } };
    document.addEventListener('pointerdown', away);
    window.addEventListener('keydown', key, true);
    return () => { document.removeEventListener('pointerdown', away); window.removeEventListener('keydown', key, true); };
  }, [open]);
  const number = count > 0 && <Badge count={count} />;
  if (phone && keys) return <KeyLink to={NOTICES} sign="bell" signSize={18} aria-label={called(count)}>{number}</KeyLink>;
  if (phone) return <Link to={NOTICES} className="bell" aria-label={called(count)}><Sign count={count} /></Link>;
  const close = () => setOpen(false);
  return (
    <div className="bell-box" ref={box}>
      {keys
        ? <Key sign="bell" signSize={17} on={open} dark aria-pressed={undefined} aria-expanded={open} aria-haspopup="dialog" title="Notifications" aria-label={called(count)} onClick={() => setOpen(!open)}>{number}</Key>
        : <button type="button" className="bell" aria-expanded={open} aria-haspopup="dialog" title="Notifications" aria-label={called(count)} onClick={() => setOpen(!open)}><Sign count={count} /></button>}
      {open && (
        <section className="bell-panel" role="dialog" aria-label="Notifications">
          <header><h2>Notifications</h2><ReadAll rows={rows} read={read} /></header>
          <div className="bell-rows"><NoticeList rows={rows.slice(0, NEWEST)} onGo={close} /></div>
          <footer onClick={close}><Link to={NOTICES}>See all</Link></footer>
        </section>
      )}
    </div>
  );
}
