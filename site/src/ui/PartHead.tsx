/** The head of a part: its name, how much there is, and at the right what chooses among it. The same in every part. */
import type { ReactNode } from 'react';
import '../styles/column.css';

interface Props { name: string; count?: ReactNode; children?: ReactNode }

export const PartHead = ({ name, count, children }: Props) => (
  <header className="part-head" data-title={name}><h1>{name}</h1>{count !== undefined && <small>{count}</small>}{children && <div className="part-acts">{children}</div>}</header>
);
