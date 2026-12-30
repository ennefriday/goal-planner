/** From here on the user is told how full the account is. */
const WORTH_SAYING = 80

/** How full the account is, in whole percent, or null while that is nobody's worry. */
export function fullness({ used, limit }: { used: number; limit: number }): number | null {
  const percent = Math.min(100, Math.floor((used / limit) * 100))
  return percent >= WORTH_SAYING ? percent : null
}
