import { CircleAlert, CircleCheck, Clock } from 'lucide-react';
import type { ReactNode } from 'react';
import styles from './notice.module.css';

const icons = { error: CircleAlert, warning: Clock, done: CircleCheck };

export function Notice({ kind, children }: { kind: keyof typeof icons; children: ReactNode }) {
  const Icon = icons[kind];
  return (
    <p role={kind === 'done' ? 'status' : 'alert'} className={`${styles.notice} ${styles[kind]}`}>
      <Icon />
      <span>{children}</span>
    </p>
  );
}
