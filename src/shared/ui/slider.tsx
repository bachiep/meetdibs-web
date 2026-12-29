import { useLayoutEffect, useRef } from 'react';

const CHOSEN = '[aria-pressed="true"], [aria-current="page"], [aria-current="true"]';

/** The background of the chosen button or link next to it; slides when another one is chosen. */
export function Slider({ className }: { className: string | undefined }) {
  const slider = useRef<HTMLSpanElement>(null);
  // After every render of the parent, because that is when the choice changes.
  useLayoutEffect(() => {
    const self = slider.current!;
    const parent = self.parentElement!;
    const place = () => {
      const chosen = [...parent.querySelectorAll<HTMLElement>(CHOSEN)].find(
        (one) => one.offsetWidth,
      );
      self.style.opacity = chosen ? '1' : '0';
      if (!chosen) return;
      self.style.width = `${chosen.offsetWidth}px`;
      self.style.height = `${chosen.offsetHeight}px`;
      self.style.transform = `translate(${chosen.offsetLeft}px, ${chosen.offsetTop}px)`;
      // Reading the size settles the first position, so it only slides from the second one on.
      void self.offsetWidth;
      self.style.transition = '';
    };
    const observer = new ResizeObserver(place);
    observer.observe(parent);
    return () => observer.disconnect();
  });
  return <span ref={slider} className={className} style={{ transition: 'none' }} />;
}
