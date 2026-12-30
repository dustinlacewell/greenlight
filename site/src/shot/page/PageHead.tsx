/** At the top of the talk: the way back, the name with its three dots, its line, and the form that was asked for there. */
import { Fragment, type ReactNode } from 'react';
import type { Step } from '../../element/address.ts';
import { LongLine } from '../../room/LongLine.tsx';
import { Link } from '../../ui/Link.tsx';

interface Props { way: Step[]; name: string; line: string; dots: ReactNode; changes?: ReactNode }

/** On one line; the middle ones give way first. */
const Way = ({ steps }: { steps: Step[] }) => (
  <nav className="sp-way" aria-label="The way back">
    {steps.map((step, i) => <Fragment key={step.to}>{i > 0 && <i aria-hidden="true">/</i>}<Link to={step.to} title={step.name}>{step.name}</Link></Fragment>)}
  </nav>
);

export function PageHead({ way, name, line, dots, changes }: Props) {
  return (
    <header>
      <Way steps={way} />
      <div className="sp-name"><h1>{name}</h1>{dots}</div>
      {line && <LongLine key={line} line={line} />}
      {changes}
    </header>
  );
}
