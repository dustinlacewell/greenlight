import { useSyncExternalStore } from 'react';

const query = window.matchMedia('(max-width: 799px)');
const listen = (on: () => void) => {
  query.addEventListener('change', on);
  return () => query.removeEventListener('change', on);
};
/** A phone: under the width where styles/phone.css takes over. */
export const useNarrow = () => useSyncExternalStore(listen, () => query.matches);

const flat = window.matchMedia('(orientation: landscape) and (max-height: 500px) and (max-width: 1000px)');
const flipped = (on: () => void) => {
  flat.addEventListener('change', on);
  return () => flat.removeEventListener('change', on);
};
/** A phone held sideways. */
export const useSideways = () => useSyncExternalStore(flipped, () => flat.matches);

const phone = window.matchMedia('(max-width: 799px), (orientation: landscape) and (max-height: 500px) and (max-width: 1000px)');
const turned = (on: () => void) => {
  phone.addEventListener('change', on);
  return () => phone.removeEventListener('change', on);
};
/** A phone however it is held: turned sideways it is wider than a narrow page and still a phone. */
export const usePhone = () => useSyncExternalStore(turned, () => phone.matches);

const wide = window.matchMedia('(min-width: 1000px)');
const widened = (on: () => void) => {
  wide.addEventListener('change', on);
  return () => wide.removeEventListener('change', on);
};
/** A desk with room for a column beside the feed of Home. */
export const useWide = () => useSyncExternalStore(widened, () => wide.matches);

const roomy = window.matchMedia('(min-width: 1440px) and (min-height: 501px)');
const grown = (on: () => void) => {
  roomy.addEventListener('change', on);
  return () => roomy.removeEventListener('change', on);
};
/** A desk with room for a side beside a large picture and its talk. */
export const useRoomy = () => useSyncExternalStore(grown, () => roomy.matches);
/** A phone, asked once. */
export const isPhone = (): boolean => phone.matches;
