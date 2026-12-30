import { useQuery } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { SelectField } from '../../shared/ui/field';
import { LoadFailed, Loading } from '../../shared/ui/page';
import { equipmentKey, listTypes } from '../../shared/equipment-api';
import styles from './find-room.module.css';

const COUNTS = Array.from({ length: 11 }, (_, count) => count);

interface Props {
  /** `<type id>:<count>`, once for each type that is needed. */
  value: string[];
  onChange: (value: string[]) => void;
}

/** Folded away, since most meetings need nothing; what was chosen stays readable. */
export function EquipmentNeeds({ value, onChange }: Props) {
  const types = useQuery({ queryKey: [...equipmentKey, 'types'], queryFn: listTypes });
  const [isOpen, setOpen] = useState(value.length > 0);

  const counts = new Map(value.map((need) => [need.slice(0, 36), Number(need.slice(37))]));
  const countOf = (id: string) => counts.get(id) ?? 0;
  const items = types.data?.items ?? [];
  const chosen = items
    .filter(({ id }) => countOf(id) > 0)
    .map(({ id, name }) => `${name} (${countOf(id)})`);

  const choose = (id: string, count: number) => {
    const next = new Map(counts).set(id, count);
    // Always in the same order, so that the same choice gives the same address.
    onChange(
      items.filter((type) => next.get(type.id)).map((type) => `${type.id}:${next.get(type.id)}`),
    );
  };

  return (
    <details
      className={styles.needs}
      open={isOpen}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>
        <ChevronRight />
        Thiết bị cần dùng
        <span className={styles.chosen}>{chosen.join(', ') || 'Không bắt buộc'}</span>
      </summary>
      {types.data ? (
        <div className={styles.types}>
          {items.map(({ id, name }) => (
            <SelectField
              key={id}
              label={name}
              value={countOf(id)}
              onChange={(event) => choose(id, Number(event.target.value))}
            >
              {/* An address may ask for more than the list offers. */}
              {[...new Set([...COUNTS, countOf(id)])].map((count) => (
                <option key={count} value={count}>
                  {count === 0 ? 'Không cần' : count}
                </option>
              ))}
            </SelectField>
          ))}
        </div>
      ) : types.error && !types.isFetching ? (
        <LoadFailed error={types.error} onRetry={() => void types.refetch()} />
      ) : (
        <Loading />
      )}
    </details>
  );
}
