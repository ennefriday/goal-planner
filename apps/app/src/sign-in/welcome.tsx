import type { AuthProblem } from '@goalwren/platform/auth'
import { googleAvailable } from '@goalwren/platform/auth'
import { AREAS } from '@goalwren/ui/areas'
import { AreaIcon, Button } from '@goalwren/ui/components'
import { useOnline } from '../session/use-online'
import { Problem } from './frame'
import { GoogleButton } from './google-button'
import { wordsFor } from './words'

/** A day in the middle: some parts of life already have their colour. */
const DONE = new Set(['health', 'career', 'financial', 'relationships', 'mental'])

export function Welcome({
  problem,
  onEmail,
}: {
  problem: AuthProblem | null
  onEmail: () => void
}) {
  const online = useOnline()
  const google = googleAvailable()
  const { form } = wordsFor(problem)
  return (
    <main className="screen mx-auto flex min-h-dvh w-full max-w-md flex-col justify-between gap-10 px-4 pt-[max(2.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] desk:justify-center">
      <title>Goalwren</title>
      <div>
        <div aria-hidden className="grid grid-cols-5 gap-[10px]">
          {AREAS.map((area) => (
            <span
              key={area}
              data-area={area}
              className={`grid aspect-square place-items-center rounded-md [&>svg]:size-2/5 ${DONE.has(area) ? 'bg-area text-on-area' : 'bg-area-tint text-ink'}`}
            >
              <AreaIcon area={area} />
            </span>
          ))}
        </div>
        {/* One long word. It stops growing where it would no longer fit. */}
        <h1 className="pt-10 font-extrabold text-[length:min(2rem,13vw)] leading-[1.1]">
          Goalwren
        </h1>
        <p className="text-balance pt-2 text-muted text-title leading-snug">
          Set your goals. Keep the habits that get you there.
        </p>
      </div>
      <div className="flex flex-col gap-3">
        {!online ? (
          <p role="status" className="rounded-md bg-surface p-pad-md font-semibold">
            Signing in needs an internet connection. After that, Goalwren works without one.
          </p>
        ) : (
          form && <Problem>{form}</Problem>
        )}
        {google && <GoogleButton />}
        <Button wide variant={google ? 'quiet' : 'primary'} onClick={onEmail}>
          Use email
        </Button>
      </div>
    </main>
  )
}
