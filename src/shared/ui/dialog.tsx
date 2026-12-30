import { useEffect, useId, type ReactNode, type RefObject } from 'react';
import styles from './dialog.module.css';

interface DialogProps {
  /** Lets the owner close it with `close()`. */
  ref: RefObject<HTMLDialogElement | null>;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** The browser's own dialog keeps focus inside, closes on Esc and gives focus back. */
export function Dialog({ ref, title, onClose, children }: DialogProps) {
  const titleId = useId();
  // No close() on cleanup: in development React runs effects twice, which would close it at once.
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, [ref]);

  return (
    <dialog ref={ref} className={styles.dialog} aria-labelledby={titleId} onClose={onClose}>
      <h2 id={titleId}>{title}</h2>
      {children}
    </dialog>
  );
}
