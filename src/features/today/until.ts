import { lengthText } from '../../shared/time';

/** For example "Còn 1 giờ 5 phút", for how long it takes until a meeting starts. */
export function untilText(ms: number): string {
  const minutes = Math.ceil(ms / 60_000);
  return minutes <= 0 ? 'Đã tới giờ' : `Còn ${lengthText(minutes)}`;
}
