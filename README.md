# Moodle – Download all files

A userscript that adds a **⬇︎ Download all files (ZIP)** button to any Moodle course page and saves every course resource, including the files inside *Folders*, into a single ZIP.

Built for **Safari on macOS**: no browser extension from a store, no special permissions, just one file.

*🇮🇹 Italiano: aggiunge alle pagine dei corsi Moodle un pulsante che scarica tutte le risorse in un unico ZIP. Il pulsante appare in italiano se il browser è in italiano. Le istruzioni di installazione sono qui sotto (in inglese, ma i passaggi sono gli stessi).*

## Features

- Works on any Moodle site (`course/view.php` and `course/section.php` pages).
- Collects resources (`mod/resource`), folders (`mod/folder`) and direct file links (`pluginfile.php`, PDF, PPTX, DOCX…).
- Downloads one file at a time with a 400 ms pause, to be gentle with the server.
- Builds the ZIP right in the browser, with no external libraries. Inside you get a folder named after the course; files from Moodle Folders go into subfolders.
- Sends no data anywhere: it uses your own Moodle session and only downloads what you can already access.
- Interface in English or Italian, based on your browser language.

## Installation (Safari on Mac)

1. Install **[Userscripts](https://apps.apple.com/app/userscripts/id1463298887)** from the Mac App Store (free and open source).
2. Open the app once, then in Safari go to **Safari → Settings → Extensions** and enable *Userscripts*.
3. In the Userscripts app, choose the folder where scripts are saved.
4. Open [`moodle-download-all.user.js`](moodle-download-all.user.js), click **Raw** and copy all the text.
5. In Safari, click the Userscripts `</>` icon → **Open Extension Page** → **+** → **New JS** → paste → **Save**.
6. Open a Moodle course, click the Userscripts icon and allow access to the site. Reload the page.

**Chrome, Firefox, Edge:** you can try [Tampermonkey](https://www.tampermonkey.net/) or [Violentmonkey](https://violentmonkey.github.io/). Open the *Raw* link of the script and confirm the install. The script has only been tested on Safari.

## Usage

Open a course's main page → click the orange button in the top-right corner → confirm. When it's done, Safari saves `Course name.zip` to your Downloads folder.

Tip: in **Safari → Settings → Websites → Downloads**, set your Moodle site to *Allow* so Safari doesn't ask every time.

## Settings

At the top of the script:

| Variable | Default | Meaning |
|---|---|---|
| `DELAY_MS` | `400` | Pause between requests, in milliseconds |
| `INCLUDE_FOLDERS` | `true` | Also download files inside Moodle Folders |

## Known limitations

- External links (Google Drive, YouTube, "URL" activities) are not downloaded.
- On courses that show one section per page, only the open section is downloaded.
- The ZIP is built in memory, so courses with many large videos can be slow.

## Alternatives

This script is meant for Safari users who want something simple. If you use Chrome or Firefox, these extensions offer more features:

- [Moodle Buddy](https://github.com/marcelreppi/moodle-buddy): bulk downloads, notifications about course updates, downloads from the dashboard.
- [Moodle Downloader](https://github.com/harsilspatel/moodle-downloader): Chrome extension that lets you pick which resources to download.

## Responsible use

Course materials belong to the teachers and the university. Use this script for your personal study and follow your institution's rules about sharing materials.

## License

[MIT](LICENSE)

---

P. – I hope this will be useful for everyone <3
