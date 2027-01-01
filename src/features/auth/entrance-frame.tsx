import type { ReactNode } from 'react';
import { Logo } from '../../shared/ui/logo';
import styles from './auth.module.css';
import { NightBuilding } from './night-building';

/** What surrounds every page for people who are not signed in. */
export function EntranceFrame({ children }: { children: ReactNode }) {
  return (
    <main className={styles.login}>
      <div className={styles.night}>
        <NightBuilding />
        <p className={styles.brand}>
          <Logo />
          MeetDibs
        </p>
        <p className={styles.promise}>Phòng nào sáng đèn, phòng đó còn trống.</p>
      </div>
      {children}
    </main>
  );
}
