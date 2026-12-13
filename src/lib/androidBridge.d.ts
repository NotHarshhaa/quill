/** What the Android app offers to the page (see MainActivity.java). */
interface AndroidBridge {
  setDarkMode(isDark: boolean): void;
  downloadAndInstall(url: string, fileName: string): void;
  saveFile(fileName: string, type: string, content: string): void;
  print(title: string): void;
}

interface Window {
  AndroidBridge?: Partial<AndroidBridge>;
}
