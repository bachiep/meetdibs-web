import { useId, type ComponentProps, type ReactNode } from 'react';
import styles from './field.module.css';

interface Shared {
  label: string;
  error?: string | undefined;
}

interface FieldProps extends Shared, Omit<ComponentProps<'input'>, 'id' | 'className'> {
  /** Sits next to the input, for example a button that shows the password. */
  beside?: ReactNode;
}

export function Field({ label, error, beside, ...input }: FieldProps) {
  const id = useId();
  return (
    <Frame id={id} label={label} error={error}>
      <input {...input} {...describe(id, error)} />
      {beside}
    </Frame>
  );
}

interface LongFieldProps extends Shared, Omit<ComponentProps<'textarea'>, 'id' | 'className'> {}

/** For text of several lines. */
export function LongField({ label, error, ...input }: LongFieldProps) {
  const id = useId();
  return (
    <Frame id={id} label={label} error={error}>
      <textarea {...input} {...describe(id, error)} />
    </Frame>
  );
}

interface SelectFieldProps extends Shared, Omit<ComponentProps<'select'>, 'id' | 'className'> {}

export function SelectField({ label, error, ...input }: SelectFieldProps) {
  const id = useId();
  return (
    <Frame id={id} label={label} error={error}>
      <select {...input} {...describe(id, error)} />
    </Frame>
  );
}

const describe = (id: string, error: string | undefined) => ({
  id,
  'aria-invalid': error !== undefined,
  'aria-describedby': error === undefined ? undefined : `${id}-error`,
});

function Frame({ id, label, error, children }: Shared & { id: string; children: ReactNode }) {
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <div className={styles.row}>{children}</div>
      {error !== undefined && (
        <p id={`${id}-error`} className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}
