import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import {
  useCallback,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { useSearchParams } from 'react-router';
import { z } from 'zod';
import { useCompany } from '../../shared/company';
import { toVietnam } from '../../shared/time';
import { useNow } from '../../shared/use-now';
import { Button, ButtonLink } from '../../shared/ui/button';
import { Dialog } from '../../shared/ui/dialog';
import { LoadFailed, Loading, PageHead, PageState } from '../../shared/ui/page';
import { mayBook, useSession } from '../auth/session';
import type { MyMeeting } from '../booking/booking-api';
import { useMeeting } from '../booking/use-meeting';
import { dayAfter, minute } from '../booking/need';
import { DayList } from './day-list';
import { MeetingRoom, MeetingSummary } from './meeting-summary';
import { useMyMeetings } from './use-meetings';
import { dayText, mondayOf, weekOf } from './week';
import { isOff, isOver } from './states';
import { WeekGrid, type WeekGridProps } from './week-grid';
import styles from './meetings.module.css';

/** Wide enough for the seven days, and for a meeting beside them. */
const WEEK = '(min-width: 901px)';
const ROOMY = '(min-width: 1180px)';
function useMedia(query: string) {
  const media = useMemo(() => matchMedia(query), [query]);
  const follow = useCallback(
    (change: () => void) => {
      media.addEventListener('change', change);
      return () => media.removeEventListener('change', change);
    },
    [media],
  );
  return useSyncExternalStore(follow, () => media.matches);
}

export function CalendarPage() {
  const { inCompany } = useCompany();
  const { user } = useSession();
  const [params, setParams] = useSearchParams();
  const isWide = useMedia(WEEK);
  const { date: today, time } = toVietnam(useNow());

  const thisWeek = mondayOf(today);
  const monday = mondayOf(z.iso.date().safeParse(params.get('week')).data ?? today);
  const sunday = dayAfter(monday, 6);
  const { data, error, refetch } = useMyMeetings(monday, sunday);
  const days = weekOf(monday, data?.items ?? []);
  const range = `${dayText(monday, today)} – ${dayText(sunday, today)}`;
  const show = (week: string) =>
    setParams(week === thisWeek ? {} : { week }, { preventScrollReset: true });

  return (
    <section data-board>
      <PageHead title="Lịch của tôi" note={monday === thisWeek ? `Tuần này, ${range}` : range}>
        <Button kind="icon" aria-label="Tuần trước" onClick={() => show(dayAfter(monday, -7))}>
          <ChevronLeft />
        </Button>
        <Button onClick={() => show(thisWeek)}>Tuần này</Button>
        <Button kind="icon" aria-label="Tuần sau" onClick={() => show(dayAfter(monday, 7))}>
          <ChevronRight />
        </Button>
        {mayBook(user) && isWide && (
          <ButtonLink kind="lamp" to={inCompany('/book')}>
            <Plus />
            Đặt phòng
          </ButtonLink>
        )}
      </PageHead>
      <div className={styles.calendar}>
        {!data ? (
          error ? (
            <LoadFailed error={error} onRetry={() => void refetch()} />
          ) : (
            <Loading />
          )
        ) : data.items.length === 0 ? (
          <PageState picture="free">
            <h2>Tuần này chưa có cuộc họp</h2>
            <p>Cuộc họp bạn đặt hoặc được mời sẽ hiện ở đây.</p>
            {mayBook(user) && (
              <ButtonLink kind="primary" to={inCompany('/book')}>
                Đặt phòng
              </ButtonLink>
            )}
          </PageState>
        ) : isWide ? (
          <Week
            key={monday}
            meetings={data.items}
            days={days}
            now={{ date: today, minutes: minute(time) }}
          />
        ) : (
          <DayList days={days} today={today} />
        )}
      </div>
    </section>
  );
}

/** The seven days, with one meeting beside them, or in a box when there is no place for it. */
function Week({
  meetings,
  ...week
}: { meetings: MyMeeting[] } & Pick<WeekGridProps, 'days' | 'now'>) {
  const isRoomy = useMedia(ROOMY);
  const [open, setOpen] = useState<MyMeeting | null>(null);
  // Chosen once: the reader keeps what is open, also when it is cancelled meanwhile.
  const [chosen, setChosen] = useState(
    () => meetings.find((meeting) => !isOff(meeting) && !isOver(meeting.state))?.id,
  );
  const shown = meetings.find(({ id }) => id === chosen);
  return (
    <div className={styles.wide}>
      <div className={styles.board}>
        <WeekGrid
          {...week}
          chosen={isRoomy ? (chosen ?? '') : undefined}
          onChoose={(meeting) => {
            setChosen(meeting.id);
            if (!isRoomy) setOpen(meeting);
          }}
        />
        <p className={styles.legend}>Màu của mỗi ô là màu của phòng họp.</p>
      </div>
      {isRoomy ? (
        <aside className={styles.board} aria-label="Chi tiết cuộc họp">
          {shown ? (
            <>
              {/* One element for every meeting, so that a change is read out. */}
              <h2 aria-live="polite">{shown.title}</h2>
              <Details key={shown.id} id={shown.id} />
            </>
          ) : (
            <p className={styles.quiet}>Chọn một cuộc họp để xem chi tiết.</p>
          )}
        </aside>
      ) : (
        open && <MeetingBox meeting={open} onClose={() => setOpen(null)} />
      )}
    </div>
  );
}

function Details({ id, children }: { id: string; children?: ReactNode }) {
  const { inCompany } = useCompany();
  const { data, error, refetch } = useMeeting(id);
  return (
    <>
      {data ? (
        <>
          <MeetingRoom meeting={data} />
          <MeetingSummary meeting={data} />
        </>
      ) : error ? (
        <LoadFailed error={error} onRetry={() => void refetch()} />
      ) : (
        <Loading />
      )}
      <div className={styles.actions}>
        <ButtonLink kind="primary" to={inCompany(`/meetings/${id}`)}>
          Mở trang cuộc họp
        </ButtonLink>
        {children}
      </div>
    </>
  );
}

function MeetingBox({ meeting, onClose }: { meeting: MyMeeting; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <Dialog ref={dialog} title={meeting.title} onClose={onClose}>
      <Details id={meeting.id}>
        <Button onClick={() => dialog.current?.close()}>Đóng</Button>
      </Details>
    </Dialog>
  );
}
