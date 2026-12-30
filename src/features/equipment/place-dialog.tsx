import { useQuery } from '@tanstack/react-query';
import { useRef, useState, type SyntheticEvent } from 'react';
import { useCompany } from '../../shared/company';
import { Button } from '../../shared/ui/button';
import { Dialog } from '../../shared/ui/dialog';
import { SelectField } from '../../shared/ui/field';
import { Notice } from '../../shared/ui/notice';
import { LoadFailed, Loading } from '../../shared/ui/page';
import { useSubmit } from '../../shared/use-submit';
import { listAllRooms, roomsKey } from '../../shared/rooms-api';
import { isBooked } from '../upcoming/status-dialog';
import { listUpcoming } from '../upcoming/upcoming-api';
import { UpcomingList } from '../upcoming/upcoming-list';
import { moveDevice, type Device } from '../../shared/equipment-api';
import styles from './equipment.module.css';

interface PlaceDialogProps {
  device: Device;
  onSaved: (device: Device) => void;
  onClose: () => void;
}

/** Builds a device into a room, or lets it move around again. */
export function PlaceDialog({ device, onSaved, onClose }: PlaceDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { company } = useCompany();
  const before = device.room?.id ?? '';
  const [roomId, setRoomId] = useState(before);
  const rooms = useQuery({ queryKey: [...roomsKey, 'all'], queryFn: () => listAllRooms(company) });
  const upcoming = useQuery({
    queryKey: ['upcoming', 'equipment', device.id],
    queryFn: () => listUpcoming(company, 'equipment', device.id),
  });
  const save = useSubmit({
    mutationFn: () => moveDevice(company, device.id, roomId || null),
    onSuccess: (saved) => {
      onSaved(saved);
      dialog.current?.close();
    },
    onError: (error) => (isBooked(error) ? upcoming.refetch() : undefined),
  });

  const failed = [rooms, upcoming].find((query) => query.error);
  const total = upcoming.data?.total ?? 0;
  const isBlocked = total > 0 && !device.room;

  const onSubmit = (event: SyntheticEvent) => {
    event.preventDefault();
    save.submit();
  };

  return (
    <Dialog ref={dialog} title={`Nơi đặt của ${device.name}`} onClose={onClose}>
      <form onSubmit={onSubmit}>
        {failed?.error ? (
          <LoadFailed error={failed.error} onRetry={() => void failed.refetch()} />
        ) : !rooms.data || !upcoming.data ? (
          <Loading />
        ) : isBlocked ? (
          <UpcomingList
            upcoming={upcoming.data}
            kind="error"
            message={`Còn ${total} cuộc họp đã đặt thiết bị này nên chưa đổi nơi đặt được.`}
          />
        ) : (
          <>
            <SelectField
              label="Nơi đặt"
              value={roomId}
              onChange={(event) => {
                setRoomId(event.target.value);
                save.reset();
              }}
            >
              <option value="">Di động, không gắn phòng</option>
              {rooms.data
                .filter(({ id, status }) => status !== 'INACTIVE' || id === before)
                .map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
            </SelectField>
            {total > 0 && roomId !== before && (
              <UpcomingList
                upcoming={upcoming.data}
                kind="warning"
                message={`${total} cuộc họp ở ${device.room?.name ?? ''} sẽ không có thiết bị này.`}
              />
            )}
            {save.error && <Notice kind="error">{save.error.message}</Notice>}
          </>
        )}
        <div className={styles.actions}>
          {rooms.data && upcoming.data && !isBlocked && (
            <Button kind="primary" type="submit" sending={save.isSending}>
              Lưu
            </Button>
          )}
          <Button onClick={() => dialog.current?.close()}>Đóng</Button>
        </div>
      </form>
    </Dialog>
  );
}
