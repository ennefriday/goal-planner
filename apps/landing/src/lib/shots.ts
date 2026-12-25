/** How wide the pictures of the app are kept, in pixels. The browser takes the one that fits. */
export const WIDTHS = {
  phone: [390, 585, 780],
  desk: [760, 1240, 2480],
} as const

/** The size of the screens they were taken on, so that nothing jumps when a picture comes. */
export const SIZES = {
  phone: { width: 390, height: 844 },
  desk: { width: 1240, height: 780 },
} as const
