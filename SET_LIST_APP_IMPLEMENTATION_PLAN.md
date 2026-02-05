# Music Looper Set List App - Implementation Plan

## Product summary (confirmed)

- **Set List app** is its own app (standalone).
- Delivered primarily as **SetList.jsx** and supporting files.
- **Do not modify any Music Looper app source code.** All work is in Set List app code only.
- **Repository:** The Set List app has its own repository: https://github.com/edtremsaga/vibey-set-list (separate from Music Looper). The Set List app is a separate project (its own codebase and deployment), not a page or feature inside the Music Looper repo.

---

## User flow (confirmed)

1. **Add songs to the app**
   - User can **search YouTube** for a song (search opens in new tab or in-app as specified).
   - User **pastes the song’s URL** into a **URL input** in the Set List app.
   - When they do that, **that song is added to the "Saved Songs" list** (the app’s own library).

2. **Saved Songs list**
   - **Saved Songs** = the Set List app’s library of songs, built by pasting URLs.
   - This is the pool of songs the user can use to build set lists.

3. **Build a set list**
   - **Left column** = "Saved Songs" (songs added via URL).
   - **Right column** = the **Set List** (the playlist the user is building).
   - User moves songs from Saved Songs (left) into the Set List (right) (e.g. drag-and-drop).
   - User can reorder and remove items in the Set List.

4. **Save and load set lists**
   - The **Set List** (right column) can be **saved** with a name.
   - User can **load** a saved set list later to restore that playlist.

**In one sentence:** Search YouTube → paste URL into the URL box → song goes into Saved Songs → from Saved Songs the user builds a Set List (right column) that can be saved and loaded.

### Decisions (confirmed)
- **Duplicate URL in Saved Songs:** Treat as duplicate — do not add again; show a short message.
- **Video metadata:** Same as Music Looper — use YouTube oEmbed API (free, no API key) to fetch title, author, thumbnail when user adds a URL.
- **Saved Songs limit:** Subject to browser storage (no fixed cap).
- **Where to build:** Build the Set List app in the vibey-set-list repo (clone the repo, open as workspace) so the codebase stays separate from Music Looper.

---

## High-level approach

- **Repository:** Set List app has its own repository: https://github.com/edtremsaga/vibey-set-list. Development and deployment are from this repo only (no dependency on Music Looper repo).
- Build the **Set List app** as a standalone app (own entry point, no changes to Music Looper source).
- Implement behavior per **SET_LIST_REQUIREMENTS.md** (and this plan), adapted for the standalone app.

---

## Key files and roles (Set List app only)

| File / area | Role |
|-------------|------|
| **Set List app entry** | Own entry point so the Set List app runs independently (e.g. `index-setlist.html` + `main-setlist.jsx` or app subfolder). |
| **SetList.jsx** | Main Set List UI: search, URL input, Saved Songs (left), Set List (right), drag-and-drop, Play/Stop Set List, Save Set List, Saved Set Lists, Back if needed. |
| **Set List storage** | Own storage module for: Saved Songs (songs added via URL), saveSetList/loadSetList (current set list), saveSavedSetList/loadSavedSetLists/deleteSavedSetList (named set lists). No changes to Music Looper storage. |
| **Set List styles** | Styles for the Set List app only. No edits to Music Looper CSS. |
| **YouTube player (Set List)** | Player used only in the Set List app (first play, 5-second pause between songs, countdown, "Set list complete"). |

---

## Implementation order

1. **Scaffold Set List app** – Entry point and minimal shell (no Music Looper code changes).
2. **Search + URL input + Saved Songs** – User can search YouTube, paste URL; song is added to Saved Songs and persisted (e.g. localStorage). Saved Songs list displays in the UI.
3. **SetList.jsx and two-column layout** – Left: Saved Songs. Right: Set List (empty state). Drag from left to right (copy), reorder in right, X to remove, duplicate prevention, numbered badges.
4. **Playback** – Play Set List / Stop Set List, YouTube player on first play, full video per song, 5-second pause + countdown, "Set list complete", highlight current song, disable Back during playback.
5. **Persistence** – saveSetList/loadSetList for current set list (survives refresh).
6. **Save/load set lists** – Save Set List button + modal, Saved Set Lists dropdown (load, delete with confirmation), track loaded set list ID.

---

## Constraints

- **No edits** to Music Looper app source code.
- Prefer the **simplest solution** that works and is easy to understand, test, and maintain (per Cursor rules).
- Follow **SET_LIST_REQUIREMENTS.md** for behavior and acceptance criteria, adapted for this standalone app and the Saved Songs + search + URL flow above.
