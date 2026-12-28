import type { ReactNode } from 'react';
import styles from './notice.module.css';

export function Notice({
  kind,
  children,
}: {
  kind: 'error' | 'warning' | 'done';
  children: ReactNode;
}) {
  return (
    <p role={kind === 'done' ? 'status' : 'alert'} className={`${styles.notice} ${styles[kind]}`}>
      {children}
    </p>
  );
}
