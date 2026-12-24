import { Capacitor } from '@capacitor/core'

/**
 * Android's back button: one step back, and out of the app when there is nothing to go back to. Without this the
 * app would close from every screen. Call it once, when the app starts.
 */
export async function followBackButton(): Promise<void> {
  if (Capacitor.getPlatform() !== 'android' || !Capacitor.isPluginAvailable('App')) return
  try {
    const { App } = await import('@capacitor/app')
    await App.addListener('backButton', ({ canGoBack }) => {
      if (canGoBack) history.back()
      else void App.minimizeApp()
    })
  } catch (error) {
    console.error('Back button', error)
  }
}
