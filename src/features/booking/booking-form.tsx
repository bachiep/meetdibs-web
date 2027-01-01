import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, MapPin, Users } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type SyntheticEvent } from 'react';
import { flushSync } from 'react-dom';
import { useLocation } from 'react-router';
import { isNoAnswer } from '../../shared/api';
import { useCompany } from '../../shared/company';
import { equipmentKey, listTypes, typesKey } from '../../shared/equipment-api';
import { hasProblem } from '../../shared/field-problem';
import type { Room } from '../../shared/rooms-api';
import { Button, ButtonLink } from '../../shared/ui/button';
import { DeviceTiles } from '../../shared/ui/device-picture';
import { Field } from '../../shared/ui/field';
import { PageTitle } from '../../shared/ui/page';
import { skyAt } from '../../shared/ui/room-look';
import { useSubmit } from '../../shared/use-submit';
import { mayBook, useSession } from '../auth/session';
import { DeviceGuides } from '../rules/device-guides';
import { HouseRules } from '../rules/house-rules';
import type { BookState } from './best-room';
import {
  availabilityKey,
  bookRoom,
  changeMeeting,
  findRooms,
  freeDevices,
  isMeetingUrl,
  meetingsKey,
  myMeetings,
  periodOf,
  WRONG_LINK,
  type Meeting,
  type Person,
} from './booking-api';
import { BookingMessage } from './booking-message';
import { devicesFor, deviceText } from './devices';
import { EquipmentNeeds } from './equipment-needs';
import {
  asQuery,
  asSearch,
  clock,
  dayAfter,
  forgetNeed,
  hoursOf,
  minute,
  taken,
  type DayRoom,
  type Need,
} from './need';
import { DayField, PeopleField } from './need-fields';
import { DEVICE_GONE, problemOf } from './problem';
import { GuestPicker } from './guest-picker';
import { RoomHero } from './room-hero';
import { TimePicker } from './time-picker';
import { useRefresh } from './use-meeting';
import { TOO_FAR, useNeedForm, useSchedule } from './use-need-form';
import plain from './need.module.css';
import styles from './room-booking.module.css';

export interface Draft {
  /** One for each meeting: sending it again never makes a second one. */
  requestKey: string;
  title: string;
  link: string;
  guests: Person[];
  /** Sent, but the answer never came: the meeting may be there or not. */
  isUnsure: boolean;
}
export interface BookedMeeting {
  meeting: Meeting;
  isEarlier: boolean;
  people: number;
}

export function BookingForm({
  room: loaded,
  moving,
  draft,
  edit,
  onBooked,
}: {
  room: Room;
  /** The meeting that moves here; without it a new one is made. */
  moving: Meeting | undefined;
  draft: Draft;
  edit: (patch: Partial<Draft>) => void;
  onBooked: (booked: BookedMeeting) => void;
}) {
  const { company, inCompany } = useCompany();
  const { user } = useSession();
  const client = useQueryClient();
  const formElement = useRef<HTMLFormElement>(null);
  const messageElement = useRef<HTMLDivElement>(null);
  const form = useNeedForm();
  const { saved, need, preview, past } = form;
  const [isChecked, setChecked] = useState(false);
  const [areRulesOpen, setRulesOpen] = useState(false);
  const canBook = moving !== undefined || mayBook(user);
  const [firstVersion] = useState(moving?.version);
  const refresh = useRefresh();

  const start = minute(need.time);
  const crossesMidnight = start + need.minutes > 1440;
  const { day, after, rooms } = useSchedule(saved.date, form.hasDate, crossesMidnight, moving?.id);
  // The schedule is asked for again every minute, so it knows best what the room is like now.
  const room = rooms.find(({ id }) => id === loaded.id) ?? { ...loaded, busy: [] };
  const busyAt = taken(room, start, need.minutes);
  const isBusy = busyAt !== undefined;

  // Free when this time was chosen and taken now: somebody was faster.
  const chosen = `${need.date} ${need.time} ${need.minutes}`;
  const [seenFree, setSeenFree] = useState('');
  const isKnown = day.isSuccess && (!crossesMidnight || after.isSuccess);
  if (isKnown && !isBusy && seenFree !== chosen) setSeenFree(chosen);

  const period = periodOf(saved);
  const wants = need.equipment.length > 0;
  const types = useQuery({
    queryKey: typesKey,
    queryFn: () => listTypes(company),
    enabled: wants,
  });
  const free = useQuery({
    queryKey: [...equipmentKey, 'availability', period, moving?.id],
    queryFn: () => freeDevices(company, period, moving?.id),
    enabled: canBook && wants && form.isValid && !preview,
    refetchInterval: 60000,
  });
  const devices = devicesFor(room, need.equipment, types.data?.items ?? [], free.data?.types ?? []);
  const isEveryDeviceKnown = devices.length === need.equipment.length;
  const brought = devices.filter(({ extra }) => extra > 0);

  const request = useSubmit({
    mutationFn: async () => {
      const wanted = {
        roomId: room.id,
        ...period,
        expectedAttendees: saved.people,
        equipment: brought.map(({ typeId, extra }) => ({ typeId, count: extra })),
      };
      const result = moving
        ? {
            meeting: await changeMeeting(company, moving.id, {
              version: moving.version,
              ...wanted,
            }),
            isEarlier: false,
          }
        : await bookRoom(company, {
            requestKey: draft.requestKey,
            title: draft.title.trim(),
            meetingUrl: draft.link.trim() || null,
            inviteeIds: draft.guests.map(({ id }) => id),
            ...wanted,
          });
      return { ...result, people: saved.people };
    },
    onSuccess: (result) => {
      if (!moving) forgetNeed(client);
      onBooked(result);
      void refresh(result.meeting);
    },
    onError: async (error) => {
      edit({ isUnsure: isNoAnswer(error) });
      // Wait for it, so that the reason and the schedule change together.
      if (!isNoAnswer(error)) await refresh();
    },
  });
  const busy = !isBusy ? 'no' : seenFree === chosen ? 'justNow' : 'yes';
  const problem =
    problemOf(room, need.people, devices, busy) ??
    (types.data && !isEveryDeviceKnown ? DEVICE_GONE : null);
  const asked = asSearch(saved);
  const others = useQuery({
    queryKey: [...availabilityKey, asked],
    queryFn: () => findRooms(company, asked),
    enabled: canBook && problem !== null && form.isValid && !preview,
  });

  const lastDay = crossesMidnight ? dayAfter(saved.date) : saved.date;
  const mine = useQuery({
    queryKey: [...meetingsKey, saved.date, lastDay],
    queryFn: () => myMeetings(company, saved.date, lastDay),
    enabled: canBook && form.hasDate && (!moving || moving.organizer.id === user?.id),
  });
  const clash = mine.data?.items.find(
    ({ id, state, myResponse, startAt, endAt }) =>
      id !== moving?.id &&
      state !== 'CANCELLED' &&
      myResponse !== 'DECLINED' &&
      Date.parse(startAt) < Date.parse(period.endAt) &&
      Date.parse(endAt) > Date.parse(period.startAt),
  );

  const { error } = request;
  // Checking again is about a meeting that may be there already, so it is never too late for that.
  const timeError =
    (form.isEarly && !draft.isUnsure) || hasProblem(error, 'startAt', 'IN_PAST')
      ? 'Giờ này đã qua.'
      : undefined;
  const dateError =
    form.fields.dateError ?? (hasProblem(error, 'startAt', 'TOO_FAR') ? TOO_FAR : undefined);
  const isTitleMissing = !moving && isChecked && !draft.title.trim();
  const isLinkWrong = isChecked && draft.link.trim() !== '' && !isMeetingUrl(draft.link.trim());

  const toFirstError = () =>
    formElement.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus();
  useEffect(() => {
    if (!error) return;
    // The button is always in sight, the reason above it may not be.
    messageElement.current?.scrollIntoView({ block: 'nearest' });
    toFirstError();
  }, [error]);

  // Came here to book, so start with what to write. It is after the title takes the focus.
  const state = useLocation().state as BookState | null;
  const [startsInForm] = useState(state?.toForm === true);
  useLayoutEffect(() => {
    if (startsInForm) formElement.current?.querySelector<HTMLElement>('[name=title]')?.focus();
  }, [startsInForm]);

  function onSubmit(event: SyntheticEvent) {
    event.preventDefault();
    if (!canBook) return;
    flushSync(() => {
      setChecked(true);
      form.checkTime();
    });
    if (formElement.current?.querySelector('[aria-invalid=true]')) toFirstError();
    else request.submit();
  }

  /** What was refused is no longer what is asked for. */
  function forget() {
    if (!request.isSending) request.reset();
  }
  function change(patch: Partial<Need>) {
    forget();
    form.change(patch);
  }
  const fields = {
    ...form.fields,
    change,
    setRaw: (value: string) => {
      forget();
      form.fields.setRaw(value);
    },
    dateError,
  };

  const label = request.isSending
    ? moving
      ? 'Đang đổi…'
      : 'Đang đặt…'
    : draft.isUnsure
      ? 'Kiểm tra lại'
      : (problem?.button ?? `${moving ? 'Đổi sang' : 'Đặt'} ${hoursOf(need)}`);

  return (
    <section data-board>
      <ButtonLink to={inCompany(`/book?${asQuery(saved)}`)}>
        <ArrowLeft />
        Tất cả phòng
      </ButtonLink>
      <div className={styles.columns}>
        <RoomHero
          room={room}
          brought={brought.map(({ name }) => name)}
          people={need.people}
          sky={skyAt(need.time)}
          lit={problem === null && !form.isEarly}
        >
          <header className={styles.head}>
            <PageTitle>{room.name}</PageTitle>
            <div className={styles.about}>
              {room.location !== null && (
                <span>
                  <MapPin />
                  {room.location}
                </span>
              )}
              <span>
                <Users />
                {room.capacity} chỗ
              </span>
            </div>
          </header>
        </RoomHero>
        <form
          ref={formElement}
          className={`${styles.card} ${styles.side} ${styles.form}`}
          onSubmit={onSubmit}
          noValidate
        >
          <div className={`${plain.plain} ${styles.block}`}>
            <DayField {...fields} />
            {dateError && <p id="dateError">{dateError}</p>}
            <TimePicker
              need={need}
              room={form.hasDate ? room : undefined}
              past={past}
              error={timeError}
              onChange={form.setPreview}
              onDone={change}
            />
            {day.data ? (
              <BusyTimes busy={room.busy.filter((time) => time.start < 1440)} />
            ) : (
              day.error && (
                <p className={styles.failed}>
                  Chưa tải được lịch phòng.{' '}
                  <button type="button" onClick={() => void day.refetch()}>
                    Thử lại
                  </button>
                </p>
              )
            )}
          </div>

          {canBook ? (
            <>
              {!moving && (
                <Field
                  label="Nội dung họp"
                  name="title"
                  autoComplete="off"
                  maxLength={200}
                  value={draft.title}
                  onChange={(event) => edit({ title: event.target.value })}
                  error={isTitleMissing ? 'Nhập nội dung họp.' : undefined}
                />
              )}
              <div className={`${plain.plain} ${styles.needs}`}>
                <PeopleField {...fields} />
                {fields.peopleError && <p id="peopleError">{fields.peopleError}</p>}
                <h2>Thiết bị cần có</h2>
                <EquipmentNeeds
                  value={need.equipment}
                  onChange={(equipment) => change({ equipment })}
                />
                {devices.length > 0 && (
                  <ul className={styles.devices} aria-live="polite">
                    {devices.map((device) => (
                      <li key={device.typeId}>{deviceText(device)}</li>
                    ))}
                  </ul>
                )}
              </div>
              {!moving && (
                <div className={styles.needs}>
                  <h2>Người dự</h2>
                  <GuestPicker
                    chosen={draft.guests}
                    onChange={(guests) => {
                      forget();
                      edit({ guests });
                      // Everybody invited, and who invites them, needs a seat.
                      if (guests.length + 1 > need.people) change({ people: guests.length + 1 });
                    }}
                    without={user ? [user.id] : []}
                  />
                </div>
              )}
              {!moving && (
                <Field
                  label="Link họp online, nếu có người dự từ xa"
                  type="url"
                  autoComplete="off"
                  placeholder="https://"
                  maxLength={2048}
                  value={draft.link}
                  onChange={(event) => edit({ link: event.target.value })}
                  error={isLinkWrong ? WRONG_LINK : undefined}
                />
              )}
              <div ref={messageElement} className={styles.message}>
                <BookingMessage
                  moving={moving}
                  isStale={moving?.version !== firstVersion}
                  isUnsure={draft.isUnsure}
                  problem={problem}
                  busyAt={busyAt}
                  isFree={isKnown && form.isValid}
                  others={others.data?.rooms.filter(({ id }) => id !== room.id).slice(0, 3)}
                  query={asQuery(saved).toString()}
                  error={timeError || dateError ? null : error}
                  clash={clash}
                />
              </div>
              <div className={styles.bar}>
                <Button
                  kind="lamp"
                  type="submit"
                  sending={request.isSending}
                  disabled={
                    !request.isSending &&
                    (!isEveryDeviceKnown || (problem !== null && !draft.isUnsure))
                  }
                >
                  {label}
                </Button>
              </div>
            </>
          ) : (
            <p className={styles.readOnly}>
              <strong>Bạn chỉ xem được lịch phòng</strong>
              Tài khoản này chưa có quyền đặt. Liên hệ quản trị viên nếu bạn cần.
            </p>
          )}
        </form>
        <div className={`${styles.card} ${styles.inside}`}>
          {room.equipment.length > 0 && (
            <>
              <h2>Có sẵn trong phòng</h2>
              <DeviceTiles items={room.equipment} />
            </>
          )}
          <details className={styles.rules} onToggle={(e) => setRulesOpen(e.currentTarget.open)}>
            <summary>Xem nội quy và hướng dẫn</summary>
            {areRulesOpen && (
              <>
                <DeviceGuides types={room.equipment.map(({ type }) => type)} />
                <HouseRules />
              </>
            )}
          </details>
        </div>
      </div>
    </section>
  );
}

/** When the room is taken that day. Whose meetings they are is not for everybody to know. */
function BusyTimes({ busy }: { busy: DayRoom['busy'] }) {
  if (busy.length === 0) return <p className={styles.quiet}>Chưa có ai đặt ngày này.</p>;
  return (
    <div className={styles.busy}>
      <span id="busy">Đã có người đặt</span>
      <ul aria-labelledby="busy">
        {busy.map(({ start, end }) => (
          <li key={start}>
            {clock(Math.max(start, 0))}–{clock(end)}
          </li>
        ))}
      </ul>
    </div>
  );
}
