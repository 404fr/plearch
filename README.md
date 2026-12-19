# Plearch (playlist and search)

![Plearch preview](preview.png)

A lightweight Spicetify extension that adds a search bar directly to the **left side of Spotify's bottom Now Playing bar** so you can search inside the currently playing playlist, queue songs quickly, or jump straight to a track **inside its playlist context**.

## Features

- **Inline bottom-row search**: Sits on the bottom row of the left player bar (next to the quality badge when shown, or neatly underneath the artist name) so long song titles never clip or overlap the playback controls. Compacts to a search icon when space is tight.
- **Playlist-context playback**: Clicking a song (or pressing `Enter`) plays it via `Spicetify.Player.playUri(contextUri, {}, { skipTo: { uri, uid } })`, matching the exact behavior of clicking the track directly in the playlist:
  - The next song comes from the playing playlist.
  - Shuffle / Smart Shuffle / Repeat stay active as configured.
  - Duplicate songs in a playlist target the exact playlist entry via `uid`.
- **Quick queueing**: Click the queue button or press `Shift+Enter` to add tracks to the queue without closing the popup.
- **Supported contexts**: Playlists, Liked Songs, Albums, and Local Files.
- **Fast local search**: Cached per context, multi-word AND matching, accent-insensitive, relevance-ranked, with highlighted matches and live cache invalidation when the playlist changes.
- **Theme-friendly**: Uses Spotify/Spicetify CSS variables (`--spice-*`) so it blends in with any theme.

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl+Shift+F` / `Cmd+Shift+F` | Focus the Plearch search bar |
| `↑` / `↓` | Navigate results |
| `Enter` | Play selected track in playlist context |
| `Shift+Enter` | Add selected track to queue (keeps popup open) |
| `Esc` | Close popup |

## Installation

1. Copy `plearch.js` to your Spicetify `Extensions` folder:
   - **Windows**: `%APPDATA%\spicetify\Extensions\plearch.js`
   - **macOS / Linux**: `~/.config/spicetify/Extensions/plearch.js`
2. Enable it and apply:
   ```bash
   spicetify config extensions plearch.js
   spicetify apply
   ```
   *(On Windows without `spicetify` on `PATH`, run `& "$env:LOCALAPPDATA\spicetify\spicetify.exe"`.)*

## Uninstall

```bash
spicetify config extensions plearch.js-
spicetify apply
```
