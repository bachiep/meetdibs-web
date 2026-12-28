import { useEffect, useRef, type ReactNode } from 'react';
import { Button } from './button';
import styles from './page.module.css';

/** Names the page and moves the reading position to it, as a full page load would. */
export function PageTitle({ children }: { children: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    document.title = `${children} – MeetDibs`;
    heading.current?.focus();
  }, [children]);
  return (
    <h1 ref={heading} tabIndex={-1}>
      {children}
    </h1>
  );
}

/** Takes the place of the content: nothing to show, an error, no access. */
export function PageState({ children }: { children: ReactNode }) {
  return <div className={styles.state}>{children}</div>;
}

export function LoadFailed({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <PageState>
      <p role="alert">{error.message}</p>
      <Button onClick={onRetry}>Thử lại</Button>
    </PageState>
  );
}

export function Loading() {
  return (
    <div role="status" aria-label="Đang tải" className={styles.loading}>
      <span />
      <span />
      <span />
    </div>
  );
}
