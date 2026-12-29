import { useSyncExternalStore } from 'react';
import { move } from './move';

export type Theme = 'light' | 'dark';

/** The page itself holds the choice: public/theme.js puts it there before React starts. */
const page = document.documentElement;
const read = (): Theme => (page.dataset.theme === 'dark' ? 'dark' : 'light');

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(page, { attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}

function setTheme(theme: Theme) {
  try {
    localStorage.setItem('theme', theme);
  } catch {
    // Storage is blocked: the choice lasts until the page is closed.
  }
  // The new colours spread from the button that was pressed.
  const { left, top, width, height } = document.activeElement!.getBoundingClientRect();
  page.style.setProperty('--from-x', `${left + width / 2}px`);
  page.style.setProperty('--from-y', `${top + height / 2}px`);
  page.dataset.changing = 'theme';
  void move(() => (page.dataset.theme = theme)).finally(() => delete page.dataset.changing);
}

export const useTheme = () => [useSyncExternalStore(subscribe, read), setTheme] as const;
