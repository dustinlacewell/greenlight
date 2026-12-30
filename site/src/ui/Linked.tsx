/** A text whose web addresses can be clicked. Each opens in a tab of its own, so the page stays where it is. */
import { Fragment } from 'react';
import { piecesOf } from './links.ts';

export const Linked = ({ text }: { text: string }) => piecesOf(text).map((p, i) =>
  p.to ? <a key={i} className="out" href={p.to} target="_blank" rel="noopener noreferrer">{p.text}</a> : <Fragment key={i}>{p.text}</Fragment>);
