import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRightLeft, CircleDot, Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { z } from 'zod';
import { useCompany } from '../../shared/company';
import { Button, ButtonLink } from '../../shared/ui/button';
import { DevicePicture } from '../../shared/ui/device-picture';
import { Menu } from '../../shared/ui/menu';
import { Notice } from '../../shared/ui/notice';
import { LoadFailed, Loading, PageHead, PageState } from '../../shared/ui/page';
import { Pages, readPage } from '../../shared/ui/pages';
import rows from '../../shared/ui/rows.module.css';
import { roomsKey, statusNames, type Status } from '../../shared/rooms-api';
import { LONGEST_SEARCH } from '../../shared/ui/search-field';
import { StatusTag } from '../../shared/ui/status-tag';
import { StatusDialog } from '../upcoming/status-dialog';
import { DeviceDialog } from './device-dialog';
import {
  equipmentKey,
  listDevices,
  listTypes,
  PAGE_SIZE,
  setDeviceStatus,
  typesKey,
  type Device,
  type DeviceSearch,
} from '../../shared/equipment-api';
import { EquipmentFilter, type Filter } from './equipment-filter';
import styles from './equipment.module.css';
import { PlaceDialog } from './place-dialog';

type Opened = { form: 'new' } | { form: 'edit' | 'place' | 'status'; device: Device };

/** What the address asks for; anything unusable is left out. */
const readSearch = (address: URLSearchParams): DeviceSearch => ({
  q: (address.get('q') ?? '').trim().slice(0, LONGEST_SEARCH),
  typeId: z.uuid().catch('').parse(address.get('typeId')),
  page: readPage(address.get('page')),
});

export function EquipmentPage() {
  const [address, setAddress] = useSearchParams();
  const search = readSearch(address);
  const client = useQueryClient();
  const { company } = useCompany();
  const [opened, setOpened] = useState<Opened | null>(null);
  const [savedName, setSavedName] = useState<string | null>(null);
  const types = useQuery({ queryKey: typesKey, queryFn: () => listTypes(company) });
  const devices = useQuery({
    queryKey: [...equipmentKey, search],
    queryFn: () => listDevices(company, search),
    placeholderData: keepPreviousData, // the list stays while the next one is on its way
  });
  const failed = [devices, types].find((query) => query.error);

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
  // Without a page number: another list starts at its first page.
  const filter = ({ q, typeId }: Filter) =>
    setAddress({ ...(q && { q }), ...(typeId && { typeId }) }, { replace: true });

  return (
    <section data-board className={styles.page}>
      <PageHead title="Thiết bị" note={devices.data && `${devices.data.total} thiết bị`}>
        <Button kind="primary" onClick={() => open({ form: 'new' })}>
          <Plus />
          Thêm thiết bị
        </Button>
      </PageHead>
      {savedName !== null && <Notice kind="done">Đã lưu thiết bị {savedName}.</Notice>}
      {devices.data && types.data ? (
        <>
          <EquipmentFilter
            q={search.q}
            typeId={search.typeId}
            types={types.data.items.map(({ id, name }) => ({
              id,
              name,
              count: devices.data.byType.find(({ typeId }) => typeId === id)?.count ?? 0,
            }))}
            onChange={filter}
          />
          <div className={styles.found} aria-busy={devices.isPlaceholderData}>
            <Devices devices={devices.data.items} search={search} onOpen={open} />
            <Pages page={search.page} total={devices.data.total} pageSize={PAGE_SIZE} />
          </div>
        </>
      ) : failed?.error ? (
        <LoadFailed error={failed.error} onRetry={() => void failed.refetch()} />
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
          save={(status: Status) => setDeviceStatus(company, opened.device.id, status)}
          {...dialog}
        />
      )}
    </section>
  );
}

interface DevicesProps {
  devices: Device[];
  search: DeviceSearch;
  onOpen: (next: Opened) => void;
}

function Devices({ devices, search, onOpen }: DevicesProps) {
  const { inCompany } = useCompany();
  if (devices.length === 0) {
    return (
      <PageState picture="free">
        {search.page > 1 ? (
          <>
            <p>Trang này không có thiết bị nào.</p>
            <ButtonLink to={inCompany('/equipment')}>Về trang 1</ButtonLink>
          </>
        ) : search.q || search.typeId ? (
          <>
            <p>Không có thiết bị nào khớp.</p>
            <ButtonLink to={inCompany('/equipment')}>Xem tất cả thiết bị</ButtonLink>
          </>
        ) : (
          <p>Chưa có thiết bị nào.</p>
        )}
      </PageState>
    );
  }
  return (
    <ul className={`${rows.rows} ${styles.devices}`}>
      {devices.map((device) => (
        <li key={device.id} className={`${rows.row} ${styles.device}`}>
          <div className={styles.picture}>
            <DevicePicture type={device.type.name} />
          </div>
          <div className={styles.name}>
            <p className={rows.name}>{device.name}</p>
            <p className={rows.muted}>Mã {device.assetCode}</p>
            {device.details?.serialNumber && (
              <p className={rows.muted}>Sê-ri {device.details.serialNumber}</p>
            )}
          </div>
          <p className={styles.place}>{placeText(device)}</p>
          <div className={styles.status}>
            {/* Only what cannot be used stands out; the others say it to who listens. */}
            {device.status === 'ACTIVE' ? (
              <span className={styles.sr}>{statusNames.ACTIVE}</span>
            ) : (
              <StatusTag status={device.status} />
            )}
          </div>
          <div className={styles.menu}>
            <Menu
              label={`Thao tác với ${device.name}`}
              items={[
                { name: 'Sửa', Icon: Pencil, onSelect: () => onOpen({ form: 'edit', device }) },
                {
                  name: 'Đổi nơi đặt',
                  Icon: ArrowRightLeft,
                  onSelect: () => onOpen({ form: 'place', device }),
                },
                {
                  name: 'Đổi trạng thái',
                  Icon: CircleDot,
                  onSelect: () => onOpen({ form: 'status', device }),
                },
              ]}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

const placeText = ({ type, room }: Device) =>
  `${type.name}, ${room ? `gắn ở ${room.name}` : 'di động'}`;
