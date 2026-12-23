// Sets the theme before the first paint, so the app never flashes the wrong colours.
// src/theme.ts uses the same key and rules.
{
  let choice = 'system'
  try {
    choice = localStorage.getItem('goalwren.theme') || 'system'
  } catch {}
  const dark =
    choice === 'dark' || (choice === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
}
