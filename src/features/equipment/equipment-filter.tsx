import { Search } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { DevicePicture } from '../../shared/ui/device-picture';
import { Field } from '../../shared/ui/field';
import { RoomPicture } from '../../shared/ui/room-picture';
import styles from './equipment-filter.module.css';

export const LONGEST_SEARCH = 100;
const TYPING_MS = 250;

export interface Filter {
  q: string;
  /** Empty for every type. */
  typeId: string;
}

interface EquipmentFilterProps extends Filter {
  /** `count`: how many match the search, whichever type is chosen. */
  types: { id: string; name: string; count: number }[];
  onChange: (filter: Filter) => void;
}

export function EquipmentFilter({ q, typeId, types, onChange }: EquipmentFilterProps) {
  const field = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // The field leads while somebody types in it; otherwise it follows the address.
  useEffect(() => {
    if (document.activeElement !== field.current) field.current!.value = q;
  }, [q]);
  useEffect(() => () => clearTimeout(timer.current), []);

  /** Takes what is in the field now, so that a search about to start is not lost. */
  const show = (type: string) => {
    clearTimeout(timer.current);
    onChange({ q: field.current!.value.trim(), typeId: type });
  };
  const cards = [
    {
      id: '',
      name: 'Tất cả',
      count: types.reduce((sum, { count }) => sum + count, 0),
    },
    ...types,
  ];

  return (
    <form
      role="search"
      className={styles.filter}
      onSubmit={(event) => {
        event.preventDefault();
        show(typeId);
      }}
    >
      <div className={styles.search}>
        <Search />
        <Field
          label="Tìm thiết bị"
          type="search"
          placeholder="Tên, mã hoặc số sê-ri"
          autoComplete="off"
          maxLength={LONGEST_SEARCH}
          ref={field}
          defaultValue={q}
          onChange={() => {
            clearTimeout(timer.current);
            timer.current = setTimeout(() => show(typeId), TYPING_MS);
          }}
        />
      </div>
      <div role="group" aria-label="Lọc theo loại" className={styles.types}>
        {cards.map(({ id, name, count }) => (
          <button key={id} type="button" aria-pressed={id === typeId} onClick={() => show(id)}>
            <span className={styles.picture}>
              {id ? (
                <DevicePicture type={name} />
              ) : (
                <RoomPicture
                  hue={235}
                  capacity={4}
                  equipment={types.map((type) => type.name)}
                  lit
                />
              )}
            </span>
            <b>{name}</b> <span className={styles.count}>{count} thiết bị</span>
          </button>
        ))}
      </div>
    </form>
  );
}
