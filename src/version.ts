/* APP_VERSION: raise by 1 with every update, set the date, and add one line to the history below.
   v1–v30: the old single-file app (legacy/index-v30.html).
   v31 (2026-12-16, old file): home tabs: study material first, journey and tools in a second tab (legacy/index-v31.html).
   v31 (2026-12-16): moved to React. Same content and the same saved progress; new design for phone and computer,
                     sync between devices with a personal code, works offline (installable), content check before every build.
   v32 (2026-12-16): React app brought up to the old file's v31: home tabs (study material / journey & tools), saved in ui.htab.
   v33 (2026-12-16): app feel on phone and tablet: a bubble glides between the buttons of the bottom bar, the top bar and every tab;
                     pages slide in (deeper from the side, back the other way), the More sheet drags down to close,
                     a screen that fails shows a "try again" message instead of an empty page. */
export const APP_VERSION = 33;
export const APP_DATE = '2026-12-16';
