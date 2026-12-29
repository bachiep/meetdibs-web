import styles from './seats.module.css';

const MOST = 60;
const LARGEST_TABLE = 16;

interface Seat {
  x: number;
  y: number;
  r: number;
}

/** Up to 16 seats sit around one table: half on each side, and one at each end from 5 seats. */
function aroundTable(count: number) {
  const ends = count > 4 ? 2 : 0;
  const top = Math.ceil((count - ends) / 2);
  const width = Math.min(84, 22 + top * 11);
  const left = 60 - width / 2;
  const seats: Seat[] = [];
  for (let i = 0; i < count - ends; i++) {
    const column = Math.floor(i / 2);
    seats.push({ x: left + (width / top) * (column + 0.5), y: i % 2 === 0 ? 16 : 60, r: 4.5 });
  }
  if (ends) seats.push({ x: left - 9, y: 38, r: 4.5 }, { x: left + width + 9, y: 38, r: 4.5 });
  return { seats, table: { x: left, y: 25, width, height: 26, rx: 6 } };
}

/** More people sit in rows, facing the front. */
function inRows(count: number) {
  const columns = count > 30 ? 12 : 10;
  const rows = Math.ceil(count / columns);
  const seats = Array.from({ length: count }, (_, i): Seat => {
    const row = Math.floor(i / columns);
    return { x: 10 + (i % columns) * (100 / (columns - 1)), y: 26 + row * (44 / (rows - 1)), r: 3 };
  });
  return { seats, table: { x: 35, y: 6, width: 50, height: 8, rx: 3 } };
}

/** A room from above, with its real number of seats (60 at most); the first `used` are taken. */
export function Seats({ capacity, used = 0 }: { capacity: number; used?: number }) {
  const count = Math.min(capacity, MOST);
  const { seats, table } = count > LARGEST_TABLE ? inRows(count) : aroundTable(count);
  return (
    <svg className={styles.seats} viewBox="0 0 120 76" aria-hidden="true">
      <rect className={styles.table} {...table} />
      {seats.map(({ x, y, r }, i) => (
        <circle
          key={i}
          data-seat={i < used ? 'taken' : 'free'}
          className={i < used ? styles.taken : styles.free}
          cx={x.toFixed(1)}
          cy={y.toFixed(1)}
          r={r}
        />
      ))}
    </svg>
  );
}
