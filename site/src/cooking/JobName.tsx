/** What a piece of work is: the effort it is for, large and a link, and under it the crew's own name for the work. */
import { Link } from '../ui/Link.tsx';
import { effortAt } from '../now/address.ts';

export const JobName = ({ effort, name, job }: { effort?: string; name?: string; job: string }) => (
  <span className="job-name">{effort && name ? <><Link to={effortAt(effort)}>{name}</Link><small>{job}</small></> : <b>{job}</b>}</span>
);
