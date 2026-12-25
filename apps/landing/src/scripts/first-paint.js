// Stands in the page itself, before anything is drawn: the theme, and that scripts work.
{
  const root = document.documentElement
  let theme
  try {
    theme = localStorage.getItem('theme')
  } catch {}
  const device = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  if (theme !== 'light' && theme !== 'dark') theme = device
  root.dataset.theme = theme
  // The pictures ask for the theme of the device. As they arrive, tell them it is the other one (theme.ts).
  if (theme !== device) {
    const watch = new MutationObserver(() => {
      for (const source of document.querySelectorAll('source[data-night]'))
        source.media = theme === 'dark' ? source.dataset.night || 'all' : 'not all'
    })
    watch.observe(root, { childList: true, subtree: true })
    addEventListener('DOMContentLoaded', () => watch.disconnect())
  }
  root.classList.add('js')
  // Someone who starts at the top gets it first, and the rest of the page a moment later (layOutTheRest in home.ts).
  const [visit] = performance.getEntriesByType('navigation')
  if (!location.hash && visit?.type === 'navigate') root.classList.add('top-first')
}
