/** Lets the browser animate from how the page looks now to how `change` makes it look. */
export async function move(change: () => void): Promise<void> {
  const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (isCalm || !('startViewTransition' in document)) {
    change();
    return;
  }
  const transition = document.startViewTransition(change);
  // Skipped, for example in a hidden tab. The change itself still happens.
  transition.ready.catch(() => undefined);
  await transition.finished;
}
