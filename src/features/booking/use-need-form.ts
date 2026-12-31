import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { useCompany } from '../../shared/company';
import { scheduleOn } from './booking-api';
import { dayAfter, minute, nowAtQuarter, onDay, useNeed, type Need } from './need';
import type { Period } from './time-picker';

const DAYS_AHEAD = 90;
export const TOO_FAR = `Chỉ đặt trước được tối đa ${DAYS_AHEAD} ngày.`;

/** What is needed while it is being changed: `saved` is in the address, `need` is on the screen. */
export function useNeedForm() {
  const [saved, save] = useNeed();
  const [preview, setPreview] = useState<Period | null>(null);
  const [invalidPeople, setInvalidPeople] = useState<string | null>(null);
  const [invalidDate, setInvalidDate] = useState<string | null>(null);
  const [now, setNow] = useState(nowAtQuarter);
  const checkTime = () => setNow(nowAtQuarter());
  useEffect(() => {
    const timer = setInterval(checkTime, 60000);
    return () => clearInterval(timer);
  }, []);
  const today = now.today.date;
  const need = { ...saved, ...preview };
  const date = invalidDate ?? need.date;
  const past = date === today ? minute(now.today.time) : 0;
  const isEarly = date !== '' && (date < today || minute(need.time) + 15 <= past);

  function change(patch: Partial<Need>) {
    checkTime();
    setPreview(null);
    if (patch.date !== undefined) {
      const bad = !patch.date || patch.date < today || patch.date > dayAfter(today, DAYS_AHEAD);
      setInvalidDate(bad ? patch.date : null);
      if (bad) return;
    }
    save(patch);
  }
  function setRaw(value: string) {
    if (!/^[1-9]\d{0,3}$/.test(value) || Number(value) > 1000) {
      setInvalidPeople(value);
      return;
    }
    setInvalidPeople(null);
    change({ people: Number(value) });
  }
  return {
    saved,
    need,
    preview,
    setPreview,
    change,
    /** Looks at the clock again: the page may have been open for a while. */
    checkTime,
    past,
    isEarly,
    isValid: invalidPeople === null && invalidDate === null && !isEarly,
    hasDate: invalidDate === null,
    fields: {
      need: { ...need, date },
      change,
      today,
      dateError: !date ? 'Chọn ngày.' : date > dayAfter(today, DAYS_AHEAD) ? TOO_FAR : undefined,
      raw: invalidPeople ?? String(need.people),
      setRaw,
      peopleError: invalidPeople !== null ? 'Nhập từ 1 đến 1000.' : undefined,
    },
  };
}

export const scheduleKey = ['rooms', 'schedule'] as const;

function useDay(date: string, enabled: boolean) {
  const { company } = useCompany();
  return useQuery({
    queryKey: [...scheduleKey, date],
    queryFn: () => scheduleOn(company, date),
    enabled,
    refetchInterval: 60000,
  });
}

/** When every room is taken on this day, and on the next one when that is needed too. */
export function useSchedule(
  date: string,
  enabled: boolean,
  needsNextDay: boolean,
  /** The meeting that is being moved. */
  moving?: string,
) {
  const day = useDay(date, enabled);
  const after = useDay(dayAfter(date), enabled && needsNextDay);
  const rooms = useMemo(
    () => onDay(date, day.data?.rooms ?? [], after.data?.rooms ?? [], moving),
    [date, day.data, after.data, moving],
  );
  return { day, after, rooms };
}
