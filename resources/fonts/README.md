# Fonts

| File | Font | Covers | Licence |
|---|---|---|---|
| `InterVariable.woff2` | Inter 4.1, weights 100–900 ([rsms/inter](https://github.com/rsms/inter)) | Latin, Greek, Cyrillic | SIL OFL 1.1 — `LICENSE-Inter.txt` |
| `Pretendard-Bold.otf`, `Pretendard-Black.otf` | Pretendard ([orioncactus/pretendard](https://github.com/orioncactus/pretendard)) | Korean + Latin | SIL OFL 1.1 — `LICENSE-Pretendard.txt` |

`pipeline/new.mjs` copies the fonts named in `studio.json` (`brand.font`, `brand.cjkFont`) into each project. OFL fonts may be bundled with software and used in videos without on-screen credit; they may not be sold on their own.

For Japanese or Chinese videos, add an OFL font that covers those scripts (for example Noto Sans JP / SC from [google/fonts](https://github.com/google/fonts)) with its licence file, then set `brand.cjkFont` in `studio.json`.
