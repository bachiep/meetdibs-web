import {
  Package,
  Presentation,
  Projector,
  Speaker,
  Tv,
  Webcam,
  type LucideIcon,
} from 'lucide-react';
import styles from './equipment-list.module.css';

/** The types the system starts with; one added later gets the plain box. */
const icons: Record<string, LucideIcon> = {
  'Máy chiếu': Projector,
  'Màn hình TV': Tv,
  'Loa hội nghị': Speaker,
  Webcam,
  'Bảng trắng': Presentation,
};

export function EquipmentIcon({ type }: { type: string }) {
  const Icon = icons[type] ?? Package;
  return <Icon />;
}

/** What a room has, for example "Máy chiếu" and "Bảng trắng (2)", each with its icon. */
export const EquipmentList = ({ items }: { items: { type: string; count: number }[] }) => (
  <p className={styles.list}>
    {items.map(({ type, count }) => (
      <span key={type}>
        <EquipmentIcon type={type} />
        {count > 1 ? `${type} (${count})` : type}
      </span>
    ))}
  </p>
);
