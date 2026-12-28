/** Done when what the page asked for and the pictures in sight have come, so that nothing else takes the line from them. Never more than 2.5 s. */
export function picturesStand(atMost = 2500): Promise<void> {
  const end = Date.now() + atMost;
  const inSight = (i: HTMLImageElement) => {
    const r = i.getBoundingClientRect();
    return r.width > 0 && r.top < innerHeight && r.bottom > 0;
  };
  // A list that is still on its way (`now/Waits.tsx`) has pictures the page doesn't know of yet.
  const coming = () => !!document.querySelector('[aria-busy="true"]');
  return new Promise((done) => {
    const look = () => {
      if (Date.now() > end || (!coming() && [...document.images].filter(inSight).every((i) => i.complete))) done();
      else setTimeout(look, 100);
    };
    // The page is drawn first.
    setTimeout(look, 100);
  });
}
