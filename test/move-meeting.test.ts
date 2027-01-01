import { afterEach, expect, test, vi } from 'vitest';
import { changeMeeting, type Meeting } from '../src/features/booking/booking-api';
import { asQuery, needOf, onDay } from '../src/features/booking/need';

const id = (n: number) => `00000000-0000-7000-8000-${String(n).padStart(12, '0')}`;
const WEBCAM = id(9);
const webcam = (assetCode: string) => ({
  typeId: WEBCAM,
  type: 'Webcam',
  assetCode,
  name: 'Webcam',
});
const meeting: Meeting = {
  id: id(1),
  title: 'M1',
  description: null,
  meetingUrl: null,
  startAt: '2027-01-12T02:00:00.000Z',
  endAt: '2027-01-12T03:30:00.000Z',
  state: 'UPCOMING',
  room: { id: id(2), name: 'Hoa Mai', location: null },
  organizer: { id: id(3), fullName: 'Bình' },
  myResponse: null,
  expectedAttendees: 6,
  equipment: [webcam('W1')],
  participants: [],
  version: 1,
  checkIn: {
    opensAt: '2027-01-12T01:50:00.000Z',
    deadline: '2027-01-12T02:15:00.000Z',
    checkedInAt: null,
    checkedOutAt: null,
    releasedAt: null,
  },
};

test('TC-4-27 moving starts from what the meeting has, in the address', () => {
  expect(asQuery(needOf(meeting, undefined)).toString()).toBe(
    `date=2027-01-12&time=09%3A00&minutes=90&people=6&equipment=${WEBCAM}%3A1&meeting=${id(1)}`,
  );
});

test('TC-4-27 a device that was added to one in the room asks for both', () => {
  const room = { equipment: [{ type: 'Webcam', count: 1 }] };
  expect(needOf(meeting, room).equipment).toEqual([{ typeId: WEBCAM, count: 2 }]);
});

test('TC-4-27 the meeting that moves does not take its own room', () => {
  const room = {
    ...{ id: id(2), name: 'Hoa Mai', location: null, capacity: 8, description: null },
    status: 'ACTIVE' as const,
    equipment: [],
    busy: [
      { startAt: meeting.startAt, endAt: meeting.endAt, meeting: { id: meeting.id } },
      { startAt: '2027-01-12T04:00:00.000Z', endAt: '2027-01-12T05:00:00.000Z', meeting: null },
    ],
  };
  const busy = (moving?: string) => onDay('2027-01-12', [room], [], moving)[0]!.busy;
  expect(busy()).toHaveLength(2);
  expect(busy(meeting.id)).toEqual([{ start: 660, end: 720 }]);
});

const answer = (status: number, body: object) => new Response(JSON.stringify(body), { status });
const refused = () =>
  answer(409, { code: 'MEETING_CHANGED', message: 'Đã sửa', details: {}, requestId: 'r' });
afterEach(() => vi.unstubAllGlobals());

test.each([
  ['what was asked for is there', { title: 'Mới' }, true],
  ['the same devices are there', { equipment: [{ typeId: WEBCAM, count: 1 }] }, true],
  ['it has something else', { title: 'Khác' }, false],
  ['it has fewer devices', { equipment: [{ typeId: WEBCAM, count: 2 }] }, false],
  ['it is in another room', { roomId: id(7) }, false],
])('TC-4-31 AC-US17-03 sent again after a lost answer: %s', async (_, changes, isSaved) => {
  const latest = { ...meeting, title: 'Mới', version: 2 };
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValueOnce(refused()).mockResolvedValueOnce(answer(200, latest)),
  );
  const saving = changeMeeting('company', meeting.id, { version: 1, ...changes });
  if (isSaved) expect(await saving).toEqual(latest);
  else await expect(saving).rejects.toMatchObject({ code: 'MEETING_CHANGED' });
});
