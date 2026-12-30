import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type SyntheticEvent } from 'react';
import { useCompany } from '../../shared/company';
import { isTaken } from '../../shared/field-problem';
import { Button } from '../../shared/ui/button';
import { Dialog } from '../../shared/ui/dialog';
import { Field, SelectField } from '../../shared/ui/field';
import { Notice } from '../../shared/ui/notice';
import { LoadFailed, Loading } from '../../shared/ui/page';
import { useSubmit } from '../../shared/use-submit';
import { listAllRooms, roomsKey } from '../../shared/rooms-api';
import {
  addDevice,
  changeDevice,
  listTypes,
  typesKey,
  type Device,
  type DeviceChanges,
  type EquipmentType,
} from '../../shared/equipment-api';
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
  const { company } = useCompany();
  const types = useQuery({ queryKey: typesKey, queryFn: () => listTypes(company) });
  const rooms = useQuery({ queryKey: [...roomsKey, 'all'], queryFn: () => listAllRooms(company) });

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
  types?: EquipmentType[];
  rooms?: Choice[];
}

const noDetails = { brand: null, model: null, serialNumber: null };

function DeviceForm({ device, types = [], rooms = [], onSaved, onCancel }: DeviceFormProps) {
  const [typeId, setTypeId] = useState('');
  // Until somebody types a code, the field shows the free one for the chosen kind.
  const [typedCode, setTypedCode] = useState(device?.assetCode);
  const assetCode = typedCode ?? types.find(({ id }) => id === typeId)?.nextAssetCode ?? '';
  const [refusedCode, setRefusedCode] = useState('');
  const [name, setName] = useState(device?.name ?? '');
  const [roomId, setRoomId] = useState('');
  const before = device?.details ?? noDetails;
  const [brand, setBrand] = useState(before.brand ?? '');
  const [model, setModel] = useState(before.model ?? '');
  const [serialNumber, setSerialNumber] = useState(before.serialNumber ?? '');
  const client = useQueryClient();
  const { company } = useCompany();
  const [isChecked, setChecked] = useState(false);
  const typeInput = useRef<HTMLSelectElement>(null);
  const codeInput = useRef<HTMLInputElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const serialInput = useRef<HTMLInputElement>(null);

  const save = useSubmit({
    mutationFn: async (input: Required<DeviceChanges>) => {
      if (!device) return addDevice(company, { typeId, roomId: roomId || null, ...input });
      const { assetCode, name } = device;
      const changes = changedFields({ assetCode, name, ...before }, input);
      return Object.keys(changes).length > 0 ? changeDevice(company, device.id, changes) : device;
    },
    onSuccess: onSaved,
    onError: async (error, input) => {
      if (isTaken(error, 'serialNumber')) serialInput.current?.focus();
      if (!isTaken(error, 'assetCode')) return;
      codeInput.current?.focus();
      setRefusedCode(input.assetCode);
      await client.invalidateQueries({ queryKey: typesKey }); // brings the next free code
    },
  });
  const isCodeTaken = isTaken(save.error, 'assetCode');
  const isSerialTaken = isTaken(save.error, 'serialNumber');
  const forgetTakenSerial = () => {
    if (isSerialTaken) save.reset();
  };

  const onSubmit = (event: SyntheticEvent) => {
    event.preventDefault();
    setChecked(true);
    if (!device && !typeId) typeInput.current?.focus();
    else if (!assetCode.trim()) codeInput.current?.focus();
    else if (!name.trim()) nameInput.current?.focus();
    else {
      save.submit({
        assetCode: assetCode.trim(),
        name: name.trim(),
        brand: brand.trim() || null,
        model: model.trim() || null,
        serialNumber: serialNumber.trim() || null,
      });
    }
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
          setTypedCode(event.target.value);
          if (isCodeTaken) save.reset();
        }}
        error={
          isChecked && !assetCode.trim()
            ? 'Nhập mã tài sản.'
            : isCodeTaken
              ? assetCode.trim() === refusedCode
                ? 'Mã này đã được dùng. Nhập mã khác.'
                : `Mã ${refusedCode} vừa có người dùng. Đã đổi sang mã kế tiếp, hãy lưu lại.`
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
      <div className={styles.pair}>
        <Field
          label="Hãng (không bắt buộc)"
          autoComplete="off"
          maxLength={100}
          value={brand}
          onChange={(event) => {
            setBrand(event.target.value);
            forgetTakenSerial();
          }}
        />
        <Field
          label="Model (không bắt buộc)"
          autoComplete="off"
          maxLength={100}
          value={model}
          onChange={(event) => setModel(event.target.value)}
        />
      </div>
      <Field
        label="Số sê-ri (không bắt buộc)"
        autoComplete="off"
        maxLength={100}
        ref={serialInput}
        value={serialNumber}
        onChange={(event) => {
          setSerialNumber(event.target.value);
          forgetTakenSerial();
        }}
        error={isSerialTaken ? 'Thiết bị khác của hãng này đã có số sê-ri này.' : undefined}
      />
      {save.error && !isCodeTaken && !isSerialTaken && (
        <Notice kind="error">{save.error.message}</Notice>
      )}
      <div className={styles.actions}>
        <Button kind="primary" type="submit" sending={save.isSending}>
          {device ? 'Lưu' : 'Thêm thiết bị'}
        </Button>
        <Button onClick={onCancel}>Đóng</Button>
      </div>
    </form>
  );
}

/** Only what was edited, so that a change made meanwhile by someone else is not undone. */
const changedFields = (before: Required<DeviceChanges>, input: Required<DeviceChanges>) =>
  Object.fromEntries(
    Object.entries(input).filter(
      ([field, value]) => before[field as keyof DeviceChanges] !== value,
    ),
  ) as DeviceChanges;

const Options = ({ of }: { of: Choice[] }) =>
  of.map(({ id, name }) => (
    <option key={id} value={id}>
      {name}
    </option>
  ));
