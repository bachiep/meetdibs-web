/** For example "Còn 1 giờ 5 phút", for how long it takes until a meeting starts. */
export function untilText(ms: number): string {
  const minutes = Math.ceil(ms / 60_000);
  if (minutes <= 0) return 'Đã tới giờ';
  const [hours, rest] = [Math.floor(minutes / 60), minutes % 60];
  return ['Còn', hours > 0 && `${hours} giờ`, rest > 0 && `${rest} phút`].filter(Boolean).join(' ');
}
