import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type SyntheticEvent } from 'react';
import { useNavigate } from 'react-router';
import { useCompany } from '../../shared/company';
import { isTaken } from '../../shared/field-problem';
import { Button, ButtonLink } from '../../shared/ui/button';
import { Field, LongField } from '../../shared/ui/field';
import { Notice } from '../../shared/ui/notice';
import { PageTitle } from '../../shared/ui/page';
import { useSubmit } from '../../shared/use-submit';
import { listTooLarge, type Upcoming } from '../upcoming/upcoming-api';
import { UpcomingList } from '../upcoming/upcoming-list';
import {
  addRoom,
  changeRoom,
  roomKey,
  roomsKey,
  type Room,
  type RoomInput,
} from '../../shared/rooms-api';
import styles from './rooms.module.css';
import { WithRoom } from '../../shared/with-room';

export const NewRoomPage = () => <RoomForm />;

export const EditRoomPage = () => (
  <WithRoom>{(room) => <RoomForm key={room.id} room={room} />}</WithRoom>
);

const isSeatCount = (text: string) =>
  /^\d{1,4}$/.test(text) && Number(text) >= 1 && Number(text) <= 1000;

function RoomForm({ room }: { room?: Room }) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const { company, inCompany } = useCompany();
  // As it was when the form opened: a later refresh must not change what counts as edited.
  const [before] = useState(room);
  const [name, setName] = useState(room?.name ?? '');
  const [capacity, setCapacity] = useState(room ? String(room.capacity) : '');
  const [location, setLocation] = useState(room?.location ?? '');
  const [description, setDescription] = useState(room?.description ?? '');
  const [isChecked, setChecked] = useState(false);
  const [tooLarge, setTooLarge] = useState<{ capacity: number; upcoming: Upcoming } | null>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const capacityInput = useRef<HTMLInputElement>(null);

  const save = useSubmit({
    mutationFn: async (input: RoomInput) => {
      if (!before) return addRoom(company, input);
      const { capacity } = input;
      if (capacity < before.capacity && tooLarge?.capacity !== capacity) {
        const upcoming = await listTooLarge(company, before.id, capacity);
        if (upcoming.total > 0) {
          setTooLarge({ capacity, upcoming });
          return null; // asks first; saving again goes through
        }
      }
      const changes = changedFields(before, input);
      return Object.keys(changes).length > 0 ? changeRoom(company, before.id, changes) : before;
    },
    onSuccess: async (saved) => {
      if (!saved) return;
      client.setQueryData(roomKey(saved.id), saved);
      await navigate(inCompany(`/rooms/${saved.id}`), { replace: true, state: { isSaved: true } });
      await client.invalidateQueries({ queryKey: roomsKey });
    },
    onError: (error) => {
      if (isTaken(error, 'name')) nameInput.current?.focus();
    },
  });

  const warning = tooLarge?.capacity === Number(capacity) ? tooLarge : null;
  const cancelPath = inCompany(room ? `/rooms/${room.id}` : '/rooms');
  const nameError =
    isChecked && !name.trim()
      ? 'Nhập tên phòng.'
      : isTaken(save.error, 'name')
        ? 'Tên này đã được dùng. Chọn tên khác.'
        : undefined;

  const onSubmit = (event: SyntheticEvent) => {
    event.preventDefault();
    setChecked(true);
    if (!name.trim()) nameInput.current?.focus();
    else if (!isSeatCount(capacity.trim())) capacityInput.current?.focus();
    else {
      save.submit({
        name: name.trim(),
        capacity: Number(capacity),
        location: location.trim() || null,
        description: description.trim() || null,
      });
    }
  };

  return (
    <section className={styles.room}>
      <PageTitle>{before ? `Sửa phòng ${before.name}` : 'Thêm phòng'}</PageTitle>
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        <Field
          label="Tên phòng"
          autoComplete="off"
          maxLength={100}
          ref={nameInput}
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            if (isTaken(save.error, 'name')) save.reset();
          }}
          error={nameError}
        />
        <Field
          label="Sức chứa (người)"
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          ref={capacityInput}
          value={capacity}
          onChange={(event) => setCapacity(event.target.value)}
          error={isChecked && !isSeatCount(capacity.trim()) ? 'Nhập số từ 1 đến 1000.' : undefined}
        />
        <Field
          label="Vị trí (không bắt buộc)"
          autoComplete="off"
          maxLength={200}
          value={location}
          onChange={(event) => setLocation(event.target.value)}
        />
        <LongField
          label="Mô tả (không bắt buộc)"
          rows={4}
          maxLength={1000}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
        {save.error && !isTaken(save.error, 'name') && (
          <Notice kind="error">{save.error.message}</Notice>
        )}
        {warning && (
          <UpcomingList
            upcoming={warning.upcoming}
            kind="warning"
            message={`${warning.upcoming.total} cuộc họp đã đặt có nhiều người hơn ${warning.capacity} chỗ. Lưu thì các cuộc họp này vẫn giữ nguyên.`}
          />
        )}
        <div className={styles.actions}>
          <Button kind="primary" type="submit" sending={save.isSending}>
            {warning ? 'Vẫn lưu' : before ? 'Lưu' : 'Thêm phòng'}
          </Button>
          <ButtonLink to={cancelPath}>Hủy</ButtonLink>
        </div>
      </form>
    </section>
  );
}

/** Only what was edited, so that a change made meanwhile by someone else is not undone. */
function changedFields(before: Room, input: RoomInput): Partial<RoomInput> {
  return Object.fromEntries(
    Object.entries(input).filter(([field, value]) => before[field as keyof RoomInput] !== value),
  );
}
