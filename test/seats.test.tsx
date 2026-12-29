import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { Seats } from '../src/shared/ui/seats';

const count = (html: string, name: string) => html.split(`data-seat="${name}"`).length - 1;

test.each([
  [1, 1, 1],
  [4, 4, 4],
  [6, 6, 5],
  [16, 16, 5],
  [17, 17, 5],
  [60, 60, 5],
  [1000, 60, 5],
])('TC-2-90 a room for %i shows %i seats, %i taken by 5 people', (capacity, seats, taken) => {
  const html = renderToStaticMarkup(<Seats capacity={capacity} used={5} />);
  expect(count(html, 'taken') + count(html, 'free')).toBe(seats);
  expect(count(html, 'taken')).toBe(taken);
  expect(html).not.toContain('NaN');
  expect(html).toContain('aria-hidden="true"');
});

test('TC-2-90 every seat stays inside the picture', () => {
  for (let capacity = 1; capacity <= 60; capacity++) {
    const html = renderToStaticMarkup(<Seats capacity={capacity} />);
    for (const [, x, y, r] of html.matchAll(/cx="([^"]+)" cy="([^"]+)" r="([^"]+)"/g)) {
      expect(Number(x) - Number(r), `${capacity} seats`).toBeGreaterThanOrEqual(0);
      expect(Number(x) + Number(r), `${capacity} seats`).toBeLessThanOrEqual(120);
      expect(Number(y) - Number(r), `${capacity} seats`).toBeGreaterThanOrEqual(0);
      expect(Number(y) + Number(r), `${capacity} seats`).toBeLessThanOrEqual(76);
    }
  }
});
