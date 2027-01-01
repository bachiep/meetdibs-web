import { expect, test } from 'vitest';
import { emailLines } from '../src/features/invitations/email-lines';

test.each([
  ['an@a.test\n\n  binh@a.test \r\n', ['an@a.test', 'binh@a.test']],
  ['an@a.test, binh@a.test; chi@a.test', ['an@a.test', 'binh@a.test', 'chi@a.test']],
  ['"Lê An" <an@a.test>; Bình <binh@a.test>', ['an@a.test', 'binh@a.test']],
  ['an@a.test\nAN@a.test', ['AN@a.test']],
  ['khong phai email\nan@a.test', ['khong phai email', 'an@a.test']],
  [' \n ;', []],
])('reads the addresses in %j', (text, expected) => {
  expect(emailLines(text)).toEqual(expected);
});
