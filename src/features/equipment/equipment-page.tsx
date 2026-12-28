import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { Button, ButtonLink } from '../../shared/ui/button';
import { Notice } from '../../shared/ui/notice';
import { LoadFailed, Loading, PageState, PageTitle } from '../../shared/ui/page';
import { Pages, readPage } from '../../shared/ui/pages';
import { statusNames } from '../rooms/rooms-api';
import { DeviceDialog } from './device-dialog';
import { equipmentKey, listDevices, PAGE_SIZE, type Device } from './equipment-api';
import styles from './equipment.module.css';

export function EquipmentPage() {
  const [search] = useSearchParams();
  const page = readPage(search.get('page'));
  const [edited, setEdited] = useState<Device | 'new' | null>(null);
  const [savedName, setSavedName] = useState<string | null>(null);
  const devices = useQuery({ queryKey: [...equipmentKey, page], queryFn: () => listDevices(page) });

  const open = (device: Device | 'new') => {
    setSavedName(null);
    setEdited(device);
  };

  return (
    <section className={styles.page}>
      <div className={styles.head}>
        <PageTitle>Thiết bị</PageTitle>
        <Button kind="primary" onClick={() => open('new')}>
          Thêm thiết bị
        </Button>
      </div>
      {savedName !== null && <Notice kind="done">Đã lưu thiết bị {savedName}.</Notice>}
      {devices.data ? (
        <>
          <Devices devices={devices.data.items} page={page} onEdit={open} />
          <Pages path="/equipment" page={page} total={devices.data.total} pageSize={PAGE_SIZE} />
        </>
      ) : devices.error ? (
        <LoadFailed error={devices.error} onRetry={() => void devices.refetch()} />
      ) : (
        <Loading />
      )}
      {edited && (
        <DeviceDialog
          device={edited === 'new' ? undefined : edited}
          onSaved={(device) => setSavedName(device.name)}
          onClose={() => setEdited(null)}
        />
      )}
    </section>
  );
}

interface DevicesProps {
  devices: Device[];
  page: number;
  onEdit: (device: Device) => void;
}

function Devices({ devices, page, onEdit }: DevicesProps) {
  if (devices.length === 0) {
    return (
      <PageState>
        <p>{page === 1 ? 'Chưa có thiết bị nào.' : 'Trang này không có thiết bị nào.'}</p>
        {page > 1 && <ButtonLink to="/equipment">Về trang 1</ButtonLink>}
      </PageState>
    );
  }
  return (
    <ul className={styles.list}>
      {devices.map((device) => (
        <li key={device.id}>
          <div>
            <p className={styles.name}>{device.name}</p>
            <p className={styles.muted}>Mã {device.assetCode}</p>
          </div>
          <div>
            <p>{placeText(device)}</p>
            {device.status !== 'ACTIVE' && (
              <p className={styles.closed}>{statusNames[device.status]}</p>
            )}
          </div>
          <Button aria-label={`Sửa ${device.name}`} onClick={() => onEdit(device)}>
            Sửa
          </Button>
        </li>
      ))}
    </ul>
  );
}

const placeText = ({ type, room }: Device) =>
  `${type.name}, ${room ? `gắn ở ${room.name}` : 'di động'}`;
