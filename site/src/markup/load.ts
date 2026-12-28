/** A picture, fetched before it is shown. They look at nothing else: it goes before the small pictures of the page below. */
export const load = (url: string) => new Promise<HTMLImageElement>((done, fail) => {
  const picture = new Image();
  picture.onload = () => done(picture);
  picture.onerror = () => fail(new Error('no picture'));
  picture.fetchPriority = 'high';
  picture.src = url;
});
