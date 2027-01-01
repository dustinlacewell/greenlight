/** Every sign of the site, by what it means here. All are of one family (Lucide), drawn with one stroke. */
import {
  Activity, Aperture, ArrowDown, Bell, Box, CalendarDays, Camera, Check, ChevronDown, ChevronLast, ChevronLeft, ChevronRight, CircleQuestionMark,
  Clapperboard, Clock, Copy, Ellipsis, Expand, Eye, FileText, Film, Flame, FlaskConical, Focus, Folder, GalleryHorizontal, GalleryVerticalEnd,
  Globe, Handshake, Heart, House, Image, Landmark, List, ListTree, LogIn, Maximize, MessageSquare, Package, Pause, Pencil, Play, Plus, Reply,
  Scale, Search, Send, Settings, Shapes, Square, Sun, Terminal, ThumbsUp, Trash2, TriangleAlert, User, Users, Volume2, VolumeX, Waves, Wind, Wrench, X,
  type LucideIcon,
} from 'lucide-react';

const ICON = {
  heart: Heart, up: ThumbsUp, mix: Waves, no: X, play: Play, pause: Pause, deck: GalleryVerticalEnd, film: Film, home: House, today: Clock,
  check: Check, zoom: Expand, full: Maximize, eye: Eye, words: MessageSquare, crew: Users, queue: List, strip: GalleryHorizontal,
  tree: ListTree, send: Send, reply: Reply, next: ChevronLast, down: ArrowDown, onward: ChevronRight, days: CalendarDays, cook: Flame,
  folder: Folder, pen: Pencil, shotOn: Clapperboard, picture: Image, bell: Bell, sound: Volume2, soundOff: VolumeX, command: Terminal, tool: Wrench,
  page: FileText, seek: Search, web: Globe, camera: Camera, arch: Landmark, aim: Focus, scales: Scale, sun: Sun, cube: Box, flow: Wind,
  ball: Aperture, flask: FlaskConical, gear: Settings, help: CircleQuestionMark, person: User, more: Ellipsis, clock: Clock, made: Package,
  stop: Square, work: Activity, pick: ChevronDown, back: ChevronLeft, plus: Plus, copy: Copy, enter: LogIn, trash: Trash2, alert: TriangleAlert,
  shapes: Shapes, peers: Handshake,
} satisfies Record<string, LucideIcon>;
export type IconName = keyof typeof ICON;

/** these are seen as a body, not as a line */
const FILLED: IconName[] = ['play', 'stop'];
/** how thick the line is, in px: the same at every small size, and a large sign is no wire */
const stroke = (size: number) => Math.max(1.6, size / 13);

export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  const Sign = ICON[name];
  return <Sign size={size} strokeWidth={stroke(size) * 24 / size} fill={FILLED.includes(name) ? 'currentColor' : 'none'} aria-hidden="true" />;
}
