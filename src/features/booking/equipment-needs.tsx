import { useQuery } from '@tanstack/react-query';
import { Minus, Plus } from 'lucide-react';
import { useCompany } from '../../shared/company';
import { equipmentKey, listTypes } from '../../shared/equipment-api';
import { LoadFailed, Loading } from '../../shared/ui/page';
import type { Need } from './need';
import styles from './need.module.css';
export function EquipmentNeeds({
  value,
  onChange,
}: {
  value: Need['equipment'];
  onChange: (items: Need['equipment']) => void;
}) {
  const { company } = useCompany();
  const types = useQuery({
    queryKey: [...equipmentKey, 'types'],
    queryFn: () => listTypes(company),
  });
  function choose(typeId: string, count: number) {
    const rest = value.filter((e) => e.typeId !== typeId);
    onChange(count ? [...rest, { typeId, count }] : rest);
  }
  return (
    <div
      role="group"
      aria-label="Thiết bị cần dùng"
      className={styles.chips}
      data-none={value.length === 0 || undefined}
    >
      {types.data &&
        value
          .filter((e) => !types.data.items.some((t) => t.id === e.typeId))
          .map((e) => (
            <button type="button" key={e.typeId} onClick={() => choose(e.typeId, 0)}>
              Bỏ thiết bị không còn trong danh mục
            </button>
          ))}
      {types.data ? (
        types.data.items.map(({ id, name }) => {
          const n = value.find((e) => e.typeId === id)?.count ?? 0;
          return n ? (
            <div key={id} className={styles.chosen}>
              <button type="button" aria-label={'Giảm ' + name} onClick={() => choose(id, n - 1)}>
                <Minus />
              </button>
              {name}
              <select
                aria-label={name}
                value={n}
                onChange={(e) => choose(id, Number(e.target.value))}
              >
                {Array.from({ length: 101 }, (_, i) => (
                  <option key={i} value={i}>
                    {i || 'Không cần'}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={n >= 100}
                aria-label={'Tăng ' + name}
                onClick={() => choose(id, n + 1)}
              >
                <Plus />
              </button>
            </div>
          ) : (
            <button
              type="button"
              key={id}
              aria-label={'Thêm ' + name}
              onClick={() => choose(id, 1)}
            >
              <Plus />
              {name}
            </button>
          );
        })
      ) : types.error ? (
        <LoadFailed error={types.error} onRetry={() => void types.refetch()} />
      ) : (
        <Loading />
      )}
    </div>
  );
}
