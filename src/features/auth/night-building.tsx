import { memo, useEffect, useId, useState } from 'react';
import { isCalm } from '../../shared/motion';
import { toVietnam } from '../../shared/time';
import { skyAt, type Sky } from '../../shared/ui/room-look';
import { LampLight, PROJECTOR, roomShapes, TV } from '../../shared/ui/room-shapes';
import styles from './night-building.module.css';

/** From the ground up: seats, colour, and when somebody is in. Made up, not the real rooms. */
const FLOORS: { capacity: number; hue: number; busy: [from: number, to: number][] }[][] = [
  [
    {
      capacity: 8,
      hue: 25,
      busy: [
        [9, 10.5],
        [14, 15],
      ],
    },
    {
      capacity: 8,
      hue: 250,
      busy: [
        [8, 9],
        [10, 11.5],
        [15.5, 17],
      ],
    },
    { capacity: 8, hue: 150, busy: [[13, 14.5]] },
  ],
  [
    {
      capacity: 4,
      hue: 60,
      busy: [
        [8.5, 9.5],
        [16, 17.5],
      ],
    },
    { capacity: 4, hue: 310, busy: [[9, 12]] },
    {
      capacity: 4,
      hue: 200,
      busy: [
        [11, 12],
        [13.5, 15.5],
      ],
    },
    {
      capacity: 4,
      hue: 95,
      busy: [
        [10, 11],
        [14.5, 16],
      ],
    },
  ],
  [
    {
      capacity: 8,
      hue: 275,
      busy: [
        [8, 10],
        [13, 14],
      ],
    },
    {
      capacity: 8,
      hue: 5,
      busy: [
        [11, 12],
        [15, 16.5],
      ],
    },
    {
      capacity: 8,
      hue: 175,
      busy: [
        [9.5, 11],
        [16, 17],
      ],
    },
  ],
  [
    {
      capacity: 16,
      hue: 40,
      busy: [
        [9, 11.5],
        [14, 16],
      ],
    },
    { capacity: 16, hue: 225, busy: [[13, 15]] },
  ],
];
const WIDTH = 25;
const FLOOR_HEIGHT = 7.2;

const DAY_START = 8;
const DAY_HOURS = 10;
const RUN_MS = 8000;

/** The time in Vietnam, in hours: 14.5 is half past two. */
function hoursNow(): number {
  const [hours, minutes] = toVietnam(new Date()).time.split(':').map(Number);
  return hours! + minutes! / 60;
}

function clock(hours: number): string {
  const minutes = Math.round(hours * 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(minutes / 60) % 24)}:${pad(minutes % 60)}`;
}

/** A working day passes in eight seconds, then it is now. */
function usePassingDay(): number {
  const [hours, setHours] = useState(hoursNow);
  useEffect(() => {
    const start = performance.now() - (isCalm() ? RUN_MS : 0);
    const show = () => {
      const passed = (performance.now() - start) / RUN_MS;
      // By the quarter of an hour, so the numbers can be read.
      setHours(passed < 1 ? DAY_START + Math.floor(passed * DAY_HOURS * 4) / 4 : hoursNow());
    };
    show();
    const timer = setInterval(show, 100);
    return () => clearInterval(timer);
  }, []);
  return hours;
}

/** Rooms light up when they are free. Decoration: the sentence next to it says what it means. */
export function NightBuilding() {
  const hours = usePassingDay();
  const light = useId();
  return (
    <div aria-hidden="true">
      <svg
        className={styles.building}
        viewBox="-6.5 -27 29.5 45"
        preserveAspectRatio="xMidYMax meet"
      >
        <LampLight id={light} />
        {FLOORS.map((floor, level) =>
          floor.map(({ busy }, index) => (
            <Room
              key={`${level}-${index}`}
              level={level}
              index={index}
              light={light}
              sky={skyAt(clock(hours))}
              isFree={!busy.some(([from, to]) => from <= hours && hours < to)}
            />
          )),
        )}
      </svg>
      <p className={styles.clock}>{clock(hours)}</p>
    </div>
  );
}

interface RoomProps {
  level: number;
  index: number;
  light: string;
  sky: Sky;
  isFree: boolean;
}

/** Drawn again only when its light or the sky changes, not on every tick of the clock. */
const Room = memo(function Room({ level, index, light, sky, isFree }: RoomProps) {
  const floor = FLOORS[level]!;
  const { capacity, hue } = floor[index]!;
  const width = WIDTH / floor.length;
  return (
    <g className={isFree ? `${styles.room} ${styles.free}` : styles.room}>
      {roomShapes(
        {
          hue,
          capacity,
          equipment: [capacity > 8 ? PROJECTOR : TV],
          seated: isFree ? 0 : capacity,
          sky,
        },
        {
          x: index * width,
          z: level * FLOOR_HEIGHT,
          width: width - 0.25,
          depth: 6.4,
          height: 3.7,
          light,
        },
      )}
    </g>
  );
});
