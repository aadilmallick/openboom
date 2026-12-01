# openboom

Free, open source, client-side loom clone for better video recordings and professional-looking presentations.

## Features

- `Z` to zoom in on pointer
- Document PIP remote controller
- Able to have different views for screen recording


## Highest-value follow-ups (not implemented)

1. **OS-wide hotkeys via a thin native shell (Tauri/Electron `globalShortcut`)** — today shortcuts die the moment Zoom or Meet has focus, which is exactly when you're presenting; the engine needs no changes, only a shell.
2. **Crash/quota resilience for takes** — OPFS writes only finalize at Stop, so a tab crash or quota error loses the whole recording; checkpoint chunks and offer "recover last take" on boot. Highest value per line because it prevents data loss.
3. **Real virtual-camera output** — `Go Live` is currently a manual window share or an OBS round-trip; a `VideoTrackGenerator`-backed track (plus the shell above for non-Chrome apps) removes the picker dance entirely.
4. **On-device auto-captions (Whisper in a worker)** — accessibility and clip-worthiness in one feature, and it keeps the "nothing leaves this Mac" promise; also unlocks transcript search in the library.
5. **Cue sheet / scene sequencer** — save a sequence of layouts + timer + zoom focal points and advance with Space; turns an ad-hoc demo into a rehearsable run of show on top of the existing animated compositor.
6. **Per-clip export + 9:16 social reframe** — clip markers are already recorded; exporting each segment and a vertical crop (with the presenter cutout) is mostly Compositor geometry plus the existing `Trimmer`.
7. **Phone remote over LAN** — Document PiP only works on the same machine; a WebRTC/WebSocket remote on a phone is the actual Boom interaction model, but it needs a server component and auth.
8. **Presenter notes / teleprompter on a second display** — Window Management API puts notes on display 2 while Stage stays clean for the call.
9. **Off-thread compositing (OffscreenCanvas worker)** — 1920×1080 Canvas2D on the main thread competes with React; moving it off-thread is the path to stable 60 fps and 4K.
10. **Brand kit export/import (JSON + assets)** — lets a team standardize lower thirds, logo and palette; a small data model over the existing IndexedDB assets.
11. **Undo/redo for inspector edits** — cheap with zustand middleware, and protects against a mis-click while live.
12. **Accessibility & reduced-motion pass** — modal focus trap, focus-visible audit, `prefers-reduced-motion` for particles and zoom.

Ranked by value-to-effort and by how much they close the gap to real Boom usage: 1–3 are the "present from this app for real" tier, 4–6 are the "make the output worth sharing" tier, the rest are polish and reach.
