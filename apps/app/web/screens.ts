/** The sizes that phones ask for. An iPhone shows an opening screen only if there is one of exactly its size. */
export const ICONS = [180, 192, 512]

/** The pages' own colours, `--bg` in packages/ui/src/tokens.css. */
export const THEMES = [
  { theme: 'light', background: '#ffffff' },
  { theme: 'dark', background: '#121118' },
]

/** Every iPhone that runs iOS 16.4 or newer, held upright: points across, points down, and pixels in a point. */
export const START_SCREENS = [
  { width: 375, height: 667, scale: 2 }, // 8, SE
  { width: 414, height: 736, scale: 3 }, // 8 Plus
  { width: 375, height: 812, scale: 3 }, // X, XS, 11 Pro, 12 and 13 mini
  { width: 414, height: 896, scale: 2 }, // XR, 11
  { width: 414, height: 896, scale: 3 }, // XS Max, 11 Pro Max
  { width: 390, height: 844, scale: 3 }, // 12, 13, 14, 16e
  { width: 428, height: 926, scale: 3 }, // 12 and 13 Pro Max, 14 Plus
  { width: 393, height: 852, scale: 3 }, // 14 Pro, 15, 15 Pro, 16
  { width: 430, height: 932, scale: 3 }, // 14 Pro Max, 15 Plus, 15 Pro Max, 16 Plus
  { width: 402, height: 874, scale: 3 }, // 16 Pro, 17, 17 Pro, 18 Pro
  { width: 420, height: 912, scale: 3 }, // Air
  { width: 440, height: 956, scale: 3 }, // 16, 17 and 18 Pro Max
]
