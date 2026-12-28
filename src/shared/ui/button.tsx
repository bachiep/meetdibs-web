import type { ComponentProps } from 'react';
import { Link } from 'react-router';
import styles from './button.module.css';

type Kind = 'primary' | 'plain';
const look = (kind: Kind) =>
  kind === 'primary' ? `${styles.button} ${styles.primary}` : styles.button;

interface ButtonProps extends Omit<ComponentProps<'button'>, 'className'> {
  kind?: Kind;
  /** Not `disabled`: that would drop the keyboard focus while the request is on its way. */
  sending?: boolean;
}

export function Button({ kind = 'plain', sending = false, type = 'button', ...rest }: ButtonProps) {
  return <button {...rest} type={type} className={look(kind)} aria-disabled={sending} />;
}

export function ButtonLink({
  kind = 'plain',
  ...rest
}: ComponentProps<typeof Link> & { kind?: Kind }) {
  return <Link {...rest} className={look(kind)} />;
}
