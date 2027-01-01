import { DevicePicture } from '../../shared/ui/device-picture';
import { RoomPicture } from '../../shared/ui/room-picture';
import { SearchField, useSearchText } from '../../shared/ui/search-field';
import styles from './equipment-filter.module.css';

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
  const search = useSearchText(q, () => show(typeId));
  const show = (type: string) => onChange({ q: search.read(), typeId: type });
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
      <SearchField label="Tìm thiết bị" placeholder="Tên, mã hoặc số sê-ri" {...search.input} />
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
