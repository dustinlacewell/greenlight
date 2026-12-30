/** For a client that is no Node program: says where the line lies, and starts its broker.   node open.ts NAME [PLACE]   (without PLACE: the line of the production we stand in) */
import { findProduction } from '../core/production.ts';
import { leaveBehind } from './apart.ts';
import { type Place, placeOf } from './place.ts';

const [name, given] = process.argv.slice(2);
const place: Place = given ? JSON.parse(given) : placeOf(findProduction(), name);
leaveBehind('broker.ts', [JSON.stringify(place)], place.folder);
process.stdout.write(JSON.stringify(place));
