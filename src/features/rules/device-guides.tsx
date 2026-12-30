import { useQuery } from '@tanstack/react-query';
import { useCompany } from '../../shared/company';
import { listTypes, typesKey } from '../../shared/equipment-api';
import { EquipmentIcon } from '../../shared/ui/equipment-list';
import styles from './rules.module.css';

/** How to use these kinds of devices. Nothing at all when none of them has a guide. */
export function DeviceGuides({ types }: { types: string[] }) {
  const { company } = useCompany();
  const { data } = useQuery({ queryKey: typesKey, queryFn: () => listTypes(company) });
  const guides = data?.items.filter(({ name, guide }) => guide !== null && types.includes(name));
  if (!guides?.length) return null;
  return (
    <section className={styles.part}>
      <h2>Hướng dẫn dùng thiết bị</h2>
      {guides.map(({ id, name, guide }) => (
        <div key={id} className={styles.guide}>
          <h3>
            <EquipmentIcon type={name} />
            {name}
          </h3>
          <p>{guide}</p>
        </div>
      ))}
    </section>
  );
}
