// Stands in the page itself, before anything is drawn: the theme, and that scripts work.
{
  const root = document.documentElement
  let theme
  try {
    theme = localStorage.getItem('theme')
  } catch {}
  if (theme !== 'light' && theme !== 'dark')
    theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  root.dataset.theme = theme
  root.classList.add('js')
}
