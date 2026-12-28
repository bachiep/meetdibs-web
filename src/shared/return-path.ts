const HERE = 'https://meetdibs.invalid';

/** Where to go after signing in. Anything that could leave MeetDibs becomes the home page. */
export function safeReturnPath(value: string | null): string {
  if (!value?.startsWith('/')) return '/';
  const url = URL.parse(value, HERE);
  // The parser drops tabs and dot segments, so check its result and not the text that came in.
  if (url?.origin !== HERE || url.pathname.startsWith('//') || url.pathname === '/login')
    return '/';
  return url.pathname + url.search + url.hash;
}
