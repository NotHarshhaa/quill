# Quill

[![GitHub release](https://img.shields.io/github/v/release/NotHarshhaa/quill?style=flat-square&label=release&color=006972)](https://github.com/NotHarshhaa/quill/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-006972?style=flat-square)](./LICENSE)

Markdown notes with a live page next to them. Quill needs no account and keeps every note on your device. The Android app works offline; the website needs a connection to open, and keeps working without one after that.

- **On the web:** [quill.harshhaareddy.com](https://quill.harshhaareddy.com)
- **On Android:** [download the latest APK](https://github.com/NotHarshhaa/quill/releases/latest)

## What it does

**Writing**

- Write, split and read views. In split view both sides scroll together.
- A formatting toolbar, and a menu behind `/` for tables, diagrams, charts and more.
- Find and replace, undo steps for every note, and scrolling that keeps your line in the middle.
- A view that shows only the note, a word goal, a focus timer and background sounds.
- Paste or drop images into a note.

**Reading**

- Tables, callouts, highlighted code, and checklists you can tick in the page.
- Flowcharts, sequence diagrams, mind maps, pie charts, data charts and formulas.
- Print a note or save it as a PDF.

**Keeping order**

- Search across all notes and every action with <kbd>Ctrl</kbd>+<kbd>K</kbd>.
- `#tags` anywhere in the text, pinned notes, templates and a daily note.
- `[[Links]]` between notes, with a map of how they connect.
- All open tasks from all notes in one list.
- Older versions of every note, and a trash.

**Writing tools**

Summarise, find tasks, tidy up and suggest tags. They use built-in rules, which work at once and offline. You can also switch to a small AI model (SmolLM2-135M) that runs on your own device after a one-time 85 MB download.

## Your notes are yours

Notes are stored in your browser or in the Android app, and are never sent to a server. That also means nobody else has a copy: clearing the browser's data deletes them. Open **Settings** and choose **Back up all notes** now and then. The file holds your notes, images and older versions, and can be restored on any device.

Quill only goes online to load itself, to show pictures that a note links to, to download the AI model if you choose it, and, in the Android app, to look for a new version on GitHub.

## Keyboard shortcuts

On a Mac, use <kbd>Command</kbd> in place of <kbd>Ctrl</kbd>.

| Shortcut | What it does |
| --- | --- |
| <kbd>Ctrl</kbd>+<kbd>K</kbd> | Search notes and actions |
| <kbd>Alt</kbd>+<kbd>N</kbd> | New note |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd> | Today's note |
| <kbd>Ctrl</kbd>+<kbd>1</kbd> / <kbd>2</kbd> / <kbd>3</kbd> | Write, split, read |
| <kbd>Ctrl</kbd>+<kbd>F</kbd> | Find and replace |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>F</kbd> | Only the note |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>O</kbd> | Outline |
| <kbd>Ctrl</kbd>+<kbd>G</kbd> | How notes connect |
| <kbd>Ctrl</kbd>+<kbd>B</kbd> | Bold while writing, otherwise show or hide the library |
| <kbd>Ctrl</kbd>+<kbd>I</kbd> | Italic |

## Develop

You need [Node.js](https://nodejs.org/) 22 or newer.

```bash
git clone https://github.com/NotHarshhaa/quill.git
cd quill
npm install
npm run dev
```

Then open [localhost:3000](http://localhost:3000).

| Command | What it does |
| --- | --- |
| `npm run build` | Builds the static site into `out/` |
| `npm test` | Runs the tests |
| `npm run lint` | Checks the code style |
| `npm run typecheck` | Checks the types |
| `npm run build:apk` | Builds the site and copies it into the Android project |
| `npm run cap:open` | Opens the Android project in Android Studio |

### Where things are

| Folder | Contents |
| --- | --- |
| `src/app` | The page, styles and site details |
| `src/components` | The editor, the preview, the library and every window |
| `src/lib/markdown` | The Markdown parser, written for Quill without other libraries |
| `src/lib/diagrams` | Layout of flowcharts, sequence diagrams, mind maps and pie charts |
| `src/lib/storage` | Notes, images, backups and writing activity |
| `src/lib/ai` | The writing tools |
| `android` | The Android app, which shows the site in a [Capacitor](https://capacitorjs.com/) shell |

Built with [Next.js](https://nextjs.org/), [React](https://react.dev/), [Tailwind CSS](https://tailwindcss.com/) and [Radix UI](https://www.radix-ui.com/).

### Release the Android app

1. Raise `version` in `package.json`. The Android version follows from it.
2. Push a tag such as `v1.9.0`. The [release workflow](.github/workflows/release-apk.yml) builds the APK and attaches it to the GitHub release.
3. Installed apps look for a new release at most every six hours and offer to install it.

## License

[MIT](LICENSE)
