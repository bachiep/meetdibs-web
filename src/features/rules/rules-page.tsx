import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil } from 'lucide-react';
import { useState } from 'react';
import { useCompany } from '../../shared/company';
import { Button } from '../../shared/ui/button';
import { DevicePicture } from '../../shared/ui/device-picture';
import { Notice } from '../../shared/ui/notice';
import { LoadFailed, Loading, PageTitle } from '../../shared/ui/page';
import rows from '../../shared/ui/rows.module.css';
import { changeGuide, listTypes, typesKey, type EquipmentType } from '../../shared/equipment-api';
import { HouseRules } from './house-rules';
import { readRules, rulesKey, writeRules } from './rules-api';
import styles from './rules.module.css';
import { TextDialog } from './text-dialog';

/** Where administrators write the house rules and how to use each kind of device. */
export function RulesPage() {
  const client = useQueryClient();
  const { company } = useCompany();
  const rules = useQuery({ queryKey: rulesKey, queryFn: () => readRules(company) });
  const types = useQuery({ queryKey: typesKey, queryFn: () => listTypes(company) });
  const [opened, setOpened] = useState<'rules' | EquipmentType | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const open = (next: 'rules' | EquipmentType) => {
    setSaved(null);
    setOpened(next);
  };
  const onClose = () => setOpened(null);

  return (
    <section className={styles.page}>
      <PageTitle>Nội quy và hướng dẫn</PageTitle>
      {saved !== null && <Notice kind="done">{saved}</Notice>}
      <HouseRules
        action={
          <Button onClick={() => open('rules')} aria-label="Sửa nội quy">
            <Pencil />
            Sửa
          </Button>
        }
      />
      <section className={styles.part}>
        <h2>Hướng dẫn theo loại thiết bị</h2>
        {types.data ? (
          <ul className={rows.rows}>
            {types.data.items.map((type) => (
              <li key={type.id} className={`${rows.row} ${styles.type}`}>
                <div className={styles.picture}>
                  <DevicePicture type={type.name} />
                </div>
                <div className={styles.guide}>
                  <h3>{type.name}</h3>
                  <p className={type.guide === null ? rows.muted : undefined}>
                    {type.guide ?? 'Chưa có hướng dẫn.'}
                  </p>
                </div>
                <Button onClick={() => open(type)} aria-label={`Sửa hướng dẫn ${type.name}`}>
                  <Pencil />
                  Sửa
                </Button>
              </li>
            ))}
          </ul>
        ) : types.error ? (
          <LoadFailed error={types.error} onRetry={() => void types.refetch()} />
        ) : (
          <Loading />
        )}
      </section>
      {opened === 'rules' && rules.data && (
        <TextDialog
          title="Sửa nội quy"
          label="Mỗi dòng một điều"
          value={rules.data.content}
          maxLength={5000}
          emptyError="Nhập ít nhất một điều."
          save={(content) => writeRules(company, content)}
          onSaved={() => {
            setSaved('Đã lưu nội quy.');
            void client.invalidateQueries({ queryKey: rulesKey });
          }}
          onClose={onClose}
        />
      )}
      {opened !== null && opened !== 'rules' && (
        <TextDialog
          title={`Hướng dẫn: ${opened.name}`}
          label="Cách dùng, để trống nếu không cần"
          value={opened.guide ?? ''}
          maxLength={2000}
          save={(text) => changeGuide(company, opened.id, text || null)}
          onSaved={() => {
            setSaved(`Đã lưu hướng dẫn ${opened.name}.`);
            void client.invalidateQueries({ queryKey: typesKey });
          }}
          onClose={onClose}
        />
      )}
    </section>
  );
}
