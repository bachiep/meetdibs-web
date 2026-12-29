import styles from './segmented.module.css';
import { Slider } from './slider';

interface SegmentedProps<T extends string> {
  label: string;
  options: readonly (readonly [value: T, label: string])[];
  value: T;
  onChange: (value: T) => void;
}

/** One choice out of a few short ones, all in sight. */
export const Segmented = <T extends string>({
  label,
  options,
  value,
  onChange,
}: SegmentedProps<T>) => (
  <div role="group" aria-label={label} className={styles.segmented}>
    <Slider className={styles.thumb} />
    {options.map(([option, text]) => (
      <button
        key={option}
        type="button"
        aria-pressed={option === value}
        onClick={() => onChange(option)}
      >
        {text}
      </button>
    ))}
  </div>
);
