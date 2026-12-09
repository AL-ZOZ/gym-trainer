import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.gymtrainer.app',
  // Auth callbacks come back through this scheme (gymtrainer://auth/callback).
  scheme: 'gymtrainer',
  appName: 'Gym Trainer',
  webDir: 'dist',
  bundledWebRuntime: false,
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
}

export default config
