import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useRef, useState, useSyncExternalStore } from 'react';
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
import { WeekGrid } from './week-grid';
import styles from './meetings.module.css';

const wide = matchMedia('(min-width: 901px)');
function onWidth(change: () => void) {
  wide.addEventListener('change', change);
  return () => wide.removeEventListener('change', change);
}

export function CalendarPage() {
  const { inCompany } = useCompany();
  const { user } = useSession();
  const [params, setParams] = useSearchParams();
  const isWide = useSyncExternalStore(onWidth, () => wide.matches);
  const { date: today, time } = toVietnam(useNow());
  const [open, setOpen] = useState<MyMeeting | null>(null);

  const thisWeek = mondayOf(today);
  const monday = mondayOf(z.iso.date().safeParse(params.get('week')).data ?? today);
  const sunday = dayAfter(monday, 6);
  const { data, error, refetch } = useMyMeetings(monday, sunday);
  const days = weekOf(monday, data?.items ?? []);
  const range = `${dayText(monday, today)} – ${dayText(sunday, today)}`;
  const show = (week: string) =>
    setParams(week === thisWeek ? {} : { week }, { preventScrollReset: true });

  return (
    <section>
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
          <WeekGrid
            key={monday}
            days={days}
            now={{ date: today, minutes: minute(time) }}
            onOpen={setOpen}
          />
        ) : (
          <DayList days={days} today={today} />
        )}
      </div>
      {open && <MeetingBox meeting={open} onClose={() => setOpen(null)} />}
    </section>
  );
}

function MeetingBox({ meeting, onClose }: { meeting: MyMeeting; onClose: () => void }) {
  const { inCompany } = useCompany();
  const dialog = useRef<HTMLDialogElement>(null);
  const { data, error, refetch } = useMeeting(meeting.id);
  return (
    <Dialog ref={dialog} title={meeting.title} onClose={onClose}>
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
        <ButtonLink kind="primary" to={inCompany(`/meetings/${meeting.id}`)}>
          Mở trang cuộc họp
        </ButtonLink>
        <Button onClick={() => dialog.current?.close()}>Đóng</Button>
      </div>
    </Dialog>
  );
}
