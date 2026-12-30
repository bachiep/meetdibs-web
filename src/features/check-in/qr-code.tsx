import { encode } from 'uqr';

/** Four empty modules around it: without them some cameras do not find it. */
const BORDER = 4;

export function QrCode({ text, label }: { text: string; label: string }) {
  // M: still readable with some dirt or a scratch on it.
  const { size, data } = encode(text, { ecc: 'M', border: BORDER });
  const path = data
    .flatMap((row, y) => row.map((isDark, x) => (isDark ? `M${x} ${y}h1v1h-1z` : '')))
    .join('');
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges">
      <path d={`M0 0h${size}v${size}h-${size}z`} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  );
}
