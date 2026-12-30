import { useLayoutEffect, useRef, type ComponentProps, type ReactNode } from 'react';
import { Button } from './button';
import styles from './page.module.css';
import { RoomPicture } from './room-picture';

/** Names the page and moves the reading position to it, as a full page load would. */
export function PageTitle({ children }: { children: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  // Before the page can be used: any later would pull the cursor out of a field already in use.
  useLayoutEffect(() => {
    document.title = `${children} – MeetDibs`;
    heading.current?.focus();
  }, [children]);
  return (
    <h1 ref={heading} tabIndex={-1}>
      {children}
    </h1>
  );
}

interface PageHeadProps {
  title: string;
  /** A short fact, for example how many there are. Read out when it changes. */
  note: string | undefined;
  /** What can be done on the page. */
  children?: ReactNode;
}

export const PageHead = ({ title, note, children }: PageHeadProps) => (
  <header className={styles.head}>
    <div>
      <PageTitle>{title}</PageTitle>
      <p aria-live="polite">{note}</p>
    </div>
    {children && <div className={styles.actions}>{children}</div>}
  </header>
);

type Room = Omit<ComponentProps<typeof RoomPicture>, 'hue' | 'lit'>;

/** A room nobody can use now, so its light is off. */
const pictures = {
  /** Nothing here yet. */
  free: { capacity: 6, equipment: [] },
  /** Every seat is taken. */
  full: { capacity: 6, equipment: ['Màn hình TV'], seated: 6 },
  /** Could not be loaded. */
  offline: { capacity: 4, equipment: ['Màn hình TV'] },
  /** The address leads nowhere. */
  lost: { capacity: 1, equipment: [], seated: 1 },
  /** Not allowed in. */
  closed: { capacity: 10, equipment: ['Màn hình TV'] },
} satisfies Record<string, Room>;

/** Takes the place of the content: nothing to show, an error, no access. */
export function PageState({
  picture,
  children,
}: {
  picture: keyof typeof pictures;
  children: ReactNode;
}) {
  return (
    <div className={styles.state}>
      <div className={styles.picture} data-picture={picture}>
        <RoomPicture {...pictures[picture]} hue={230} lit={false} />
      </div>
      {children}
    </div>
  );
}

export function LoadFailed({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <PageState picture="offline">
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
