import type { ComponentProps } from 'react';
import { Link } from 'react-router';
import styles from './button.module.css';

/** `lamp` is for booking, the one thing people come for. `icon` is round and holds only an icon, so it needs an `aria-label`. */
type Kind = 'primary' | 'lamp' | 'plain' | 'icon';
const look = (kind: Kind) =>
  kind === 'plain' ? styles.button : `${styles.button} ${styles[kind]}`;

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
  return <Link viewTransition {...rest} className={look(kind)} />;
}
