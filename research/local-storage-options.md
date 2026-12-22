# Local-first storage options for a browser writing app

Research for ticket `wayfinder/tickets/08-local-storage-options.md`. Researched 2026-12-21.

**Question:** For a personal, browser-based, local-first writing app on Windows 11 (Chrome likely), what are the viable ways to store long-form writing durably, and what are their trade-offs in durability/eviction, backup/export, browser support, complexity, and human-readability?

This note lays out facts. It does not make the decision.

---

## 0. Shared background: how browsers store and evict origin data

These rules apply to IndexedDB and OPFS, and to SQLite-wasm because it stores its files in OPFS.

- **Best-effort by default.** "Best-effort data persists as long as the origin is below its quota, the device has enough storage space, and the user doesn't choose to delete the data via their browser's settings." ([MDN: Storage quotas and eviction criteria](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria))
- **Eviction is LRU under storage pressure, and it removes the whole origin.** Browsers delete the least recently used origin first. Eviction skips origins that have been granted persistence. "When an origin's data is evicted by the browser, all of its data, not parts of it, is deleted at the same time." (same MDN page)
- **Eviction is rare in practice.** "Research from the Chrome team shows that data is very rarely deleted by the browser." (same MDN page)
- **Quota.** In Chrome and Edge, one origin can use up to 60% of total disk, in both best-effort and persistent modes. IndexedDB, Cache API and OPFS share that one origin quota. (same MDN page) For text, quota does not matter in practice: hours of writing amount to megabytes at most.
- **Persistent storage (`navigator.storage.persist()`).** Persistent data "is only evicted, or deleted, if the user chooses to, by using their browser's settings." (MDN, same page)
  - Chrome shows no prompt. "If a site is considered important, the persistent storage permission is automatically granted, otherwise it is silently denied." The heuristics are site engagement, whether the site is installed or bookmarked, and whether it has notification permission. A denied request can be retried later. ([web.dev: Persistent storage](https://web.dev/articles/persistent-storage))
  - Persistence protects against **browser eviction**. It does **not** protect against the user clearing site data. ([web.dev: Persistent storage](https://web.dev/articles/persistent-storage); [web.dev: Storage for the web](https://web.dev/articles/storage-for-the-web))
- **Safari's 7-day rule.** This does not apply on Chrome/Windows, but it matters if the browser ever changes. With tracking prevention on, Safari deletes script-created data for an origin with "no user interaction ... in the last seven days of browser use". (MDN, same page)
- **Secure context.** Storage and file APIs need a secure context. `http://localhost`, `127.0.0.0/8` and `file://` all count as secure. ([MDN: Secure contexts](https://developer.mozilla.org/en-US/docs/Web/Security/Secure_Contexts)) Some features still need an HTTP server rather than `file://`. Wasm is one: "Wasm files can't be served from `file://` URLs". ([Chrome: SQLite Wasm + OPFS](https://developer.chrome.com/blog/sqlite-wasm-in-the-browser-backed-by-the-origin-private-file-system))

---

## 1. IndexedDB

- **Durability / eviction risk**
  - Subject to the origin rules in section 0: best-effort LRU eviction unless persisted, and always deletable by "Clear browsing data → site data".
  - **Write durability:** Since Chrome 121, the default durability for `readwrite` transactions is `relaxed`, no longer `strict`. Under `relaxed`, the `complete` event fires once changes reach the OS buffer, "which is typically flushed every couple seconds". The Chrome post says "a power failure could cause the change to not make it to disk". You can opt in per transaction with `db.transaction(stores, 'readwrite', { durability: 'strict' })`. ([Chrome: IndexedDB durability now defaults to relaxed](https://developer.chrome.com/blog/indexeddb-durability-mode-now-defaults-to-relaxed); [MDN: IDBTransaction.durability](https://developer.mozilla.org/en-US/docs/Web/API/IDBTransaction/durability))
- **Backup / export:** There is no built-in export. The app has to serialise the data, for example to JSON or Markdown, and offer a download, or write it out with the File System Access API. The data lives in Chrome's profile directory in an internal format, so copying the profile folder is not a practical user backup. (Inference; the internal format is not documented for users.)
- **Browser support:** All major browsers. It is the storage API web.dev recommends for app data: "For other data, use IndexedDB". ([web.dev: Storage for the web](https://web.dev/articles/storage-for-the-web))
- **Complexity:** Low to moderate. The raw API is callback/event-based, and web.dev suggests a promise wrapper. No server is needed.
- **Human-readability:** Not readable outside the app, except through DevTools.

## 2. Origin Private File System (OPFS)

- **Durability / eviction risk:** The same origin quota and eviction system as IndexedDB applies. "The origin private file system is subject to browser quota restrictions", and clearing site data deletes it. ([web.dev: OPFS](https://web.dev/articles/origin-private-file-system); [MDN quotas page](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)) `persist()` covers the "File System API" as well. ([web.dev: Persistent storage](https://web.dev/articles/persistent-storage))
- **Backup / export:** OPFS is "not meant to be seen by users". "You also can't move files from the origin private file system to the user-visible file system". To export, the app has to copy files out, for example with `showSaveFilePicker()` or a download. ([web.dev: OPFS](https://web.dev/articles/origin-private-file-system))
- **Browser support:** "Supported across all major browsers": Chrome/Edge 86, Firefox 111, Safari 15.2. (same page)
- **Complexity:** Moderate. It is a file-like API. The fast synchronous path (`createSyncAccessHandle()`) works only in Web Workers. (same page)
- **Human-readability:** Files inside OPFS can hold plain Markdown or JSON, but the user cannot see them in Explorer. They can be inspected only with DevTools tooling such as the OPFS Explorer extension.
- **Note:** For a text-only app, OPFS mainly matters as the backing store for SQLite-wasm. It adds little over IndexedDB in durability or visibility.

## 3. File System Access API: user-chosen folder on real disk

- **How it works:** `showDirectoryPicker({ mode: 'readwrite' })` returns a directory handle. The app then reads and writes ordinary files, which can be Markdown or JSON, in a folder the user chose, such as Documents. ([Chrome: File System Access API](https://developer.chrome.com/docs/capabilities/web-apis/file-system-access); [MDN: showDirectoryPicker](https://developer.mozilla.org/en-US/docs/Web/API/Window/showDirectoryPicker))
- **Durability / eviction risk**
  - The files are ordinary OS files, outside the browser's quota and eviction system. Clearing browser data does not delete them. (Inference from the fact that they live outside the origin storage; clearing site data revokes the stored handles/permissions, not the files.)
  - **Write atomicity:** `createWritable()` "is typically implemented by writing data to a temporary file, and only replacing the file ... when the writable file stream is closed." Changes are not visible until `close()`. ([MDN: createWritable](https://developer.mozilla.org/en-US/docs/Web/API/FileSystemFileHandle/createWritable)) A crash mid-write therefore tends to leave the previous version intact. The flip side is that nothing is saved until the stream closes, so the app has to close/commit often.
- **Permission persistence in Chrome**
  - Handles are serialisable and can be stored in IndexedDB. ([Chrome: File System Access API](https://developer.chrome.com/docs/capabilities/web-apis/file-system-access))
  - Since **Chrome 122**, the re-permission prompt can offer **"Allow on every visit"**, which "allows the app to have indefinite access unless access is revoked". It appears when a stored handle is re-requested on a later visit, or after an auto-revoke when the tab was backgrounded. **Installed apps (PWA) "will automatically persist permissions once the user grants access"**, with no three-way prompt. If the user dismisses the restore prompt more than three times, it stops appearing and the regular prompt is used. ([Chrome: Persistent permissions for the File System Access API](https://developer.chrome.com/blog/persistent-permissions-for-the-file-system-access-api))
  - Without those conditions, "permissions are not always persisted between sessions". Access is dropped when all of the origin's tabs close, so the app must call `queryPermission()`/`requestPermission()`. ([Chrome: File System Access API](https://developer.chrome.com/docs/capabilities/web-apis/file-system-access))
  - Pickers and permission requests need a user gesture (transient activation). ([MDN: showDirectoryPicker](https://developer.mozilla.org/en-US/docs/Web/API/Window/showDirectoryPicker))
  - Chrome blocks sensitive locations, "core operating system folders like Windows". ([Chrome: File System Access API](https://developer.chrome.com/docs/capabilities/web-apis/file-system-access))
- **Backup / export:** The best story of the in-browser options. The folder *is* the export. It can sit inside OneDrive, a backup tool's scope or a git repo, and the user can copy it.
- **Browser support:** Chromium only (Chrome, Edge, most Chromium browsers on Windows; Brave only behind a flag). `showDirectoryPicker` "is not Baseline because it does not work in some of the most widely-used browsers". ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Window/showDirectoryPicker); [Chrome docs](https://developer.chrome.com/docs/capabilities/web-apis/file-system-access)) Firefox and Safari support OPFS-side handles but not the pickers. Chrome on Windows 11, the target, is supported.
- **Complexity:** Moderate. It needs a permission-restore flow on each session, handle storage in IndexedDB, and a fallback for when permission is denied. No server is required, though serving from localhost or HTTPS is needed for the secure context.
- **Human-readability:** Full. The files are plain Markdown or JSON on disk, in whatever layout the app chooses.

## 4. SQLite in the browser (official sqlite3 Wasm + OPFS)

- **What it is:** The SQLite project's own Wasm build (`@sqlite.org/sqlite-wasm`), which Chrome presents as the replacement for Web SQL. ([Chrome: SQLite Wasm + OPFS](https://developer.chrome.com/blog/sqlite-wasm-in-the-browser-backed-by-the-origin-private-file-system))
- **Persistence back-ends** ([sqlite.org: persistence](https://sqlite.org/wasm/doc/trunk/persistence.md))
  - `opfs` VFS: Worker-only. It requires COOP/COEP headers (`Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Embedder-Policy: require-corp`) for `SharedArrayBuffer`: "Without these headers ... the OPFS VFS will not load." It supports multiple tabs with care, and the docs advise "Do not hold transactions open for any significant length of time."
  - `opfs-sahpool` VFS: "Does not require COOP/COEP HTTP headers". It has "easily the highest OPFS performance", but it does not support multiple simultaneous connections to the same database, for example two tabs, without explicit cooperation.
  - `kvvfs`: backed by localStorage. It is small, and writes fail when it is full.
- **Durability / eviction risk:** The database file lives in OPFS, so the same eviction rules and clear-site-data exposure as sections 0 and 2 apply. SQLite adds transactional, journaled writes inside that file.
- **Backup / export:** You can export the database file bytes (`exportFile(name)` with sahpool) or import them (`importDb`). The result is a single `.sqlite` file that SQLite tools can open, but it is not readable as text. ([sqlite.org: persistence](https://sqlite.org/wasm/doc/trunk/persistence.md))
- **Browser support:** All browsers with OPFS. Safari below 17 is incompatible with the `opfs` VFS. (same page)
- **Complexity:** The highest of the in-browser options. It needs a Wasm bundle, a Worker, an HTTP server (not `file://`), and possibly custom headers. It gives SQL querying, which a tree of exercises, sections and items may not need.
- **Human-readability:** None directly. You need a SQLite viewer.

## 5. Tiny local server (e.g. Node) writing plain files

- **How it works:** A local process (Node, Python, etc.) serves the app on `http://localhost:PORT`, which is a secure context. It exposes a small API, and writes Markdown or JSON files with normal filesystem calls.
- **Durability / eviction risk:** The files sit on ordinary disk, entirely outside browser storage, with no browser eviction and no permission prompts. Durability depends on how the server writes:
  - The Node promise fs APIs "are not synchronized or threadsafe. Care must be taken when performing multiple concurrent modifications on the same file or data corruption may occur."
  - `filehandle.sync()` flushes to the storage device.
  - `fs.rename` overwrites an existing target, which enables the write-temp-then-rename pattern for atomic replacement.
  - Sources: [Node.js fs docs](https://nodejs.org/api/fs.html). The atomicity of rename-over-existing on Windows/NTFS is a general OS property and was not verified here against a primary Microsoft source.
- **Backup / export:** Same as section 3. The data folder is the backup, and it is easy to put under OneDrive, git, or any backup tool. The server can also write timestamped snapshots.
- **Browser support:** Any browser. No Chromium-only APIs are needed.
- **Complexity:** A second moving part. The user must install a runtime (Node) or a packaged binary, start the server before writing (manually, or via a Startup shortcut, scheduled task or service), and keep it running. The port must be bound to localhost only. The app is no longer "just open a web page".
- **Human-readability:** Full. The files are plain Markdown or JSON.

---

## Comparison table

| Approach | Eviction / clearing risk | Write-durability notes | Backup / export | Browser support | Complexity | Human-readable at rest |
|---|---|---|---|---|---|---|
| IndexedDB | Best-effort LRU unless `persist()` granted (Chrome grants silently by heuristics). Always wiped by "clear site data". | Chrome 121+ default `relaxed`; opt into `strict` per transaction | App must build export (JSON/MD download) | All browsers | Low–moderate | No |
| OPFS | Same as IndexedDB (shared origin quota) | Sync handles in Workers | App must copy out; files cannot be moved out | All major (Chrome 86+, FF 111+, Safari 15.2+) | Moderate | No (hidden from Explorer) |
| File System Access → user folder | Files outside browser storage; clearing data only loses the handle/permission | `createWritable` writes temp file, swaps on `close()` | Folder *is* the backup | Chromium only | Moderate (permission-restore UX) | Yes |
| SQLite-wasm + OPFS | Same as OPFS | SQLite transactions inside OPFS file | Export `.sqlite` bytes | OPFS browsers; `opfs` VFS needs COOP/COEP; Safari 17+ | High | No (needs SQLite tool) |
| Local server → plain files | None from browser; ordinary disk | Up to server code (temp + fsync + rename) | Folder *is* the backup | Any browser | Highest operationally (runtime + process to keep running) | Yes |

Hybrids are possible, for example IndexedDB as the working store plus periodic File System Access or download snapshots. Their properties are combinations of the rows above.

## Facts a decision would hinge on

1. **The biggest browser-storage risk is user-initiated clearing, not eviction.** `persist()` stops eviction but not "Clear browsing data". Only options 3 and 5 keep the writing outside that blast radius.
2. **Chrome grants `persist()` silently, based on heuristics** (installed, bookmarked, engagement, notifications). Installing the app as a PWA is a lever for both `persist()` and File System Access permission persistence.
3. **File System Access permission persistence in Chrome 122+:** "Allow on every visit", or automatic for installed PWAs. Otherwise expect a re-permission click each session, and the restore prompt stops appearing after 3 dismissals.
4. **File System Access is Chromium-only.** That is fine for Chrome/Edge on Windows 11. It is a constraint only if Firefox or Safari ever matter.
5. **IndexedDB's default in Chrome is `relaxed` durability** (a power-loss window of roughly seconds). Use `{ durability: 'strict' }` if that matters.
6. **Human-readable files on disk** (options 3 and 5) give backup and export for free, and survive the app being abandoned. Opaque stores (1, 2 and 4) need an export feature to reach the same place.
7. **A local server removes all browser-permission and eviction concerns**, at the cost of installing and running a process every time the user wants to write.
8. **SQLite-wasm adds query power and transactional writes**, but inherits OPFS's eviction profile. It needs an HTTP server and possibly COOP/COEP headers, and its data is not human-readable.

## Sources

- MDN, Storage quotas and eviction criteria: https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria
- web.dev, Persistent storage: https://web.dev/articles/persistent-storage
- web.dev, Storage for the web: https://web.dev/articles/storage-for-the-web
- web.dev, The origin private file system: https://web.dev/articles/origin-private-file-system
- Chrome for Developers, The File System Access API: https://developer.chrome.com/docs/capabilities/web-apis/file-system-access
- Chrome for Developers, Persistent permissions for the File System Access API: https://developer.chrome.com/blog/persistent-permissions-for-the-file-system-access-api
- Chrome for Developers, A change to the default durability mode in IndexedDB: https://developer.chrome.com/blog/indexeddb-durability-mode-now-defaults-to-relaxed
- Chrome for Developers, SQLite Wasm in the browser backed by OPFS: https://developer.chrome.com/blog/sqlite-wasm-in-the-browser-backed-by-the-origin-private-file-system
- sqlite.org, sqlite3 WASM persistence: https://sqlite.org/wasm/doc/trunk/persistence.md
- MDN, IDBTransaction.durability: https://developer.mozilla.org/en-US/docs/Web/API/IDBTransaction/durability
- MDN, FileSystemFileHandle.createWritable(): https://developer.mozilla.org/en-US/docs/Web/API/FileSystemFileHandle/createWritable
- MDN, Window.showDirectoryPicker(): https://developer.mozilla.org/en-US/docs/Web/API/Window/showDirectoryPicker
- MDN, Secure contexts: https://developer.mozilla.org/en-US/docs/Web/Security/Secure_Contexts
- Node.js, File system docs: https://nodejs.org/api/fs.html
