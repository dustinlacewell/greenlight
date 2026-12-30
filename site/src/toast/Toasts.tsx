/**
 * The toasts, on the browser's top layer: over every page, menu and window, and beside the layout, so that nothing moves
 * when one comes or goes. What lies outside an open window can't be pressed, so the box goes into the window that is open.
 */
import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Act } from '../console/Act.tsx';
import { Icon } from '../deck/icons.tsx';
import { toasts, type Toast } from './toasts.ts';
import './toast.css';

function makeBox(): HTMLElement {
  const box = document.createElement('div');
  Object.assign(box, { className: 'toasts', popover: 'manual' });
  return box;
}

/** the window that lies on top, else the page */
const homeNow = (): Element => [...document.querySelectorAll('dialog:modal')].at(-1) ?? document.body;

function place(box: HTMLElement, anew = false): void {
  const home = homeNow();
  if (box.parentElement !== home) home.append(box);
  else if (!anew && box.matches(':popover-open')) return;
  // Shown anew it lies over what was opened since.
  if (box.matches(':popover-open')) box.hidePopover();
  box.showPopover();
}

function useTopLayer(box: HTMLElement, any: boolean): void {
  useLayoutEffect(() => {
    if (!any) return;
    place(box, true);
    const watch = new MutationObserver(() => place(box));
    watch.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['open'] });
    const screen = () => place(box, true);
    document.addEventListener('fullscreenchange', screen);
    return () => { watch.disconnect(); document.removeEventListener('fullscreenchange', screen); };
  }, [box, any]);
  useEffect(() => () => box.remove(), [box]);
}

function useHeldWhenHidden(): void {
  useEffect(() => {
    const turned = () => toasts.hold(document.hidden);
    turned();
    document.addEventListener('visibilitychange', turned);
    return () => document.removeEventListener('visibilitychange', turned);
  }, []);
}

const One = ({ toast: { key, kind, words, act, going, stands } }: { toast: Toast }) => (
  <div className={`toast-one is-${kind}${going ? ' is-going' : ''}`} role={kind === 'wrong' ? 'alert' : 'status'}>
    {kind === 'waits' ? <i className="spinner" aria-hidden /> : <Icon name={kind === 'wrong' ? 'alert' : 'check'} size={16} />}
    <p>{words}</p>
    {act && <Act filled onClick={() => { if (!stands) toasts.drop(key); act.do(); }}>{act.name}</Act>}
    <Act sign="no" signSize={15} aria-label="Dismiss" onClick={() => toasts.drop(key)} />
  </div>
);

export function Toasts() {
  const list = useSyncExternalStore(toasts.listen, toasts.list, toasts.list);
  const [box] = useState(makeBox);
  useTopLayer(box, list.length > 0);
  useHeldWhenHidden();
  return createPortal(
    <div className="toast-pile" onPointerEnter={() => toasts.hold(true)} onPointerLeave={() => toasts.hold(document.hidden)}>
      {list.map((t) => <One key={t.key} toast={t} />)}
    </div>, box);
}
