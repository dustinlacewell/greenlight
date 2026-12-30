/** Where the shots lie beneath the film (on a desk they have a panel of their own: editor-desk.css), the page goes up: first the picture gives way, then the shots run beneath the stage. All of it moves in one step, so that no edge runs ahead of another. */
export function climb(root: HTMLElement): () => void {
  const part = (name: string) => root.querySelector<HTMLElement>(name)!;
  const [way, room, lib, head, shelf] = ['.ed-way', '.ed-room', '.ed-lib', '.ed-lib header', '.ed-shelf'].map(part);
  const FOOT = 14;
  let gives = 0;
  /** what a measure of the style comes to, in dots */
  const dots = (name: string) => {
    const probe = document.createElement('div');
    probe.style.cssText = `position:absolute;height:var(${name})`;
    room.append(probe);
    const high = probe.offsetHeight;
    probe.remove();
    return high;
  };
  const move = () => {
    const past = Math.max(0, root.scrollTop - gives, shelf.scrollTop);
    room.style.setProperty('--lift', `${root.scrollTop}px`);
    shelf.style.transform = `translateY(${-past}px)`;
    lib.classList.toggle('under', past > 4);
  };
  const measure = () => {
    const tall = dots('--full');
    gives = tall - dots('--least');
    way.style.height = `${tall + head.offsetHeight + FOOT + shelf.offsetHeight}px`;
    move();
  };
  /** A shot that has the focus comes into sight. */
  const show = (e: FocusEvent) => {
    const r = (e.target as HTMLElement).getBoundingClientRect();
    const [top, foot] = [head.getBoundingClientRect().bottom, room.getBoundingClientRect().bottom];
    if (r.bottom > foot) root.scrollBy(0, r.bottom - foot + 20);
    else if (r.top < top) root.scrollBy(0, r.top - top - 30);
  };
  /** Another search starts at its top. */
  const search = () => { shelf.scrollTo(0, 0); if (root.scrollTop > gives) root.scrollTo(0, gives); };
  const sizes = new ResizeObserver(measure);
  sizes.observe(shelf);
  sizes.observe(root);
  root.addEventListener('scroll', move, { passive: true });
  shelf.addEventListener('scroll', move, { passive: true });
  shelf.addEventListener('focusin', show);
  head.addEventListener('input', search);
  measure();
  return () => {
    sizes.disconnect();
    root.removeEventListener('scroll', move);
    shelf.removeEventListener('scroll', move);
    shelf.removeEventListener('focusin', show);
    head.removeEventListener('input', search);
  };
}
