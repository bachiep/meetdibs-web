import { useSyncExternalStore } from 'react';

export type Motion = 'full' | 'calm';

const page = document.documentElement;
const device = matchMedia('(prefers-reduced-motion: reduce)');

/** `device`: the settings of the phone or computer ask for less, which nothing here overrules. */
const read = (): Motion | 'device' =>
  device.matches ? 'device' : page.dataset.motion === 'calm' ? 'calm' : 'full';

export const isCalm = () => read() !== 'full';

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(page, { attributeFilter: ['data-motion'] });
  device.addEventListener('change', onChange);
  return () => {
    observer.disconnect();
    device.removeEventListener('change', onChange);
  };
}

function setMotion(motion: Motion) {
  try {
    localStorage.setItem('motion', motion);
  } catch {
    // Storage is blocked: the choice lasts until the page is closed.
  }
  if (motion === 'calm') page.dataset.motion = motion;
  else delete page.dataset.motion;
}

export const useMotion = () => [useSyncExternalStore(subscribe, read), setMotion] as const;
