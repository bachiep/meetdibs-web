import type { CSSProperties } from 'react';
import styles from './avatar.module.css';
import { hueOf } from './room-picture';

/** The first letter of the given name, which a Vietnamese name ends with. */
const initial = (fullName: string) => fullName.trim().split(/\s+/).at(-1)?.charAt(0).toUpperCase();

export const Avatar = ({ fullName }: { fullName: string }) => (
  <span
    className={styles.avatar}
    style={{ '--hue': hueOf(fullName) } as CSSProperties}
    aria-hidden="true"
  >
    {initial(fullName)}
  </span>
);
