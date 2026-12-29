/**
 * Whether the week's tokens go faster or slower than an even pace up to the reset. The bar is what is used, the mark on it
 * is where an even pace would stand. Nothing is drawn while that is not known.
 */
import { paceOf } from '../../shared/allowance.ts';
import { production } from '../production.ts';
import { when } from '../ui/format.ts';
import { paceTitle, paceWords } from './words.ts';
import { useAllowance } from './useAllowance.ts';
import '../styles/pace-sign.css';

export function PaceSign() {
  const { allowance, at } = useAllowance();
  const pace = allowance && paceOf(allowance, at);
  if (!pace || production.readonly) return null;
  const { much, which } = paceWords(pace);
  const title = paceTitle(pace, when(allowance.resets));
  return (
    <div className="pace-sign" role="img" aria-label={title} title={title}>
      <small>Tokens</small>
      <b>{much}</b>
      <span>{which}</span>
      <i style={{ '--used': `${Math.min(100, pace.used)}%`, '--even': `${pace.even}%` } as React.CSSProperties} />
    </div>
  );
}
