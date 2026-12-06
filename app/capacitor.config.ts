import type { CapacitorConfig } from '@capacitor/cli'

/**
 * The store apps wrap the same web build (dist) in a native shell.
 * appId is the permanent identity of the app in both stores: it can be changed freely until the first upload, never after.
 */
const config: CapacitorConfig = {
  appId: 'app.ssiat.note',
  appName: '씨앗',
  webDir: 'dist',
  android: { backgroundColor: '#f2f3f5' },
  ios: { backgroundColor: '#f2f3f5', contentInset: 'never' },
}

export default config
