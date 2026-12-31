/** For example "1 giờ 5 phút". */
export function lengthText(minutes: number): string {
  const [hours, rest] = [Math.floor(minutes / 60), minutes % 60];
  return [hours > 0 && `${hours} giờ`, (rest > 0 || hours === 0) && `${rest} phút`]
    .filter(Boolean)
    .join(' ');
}

/** For example "Còn 1 giờ 5 phút", for how long it takes until a meeting starts. */
export function untilText(ms: number): string {
  const minutes = Math.ceil(ms / 60_000);
  return minutes <= 0 ? 'Đã tới giờ' : `Còn ${lengthText(minutes)}`;
}
