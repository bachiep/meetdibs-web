import { fromVietnam } from '../../shared/time';
import type { MyMeeting } from '../booking/booking-api';
import { dayAfter } from '../booking/need';

const DAY = 1440;
/** A shorter meeting is drawn as long as this, or nobody could hit it. */
const SHORTEST = 30;

/** The part of a meeting that falls on one day, in minutes from the start of that day. */
export interface Piece {
  meeting: MyMeeting;
  from: number;
  to: number;
  /** Where it ends as drawn. */
  bottom: number;
  /** Which of the `lanes` next to each other it takes, when meetings overlap. */
  lane: number;
  lanes: number;
}
export interface Day {
  date: string;
  pieces: Piece[];
}

export const mondayOf = (date: string) => dayAfter(date, -((new Date(date).getUTCDay() + 6) % 7));

/** The meetings come in the order they start. */
export function piecesOn(date: string, meetings: MyMeeting[]): Piece[] {
  const zero = fromVietnam(date, '00:00').getTime();
  const minutes = (moment: string) => Math.floor((Date.parse(moment) - zero) / 60_000);
  const pieces: Piece[] = [];
  let group: Piece[] = [];
  for (const meeting of meetings) {
    const from = Math.max(0, minutes(meeting.startAt));
    const to = Math.min(DAY, minutes(meeting.endAt));
    if (from >= to) continue;
    if (group.every((other) => other.bottom <= from)) group = [];
    let lane = 0;
    while (group.some((other) => other.lane === lane && other.bottom > from)) lane++;
    const piece = { meeting, from, to, bottom: Math.max(to, from + SHORTEST), lane, lanes: 1 };
    group.push(piece);
    pieces.push(piece);
    const lanes = Math.max(...group.map((one) => one.lane)) + 1;
    for (const one of group) one.lanes = lanes;
  }
  return pieces;
}

export const weekOf = (monday: string, meetings: MyMeeting[]): Day[] =>
  Array.from({ length: 7 }, (_, i) => {
    const date = dayAfter(monday, i);
    return { date, pieces: piecesOn(date, meetings) };
  });

/** For example "30/12", with the year when that is not the one of `today`. */
export function dayText(date: string, today: string): string {
  const [year, month, day] = date.split('-');
  return `${day}/${month}` + (year === today.slice(0, 4) ? '' : `/${year}`);
}
