import { ANDROID_APP_URL, type WayIn } from '@goalwren/platform/browser'
import { buttonClass, cx } from '@goalwren/ui/components'
import { TextButton } from '../sign-in/frame'
import { HomeScreen } from './home-screen'
import { OpenSafari, SafariSteps } from './steps'

const WORDS = {
  safari: {
    title: 'Put Goalwren on your home screen',
    line: 'Your goals and habits, one tap away. Also without internet.',
  },
  'open-safari': {
    title: 'Put Goalwren on your home screen',
    line: 'Safari can do that. Open this page there first.',
  },
  android: {
    title: 'Get the Android app',
    line: 'It reminds you on time, also without internet.',
  },
}

/** The first look at Goalwren on a phone: how to get it as an app. */
export function Install({ way, onUseHere }: { way: WayIn; onUseHere: () => void }) {
  const { title, line } = WORDS[way.by]
  return (
    <main className="screen mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] desk:justify-center">
      <title>Goalwren</title>
      <HomeScreen />
      <div className="flex flex-col gap-2">
        <h1 className="text-balance font-extrabold text-display leading-[1.1]">{title}</h1>
        <p className="text-balance text-muted">{line}</p>
      </div>
      {way.by === 'safari' && <SafariSteps version={way.version} />}
      {way.by === 'open-safari' && <OpenSafari />}
      {way.by === 'android' && (
        <a href={ANDROID_APP_URL} className={cx(buttonClass(), 'w-full')}>
          Get the app
        </a>
      )}
      <div className="mt-auto flex justify-center">
        <TextButton onClick={onUseHere}>Use it here</TextButton>
      </div>
    </main>
  )
}
