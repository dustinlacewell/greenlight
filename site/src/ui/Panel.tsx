/**
 * One area of the desk: a head with its name, and what it holds. Every area is drawn by this; no page draws a head of
 * its own. `help` is the one sentence that "?" lays over it, so that no area can be without one. A `part` is an area
 * that stands inside another, one below the next.
 */
import type { ReactNode } from 'react';
import { Icon, type IconName } from '../deck/icons.tsx';

interface Props {
  name: ReactNode;
  icon: IconName;
  help: string;
  /** a number or a short state beside the name */
  count?: ReactNode;
  /** what acts on this panel and on nothing else */
  actions?: ReactNode;
  /** the panel the page is about */
  main?: boolean;
  part?: boolean;
  className?: string;
  children: ReactNode;
}

export function Panel({ name, icon, help, count, actions, main, part, className, children }: Props) {
  const Head = part ? 'h3' : 'h2';
  return (
    <section className={`panel${main ? ' main' : ''}${part ? ' part' : ''}${className ? ` ${className}` : ''}`} data-help={help}>
      <header className="panel-head">
        <Icon name={icon} size={main ? 18 : 16} />
        <Head className="panel-name">{name}</Head>
        {count !== undefined && count !== '' && <span className="panel-count">{count}</span>}
        {actions && <div className="panel-acts">{actions}</div>}
      </header>
      <div className="panel-body">{children}</div>
    </section>
  );
}
