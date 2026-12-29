import styles from './avatar.module.css';

/** The first letter of the given name, which a Vietnamese name ends with. */
const initial = (fullName: string) => fullName.trim().split(/\s+/).at(-1)?.charAt(0).toUpperCase();

export const Avatar = ({ fullName }: { fullName: string }) => (
  <span className={styles.avatar} aria-hidden="true">
    {initial(fullName)}
  </span>
);
