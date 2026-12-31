import { useEffect, useRef, useState, type ReactNode } from 'react';

/** Draws what is inside once it is about to be scrolled into view. The class gives it its size. */
export function WhenNear({
  className,
  children,
}: {
  className: string | undefined;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [isNear, setNear] = useState(false);
  useEffect(() => {
    if (isNear) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setNear(true);
      },
      { rootMargin: '600px' },
    );
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, [isNear]);
  return (
    <div ref={box} className={className}>
      {isNear && children}
    </div>
  );
}
