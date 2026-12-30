import { Ellipsis, type LucideIcon } from 'lucide-react';
import { useId, useRef } from 'react';
import { Button } from './button';
import styles from './menu.module.css';

interface MenuProps {
  /** Read out for the button, which shows only three dots. */
  label: string;
  items: { name: string; Icon: LucideIcon; onSelect: () => void }[];
}

/** What can be done with one thing in a list. The browser closes it on Esc or a tap outside. */
export function Menu({ label, items }: MenuProps) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  return (
    <>
      <Button ref={button} kind="icon" aria-label={label} popoverTarget={id}>
        <Ellipsis />
      </Button>
      <div ref={list} id={id} popover="auto" className={styles.menu}>
        {items.map(({ name, Icon, onSelect }) => (
          <button
            key={name}
            type="button"
            onClick={() => {
              list.current?.hidePopover();
              // A dialog gives the focus back to where it was, which has to be in sight.
              button.current?.focus();
              onSelect();
            }}
          >
            <Icon />
            {name}
          </button>
        ))}
      </div>
    </>
  );
}
