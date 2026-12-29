import type { Route } from '../route.ts';
import type { Here } from '../things/here.tsx';

/** What a part of the Library is given. */
export type PartProps = Here & { route: Route };
