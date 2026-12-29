import styles from './tag.module.css';

/** A short state or label. The words carry the meaning, the colour only helps. */
export const Tag = ({
  kind = 'flat',
  children,
}: {
  kind?: 'good' | 'warn' | 'flat';
  children: string;
}) => <span className={`${styles.tag} ${styles[kind]}`}>{children}</span>;
