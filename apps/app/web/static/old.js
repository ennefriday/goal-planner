// For an iPhone that is too old to start the app: it says so instead of staying empty. Such a phone can't read the
// newer ways of writing code, so there are none here. The pattern it tries came with iOS 16.4, like all the app needs.
// It has to stay a text: written as a pattern, it would stop this file as well.
const PATTERN = '(?<=a)b'

addEventListener('load', () => {
  setTimeout(() => {
    const root = document.getElementById('root')
    if (root.childNodes.length > 0) return
    try {
      new RegExp(PATTERN)
    } catch (_error) {
      const words = document.createElement('p')
      words.className = 'screen mx-auto max-w-md px-4 py-10 font-semibold'
      words.textContent =
        'Goalwren needs a newer browser. On an iPhone that is iOS 16.4 or later: open Settings, General, Software Update.'
      root.append(words)
    }
  }, 1000)
})
