# Stills from Noa's lessons

Temporary imagery: frames taken from the thumbnails of Noa's own Vimeo lessons, used until proper
photography exists. Every file here can be swapped — replace the file under the same name, or point the
slot at a new file (see "Where it is wired").

All files are JPEG (mozjpeg, quality 74–78), cropped/resized from the 1920×1080 Vimeo thumbnail, each under 250 KB.
Nothing was changed in Vimeo (read-only API calls).

## Homepage slots

Wired in `src/content/home.ts` (`src`, `alt`, `position` = CSS `object-position`), rendered by `src/app/page.tsx`.

| File | Size | Slot (ratio) | Source video (Vimeo id — title) | Vimeo folder |
|---|---|---|---|---|
| `about-portrait.jpg` | 864×1080 · 59 KB | 01 About — portrait (4:5) · `ABOUT.photos.portrait` | 1145173133 — פלייסטיק | פלייסטיק שעורים קצרים |
| `about-detail.jpg` | 780×780 · 67 KB | 01 About — small overlapping detail (1:1) · `ABOUT.photos.detail` | 1145234467 — FullSizeRender | פיטנס |
| `method-release.jpg` | 1500×1000 · 207 KB | 02 Method — image under the text (3:2) · `METHOD.photo` | 1196311374 — פיתולים ונהנים | פיתולים ונהנים |
| `how-laptop.jpg` | 1600×900 · 133 KB | 04 How it works — laptop screen (16:9) · `HOW.screens.desk` | 1196236314 — ישיבה שחרור ופיתולים לגב תחתון | שיעורי כסא |
| `how-phone.jpg` | 540×1080 · 73 KB | 04 How it works — phone screen (9:18) · `HOW.screens.phone` | 1130617515 — Flow & color (vertical video) | סדנאות |
| `quote-portrait.jpg` | 810×1080 · 109 KB | Quote — mood image (3:4) · `QUOTE.photo` | 1185868115 — תרגול ישבן ביונסה | תרגול רצפה בבית |

The hero photo (`/img/noa_guralnik_main.jpg`) and the quote avatar (`/img/noa_about.jpg`) were already real
photographs and are unchanged.

## Folder covers (`folders/`)

Used when a top-level folder has **no image uploaded in /admin/folders** (an uploaded image always wins).
Wired in `src/lib/folder-covers.ts` (`CURATED_FOLDER_COVERS`, keyed by the folder's exact Vimeo name).
A folder that is not in that map falls back to the thumbnail of its newest lesson.
Shown on the library home (`/videos`), and in the homepage library section.

| File | Size | Folder (Vimeo name) | Source video (Vimeo id — title) |
|---|---|---|---|
| `folders/breath.jpg` | 1600×900 · 135 KB | נשימה | 1191890293 — ההתחלה! 3 הנקודות של טכניקות נשימה |
| `folders/at-home.jpg` | 1600×900 · 210 KB | עשו את זה בבית ! | 1191893320 — עצם זנב בולטת? קחו קובייה ונתחיל להחזיר אותה למקום ! |
| `folders/fitness.jpg` | 1600×900 · 162 KB | פיטנס | 1145234467 — FullSizeRender |
| `folders/twists.jpg` | 1600×900 · 200 KB | פיתולים ונהנים | 1196311374 — פיתולים ונהנים |
| `folders/playstick-short.jpg` | 1600×900 · 111 KB | פלייסטיק שעורים קצרים | 1145173133 — פלייסטיק |
| `folders/workshops.jpg` | 604×1080 · 83 KB | סדנאות | 1130617515 — Flow & color (vertical video) |
| `folders/studio-classes.jpg` | 1600×900 · 96 KB | שיעור מלא מתוך הסטודיו | 1191851267 — פלייסטיק שמתחיל מהקרקע עד לעמידה |

`studio-classes.jpg` is a wide frame of a group class in child's pose: it was chosen because no participant's
face is visible. The other studio-class thumbnails show students' faces and were not used on public pages.

## Swapping an image

1. Export the new image at about the same size and ratio, JPEG or WebP, under ~250 KB.
2. Save it here under the same file name (nothing else to do), **or** save it under a new name and update `src`
   in `src/content/home.ts` / `src/lib/folder-covers.ts`.
3. Check the crop at phone and desktop widths and adjust `position` (e.g. `'50% 30%'` = centre horizontally,
   30% from the top) so the face and body stay in frame.
