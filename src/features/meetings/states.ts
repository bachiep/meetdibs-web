import type { MyMeeting } from '../booking/booking-api';

type State = MyMeeting['state'];

const names: Record<State, string> = {
  CANCELLED: 'Đã hủy',
  NO_SHOW: 'Không đến',
  ENDED: 'Đã kết thúc',
  IN_PROGRESS: 'Đang họp',
  CHECKED_IN: 'Đã nhận phòng',
  AWAITING_CHECK_IN: 'Chờ nhận phòng',
  UPCOMING: 'Sắp diễn ra',
};

export const isOver = (state: State) => ['CANCELLED', 'NO_SHOW', 'ENDED'].includes(state);

type Facts = Pick<MyMeeting, 'state' | 'myResponse'>;

/** Not going to it: declined, or it does not take place. */
export const isOff = ({ state, myResponse }: Facts) =>
  state === 'CANCELLED' || state === 'NO_SHOW' || myResponse === 'DECLINED';

export const stateText = ({ state, myResponse }: Facts) =>
  myResponse === 'DECLINED' && !isOver(state) ? 'Đã từ chối' : names[state];

/** How it looks in a list or in the week. The words say the same. */
export const lookOf = (meeting: Facts) =>
  isOff(meeting) ? 'off' : isOver(meeting.state) ? 'over' : undefined;
