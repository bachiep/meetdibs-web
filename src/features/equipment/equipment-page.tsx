import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { Button, ButtonLink } from '../../shared/ui/button';
import { Notice } from '../../shared/ui/notice';
import { LoadFailed, Loading, PageState, PageTitle } from '../../shared/ui/page';
import { Pages, readPage } from '../../shared/ui/pages';
import { roomsKey, statusNames, type Status } from '../rooms/rooms-api';
import { StatusDialog } from '../upcoming/status-dialog';
import { DeviceDialog } from './device-dialog';
import {
  equipmentKey,
  listDevices,
  PAGE_SIZE,
  setDeviceStatus,
  type Device,
} from './equipment-api';
import styles from './equipment.module.css';
import { PlaceDialog } from './place-dialog';

type Opened = { form: 'new' } | { form: 'edit' | 'place' | 'status'; device: Device };

export function EquipmentPage() {
  const [search] = useSearchParams();
  const page = readPage(search.get('page'));
  const client = useQueryClient();
  const [opened, setOpened] = useState<Opened | null>(null);
  const [savedName, setSavedName] = useState<string | null>(null);
  const devices = useQuery({ queryKey: [...equipmentKey, page], queryFn: () => listDevices(page) });

  const open = (next: Opened) => {
    setSavedName(null);
    setOpened(next);
  };
  const dialog = {
    onSaved: (device: Device) => {
      setSavedName(device.name);
      void client.invalidateQueries({ queryKey: equipmentKey });
      void client.invalidateQueries({ queryKey: roomsKey }); // rooms list what is built in
    },
    onClose: () => setOpened(null),
  };

  return (
    <section className={styles.page}>
      <div className={styles.head}>
        <PageTitle>Thiết bị</PageTitle>
        <Button kind="primary" onClick={() => open({ form: 'new' })}>
          Thêm thiết bị
        </Button>
      </div>
      {savedName !== null && <Notice kind="done">Đã lưu thiết bị {savedName}.</Notice>}
      {devices.data ? (
        <>
          <Devices devices={devices.data.items} page={page} onOpen={open} />
          <Pages path="/equipment" page={page} total={devices.data.total} pageSize={PAGE_SIZE} />
        </>
      ) : devices.error ? (
        <LoadFailed error={devices.error} onRetry={() => void devices.refetch()} />
      ) : (
        <Loading />
      )}
      {opened?.form === 'new' && <DeviceDialog {...dialog} />}
      {opened?.form === 'edit' && <DeviceDialog device={opened.device} {...dialog} />}
      {opened?.form === 'place' && <PlaceDialog device={opened.device} {...dialog} />}
      {opened?.form === 'status' && (
        <StatusDialog
          kind="equipment"
          target={opened.device}
          isBuiltIn={opened.device.room !== null}
          save={(status: Status) => setDeviceStatus(opened.device.id, status)}
          {...dialog}
        />
      )}
    </section>
  );
}

interface DevicesProps {
  devices: Device[];
  page: number;
  onOpen: (next: Opened) => void;
}

function Devices({ devices, page, onOpen }: DevicesProps) {
  if (devices.length === 0) {
    return (
      <PageState picture="free">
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
          <div className={styles.actions}>
            <Button
              aria-label={`Sửa ${device.name}`}
              onClick={() => onOpen({ form: 'edit', device })}
            >
              Sửa
            </Button>
            <Button
              aria-label={`Đổi nơi đặt của ${device.name}`}
              onClick={() => onOpen({ form: 'place', device })}
            >
              Nơi đặt
            </Button>
            <Button
              aria-label={`Đổi trạng thái của ${device.name}`}
              onClick={() => onOpen({ form: 'status', device })}
            >
              Trạng thái
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}

const placeText = ({ type, room }: Device) =>
  `${type.name}, ${room ? `gắn ở ${room.name}` : 'di động'}`;
