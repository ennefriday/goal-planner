import './home-screen.css'

/** Where Goalwren goes. The others are not there yet, like everything in Goalwren before it is done. */
const PLACES = 8
const OURS = 5

/** The home screen of a phone, as far as it fits, with one new app on it. */
export function HomeScreen() {
  return (
    <div aria-hidden className="shrink-0 overflow-hidden rounded-lg bg-surface">
      <div className="-mt-[9%] grid grid-cols-4 gap-x-[7%] gap-y-3 px-[7%] pb-2.5">
        {Array.from({ length: PLACES }, (_, place) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed picture
          <span key={place} className="flex flex-col items-center gap-1.5">
            <span className="aspect-square w-full rounded-[24%] bg-bg">
              {place === OURS && <Icon />}
            </span>
            <span className="flex h-4 items-center font-semibold text-tab leading-none">
              {place === OURS ? (
                <span className="lands-after">Goalwren</span>
              ) : (
                <span className="h-1.5 w-7 rounded-full bg-bg" />
              )}
            </span>
          </span>
        ))}
      </div>
    </div>
  )
}

/** As it looks there: white in both themes. */
const Icon = () => (
  <img
    src="/icons/180.png"
    alt=""
    className="lands size-full rounded-[24%] shadow-float"
    width={180}
    height={180}
  />
)
