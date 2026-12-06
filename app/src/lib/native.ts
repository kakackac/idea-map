import { App } from '@capacitor/app'
import { Browser } from '@capacitor/browser'
import { Capacitor } from '@capacitor/core'
import { Directory, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'

/** True inside the Play Store / App Store app, false in a browser. */
export const isNative = (): boolean => Capacitor.isNativePlatform()

/** What sign-in needs from the store app: providers refuse to run inside an app's own web view, so it happens in the system browser. */
export interface Shell {
  /** The app's own address the provider returns to. It must be listed in the Supabase project's redirect URLs and in both native projects. */
  redirect: string
  open(url: string): Promise<void>
  close(): Promise<void>
  onReturn(fn: (url: string) => void): void
}

export const LOGIN_RETURN = 'app.ssiat.note://login'

export function nativeShell(): Shell | null {
  if (!isNative()) return null
  return {
    redirect: LOGIN_RETURN,
    open: (url) => Browser.open({ url }),
    // Android closes the browser tab by itself and has no close call.
    close: () => Browser.close().catch(() => {}),
    onReturn: (fn) => void App.addListener('appUrlOpen', (e) => fn(e.url)),
  }
}

/** The Android back button: back one screen, and out of the app from the first one. */
export function watchBackButton(): void {
  if (!isNative()) return
  void App.addListener('backButton', (e) => {
    if (e.canGoBack) history.back()
    else void App.exitApp()
  })
}

const base64 = (blob: Blob): Promise<string> =>
  new Promise((done, fail) => {
    const r = new FileReader()
    r.onload = () => done(String(r.result).split(',')[1] ?? '')
    r.onerror = () => fail(r.error)
    r.readAsDataURL(blob)
  })

/** Gives the person a file: a download in a browser, the share sheet (save, send, print) inside the store app. */
export async function saveFile(blob: Blob, name: string): Promise<void> {
  if (isNative()) {
    const { uri } = await Filesystem.writeFile({ path: name, data: await base64(blob), directory: Directory.Cache })
    // Closing the share sheet without choosing rejects; that is not a failure to report.
    await Share.share({ title: name, files: [uri] }).catch(() => {})
    return
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
