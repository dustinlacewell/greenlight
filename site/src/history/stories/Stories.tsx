/** A day as the stories of its shots: the ones they spoke of most are told large, the others stand as cards below. */
import type { HistoryStories, Story } from '../../../shared/history.ts';
import { Icon } from '../../deck/icons.tsx';
import { useRow } from '../../things/along.ts';
import { Link } from '../../ui/Link.tsx';
import { Mark } from '../../ui/Mark.tsx';
import { Thumb } from '../../ui/Thumb.tsx';
import { historyAt, type At } from '../address.ts';
import { answerOf, seen, split, standsAt } from './steps.ts';
import { StoryPart } from './StoryPart.tsx';
import '../../styles/stories.css';

function Card({ story, at }: { story: Story; at: At }) {
  const stands = standsAt(seen(story))!;
  const answer = answerOf(stands);
  return (
    <li>
      <Link to={historyAt({ day: at.day, story: story.id })} className="sy-card">
        <Thumb path={stands.file!.path} v={stands.file!.mtime} width={480} />
        <b>{story.name}</b>
        {answer?.grade && <Mark grade={answer.grade} />}
        <span>{answer?.words ? `“${answer.words}”` : stands.words}</span>
      </Link>
    </li>
  );
}

export function Stories({ day, at }: { day: HistoryStories; at: At }) {
  const alone = at.story ? day.stories.find((s) => s.id === at.story || s.places.includes(at.story!)) : undefined;
  // What is opened steps on through the story it lies in, and from there through the day.
  useRow((alone ? [alone] : day.stories).flatMap((s) => seen(s).map((b) => b.file!.path)));
  if (alone) {
    return (
      <div className="hy-room sy-room">
        <Link to={historyAt({ day: at.day })} className="sy-back"><Icon name="onward" size={14} />The whole day</Link>
        <StoryPart key={alone.id} story={alone} at={at} whole />
      </div>
    );
  }
  const { large, small } = split(day.stories);
  return (
    <div className="hy-room sy-room">
      {!day.stories.length && <p className="hy-none">No picture is left of this day.</p>}
      {large.map((s) => <StoryPart key={s.id} story={s} at={at} />)}
      {small.length > 0 && <section className="sy-more"><h2>Also that day</h2><ul className="sy-cards">{small.map((s) => <Card key={s.id} story={s} at={at} />)}</ul></section>}
      {day.besides.length > 0 && (
        <section className="sy-more">
          <h2>Worked on, without a picture yet</h2>
          <ul className="sy-lines">{day.besides.map((b) => <li key={b.row}><Link to={historyAt({ ...at, row: b.row })}><b>{b.name}</b><span>{b.words === b.name ? '' : b.words}</span></Link></li>)}</ul>
        </section>
      )}
    </div>
  );
}
