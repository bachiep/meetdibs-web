import type { ComponentProps } from 'react';
import styles from './choice.module.css';

interface ChoiceProps extends Omit<ComponentProps<'input'>, 'className'> {
  type: 'checkbox' | 'radio';
  label: string;
}

/** A checkbox or a radio button; tapping its text works too. */
export const Choice = ({ label, ...input }: ChoiceProps) => (
  <label className={styles.choice}>
    <input {...input} />
    {label}
  </label>
);

/** Choices that belong together, named for screen readers. */
export const Choices = ({
  label,
  children,
}: Pick<ComponentProps<'fieldset'>, 'children'> & { label: string }) => (
  <fieldset className={styles.choices} aria-label={label}>
    {children}
  </fieldset>
);
