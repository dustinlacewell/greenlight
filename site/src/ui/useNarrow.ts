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
