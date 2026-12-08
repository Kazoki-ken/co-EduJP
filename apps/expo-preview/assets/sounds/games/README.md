# Game feedback audio

Ready-made CC0 Kenney recordings (no synthesized tones). Played by `src/lib/game-sounds.ts`.

| File | Original recording | Source pack |
| --- | --- | --- |
| correct.mp3 | Audio/confirmation_002.ogg | Interface Sounds |
| wrong.mp3 | Audio/error_001.ogg | Interface Sounds |
| complete.mp3 | OGG/jingles_PIZZA/jingles_PIZZA03.ogg | Music Jingles |

Official sources:

- https://kenney.nl/assets/interface-sounds
- https://kenney.nl/assets/music-jingles

Both packs are CC0. The original license files are included alongside the audio.
Leading/trailing silence trimmed, peak normalised to -3 dBFS, 4 ms edge fades,
mono 44.1 kHz MP3 at 96 kbps. The same files are used by the website
(`apps/frontend/public/sounds/games`).
