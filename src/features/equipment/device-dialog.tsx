import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type SyntheticEvent } from 'react';
import { isTaken } from '../../shared/field-problem';
import { Button } from '../../shared/ui/button';
import { Dialog } from '../../shared/ui/dialog';
import { Field, SelectField } from '../../shared/ui/field';
import { Notice } from '../../shared/ui/notice';
import { LoadFailed, Loading } from '../../shared/ui/page';
import { useSubmit } from '../../shared/use-submit';
import { listAllRooms, roomsKey } from '../rooms/rooms-api';
import { addDevice, changeDevice, equipmentKey, listTypes, type Device } from './equipment-api';
import styles from './equipment.module.css';

interface DeviceDialogProps {
  /** Left out when adding a new one. */
  device?: Device | undefined;
  onSaved: (device: Device) => void;
  onClose: () => void;
}

export function DeviceDialog({ device, onSaved, onClose }: DeviceDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  const form = {
    onSaved: (saved: Device) => {
      onSaved(saved);
      close();
    },
    onCancel: close,
  };
  return (
    <Dialog ref={dialog} title={device ? 'Sửa thiết bị' : 'Thêm thiết bị'} onClose={onClose}>
      {device ? <DeviceForm device={device} {...form} /> : <NewDeviceForm {...form} />}
    </Dialog>
  );
}

interface FormProps {
  onSaved: (device: Device) => void;
  onCancel: () => void;
}
interface Choice {
  id: string;
  name: string;
}

function NewDeviceForm(props: FormProps) {
  const types = useQuery({ queryKey: [...equipmentKey, 'types'], queryFn: listTypes });
  const rooms = useQuery({ queryKey: [...roomsKey, 'all'], queryFn: listAllRooms });

  if (types.data && rooms.data) {
    const open = rooms.data.filter(({ status }) => status !== 'INACTIVE');
    return <DeviceForm types={types.data.items} rooms={open} {...props} />;
  }
  const failed = [types, rooms].find((query) => query.error);
  return (
    <>
      {failed?.error ? (
        <LoadFailed error={failed.error} onRetry={() => void failed.refetch()} />
      ) : (
        <Loading />
      )}
      <Button onClick={props.onCancel}>Đóng</Button>
    </>
  );
}

interface DeviceFormProps extends FormProps {
  device?: Device;
  /** What to choose from when adding. Kind and room of a saved device are not changed here. */
  types?: Choice[];
  rooms?: Choice[];
}

function DeviceForm({ device, types = [], rooms = [], onSaved, onCancel }: DeviceFormProps) {
  const client = useQueryClient();
  const [typeId, setTypeId] = useState('');
  const [assetCode, setAssetCode] = useState(device?.assetCode ?? '');
  const [name, setName] = useState(device?.name ?? '');
  const [roomId, setRoomId] = useState('');
  const [isChecked, setChecked] = useState(false);
  const typeInput = useRef<HTMLSelectElement>(null);
  const codeInput = useRef<HTMLInputElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);

  const save = useSubmit({
    mutationFn: async (input: { assetCode: string; name: string }) => {
      if (!device) return addDevice({ typeId, roomId: roomId || null, ...input });
      // Only what was edited, so that a change made meanwhile by someone else is not undone.
      const changes = {
        ...(input.assetCode !== device.assetCode && { assetCode: input.assetCode }),
        ...(input.name !== device.name && { name: input.name }),
      };
      return Object.keys(changes).length > 0 ? changeDevice(device.id, changes) : device;
    },
    onSuccess: async (saved) => {
      onSaved(saved);
      await client.invalidateQueries({ queryKey: equipmentKey });
      await client.invalidateQueries({ queryKey: roomsKey }); // rooms list what is built in
    },
    onError: (error) => {
      if (isTaken(error, 'assetCode')) codeInput.current?.focus();
    },
  });
  const isCodeTaken = isTaken(save.error, 'assetCode');

  const onSubmit = (event: SyntheticEvent) => {
    event.preventDefault();
    setChecked(true);
    if (!device && !typeId) typeInput.current?.focus();
    else if (!assetCode.trim()) codeInput.current?.focus();
    else if (!name.trim()) nameInput.current?.focus();
    else save.submit({ assetCode: assetCode.trim(), name: name.trim() });
  };

  return (
    <form onSubmit={onSubmit} noValidate>
      {!device && (
        <SelectField
          label="Loại thiết bị"
          ref={typeInput}
          value={typeId}
          onChange={(event) => setTypeId(event.target.value)}
          error={isChecked && !typeId ? 'Chọn loại thiết bị.' : undefined}
        >
          <option value="">Chọn loại</option>
          <Options of={types} />
        </SelectField>
      )}
      <Field
        label="Mã tài sản"
        autoComplete="off"
        maxLength={50}
        ref={codeInput}
        value={assetCode}
        onChange={(event) => {
          setAssetCode(event.target.value);
          if (isCodeTaken) save.reset();
        }}
        error={
          isChecked && !assetCode.trim()
            ? 'Nhập mã tài sản.'
            : isCodeTaken
              ? 'Mã này đã được dùng. Nhập mã khác.'
              : undefined
        }
      />
      <Field
        label="Tên thiết bị"
        autoComplete="off"
        maxLength={100}
        ref={nameInput}
        value={name}
        onChange={(event) => setName(event.target.value)}
        error={isChecked && !name.trim() ? 'Nhập tên thiết bị.' : undefined}
      />
      {!device && (
        <SelectField
          label="Nơi đặt"
          value={roomId}
          onChange={(event) => setRoomId(event.target.value)}
        >
          <option value="">Di động, không gắn phòng</option>
          <Options of={rooms} />
        </SelectField>
      )}
      {save.error && !isCodeTaken && <Notice kind="error">{save.error.message}</Notice>}
      <div className={styles.actions}>
        <Button kind="primary" type="submit" sending={save.isSending}>
          {device ? 'Lưu' : 'Thêm thiết bị'}
        </Button>
        <Button onClick={onCancel}>Đóng</Button>
      </div>
    </form>
  );
}

const Options = ({ of }: { of: Choice[] }) =>
  of.map(({ id, name }) => (
    <option key={id} value={id}>
      {name}
    </option>
  ));
