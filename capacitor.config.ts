import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.quill.notes',
  appName: 'Quill',
  webDir: 'out',
  server: {
    androidScheme: 'https'
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
    backgroundColor: '#0d1516'
  },
  plugins: {
    // MainActivity tells the page how much room the system bars take
    SystemBars: { insetsHandling: 'disable' }
  }
};

export default config;
