// Runs before the first paint, so a dark page never starts white. A file of its own, because the
// security policy blocks scripts inside the page. The rest is in src/shared/theme.ts.
try {
  if (localStorage.getItem('theme') === 'dark') document.documentElement.dataset.theme = 'dark';
} catch {
  // Storage is blocked: the page stays light.
}
