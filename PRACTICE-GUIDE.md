# Practice guide (existing V7 exercise behavior retained)

## 2. Calibrate before rhythm practice

Open **Practice → Rhythm studio → Timing & calibration → Calibrate sound & input latency**.
- Four low count-in clicks, then sixteen high quarter-note clicks at 80 BPM.
- Listen and tap each high click. Use phone touch, laptop Space/S/J, or mouse.
  Do not follow the visual indicator instead of the sound.
- The app matches clicks to the expected beat, rejects sparse/inconsistent
  samples, and estimates median signed timing error. It reports an offset and
  median variation. Save the correction to apply it to rhythm grading.
- Positive correction subtracts observed delay from both press and release.
  Manual offset is adjustable through ±300 ms in 5 ms steps.
- Recalibrate when changing audio device, using Bluetooth, moving from keyboard
  to touch, or changing devices. Timing calibration and selected grading mode
  are saved locally across app launches.

This is a practical behavioral calibration, not a hardware latency
measurement. It includes audio output, input-event delivery, scheduling and
human anticipation/reaction. A constant offset cannot eliminate random
jitter. The web app uses Web Audio when supported. There is no guarantee of sample-accurate iOS audio.

### Tap and hold

- **Tap (default):** only onset is graded. Release duration is irrelevant.
- **Hold:** onset and press duration must both fall within their allowances.
  Ties extend the expected hold. Onset tolerance is configurable (20–250 ms),
  capped by the neighboring note distance. Hold tolerance is the smaller of
  onset tolerance and 25% of the written duration.
- Phones use the touch pads. On Mac, S = left hand, J = right hand; Space
  works for a single hand. Hold keys down and release in Hold mode.
- The notation displays ✓ correct, × wrong / extra, − missed. The result
  shows a percentage ring, perfect/on-time/early-late/missed/extra counts,
  hold errors where applicable, signed early/late histogram, mean absolute
  error, and average signed bias. Hold errors can overlap onset categories.
- "Perfect" means within 30 ms or half the actual onset window, whichever is
  smaller. "On time" means within the configured effective onset window.
  Missing and extra taps do not enter the timing histogram.
- The same exercise can be repeated for the selected mastery streak and
  minimum accuracy; the existing separate LH/RH demos remain.
- Vertical and horizontal follow are on by default. The current measure is highlighted, the score moves to the next row when needed, and the moving cursor follows horizontally through wide measures in demo and performance. Swipe or use arrows to inspect dense bars; turn off horizontal follow for free browsing. Start/Stop and tap pads remain fixed.
- Keep the metronome audible with its distinct quieter click. Rhythm attacks
  use louder sounds. The demo and visual beat markers remain available.

## 3. Rhythm exercises & metronome

Choose simple, compound, asymmetric or custom meters and mixed meter
sequences. Note-value choices enable their corresponding rests. Includes
whole through 64th notes, single/double dots, custom tuplets, rest probability,
syncopation, ties, Scotch snaps, and mixed eighth/sixteenth patterns. Choose
hands, tempo, measures, consecutive correct attempts, tolerance,
demonstration speed/frequency and count-in.

Metronome:
- Meter & subdivisions: BPM, time signature, custom grouping, beat accents
  (strong → normal → mute), beat, duple, offbeat, triplets with individual
  rests, four subdivisions, mixed patterns, dotted pairs, Scotch snaps,
  quintuplets, sextuplets, septuplets and eight subdivisions.
- Polyrhythm: presets and custom 1–16 : 1–16 ratios. Independent LH/RH sounds,
  visual rows, mute controls and a common cycle.
- Compound BPM denotes dotted beats; additive BPM denotes the denominator
  note, with pulse positions following grouping.

## 4. My sheet music

Import local MusicXML (.musicxml, .xml, .mxl), up to 12 MB compressed and
uncompressed. Converted PDFs are available via the Mac backend (below).
Scores are saved locally for later opening. A multi-staff pitched part such as
piano is preferred by default when present.

Select a part, measure **positions**, and one or two hands. Up to 32 positions can be practiced at once. Longer ranges use the section planner. Use **Find playable sections in whole part** to identify contiguous groups up to 16 measures, with excluded bars listed explicitly. Printed measure numbers are displayed separately because imported
files may skip or repeat labels. Choose rhythm-only or pitch-only practice.

- Rhythm-only ignores pitch, preserves notes/rests/ties/tuplets where
  representable. Equal-length simultaneous chord notes merge into one tap.
  Select Simplify overlapping voices if needed; this truncates overlapping
  holds at the next attack, changing some durations. The engraver can now infer a bounded tuplet ratio for exact fractional gaps, preserving timing rather than rounding durations. These inferred symbols are a rhythm projection, not a faithful facsimile of the original score. Some unusual gaps remain unsupported.
- Pitch-only ignores timing. Select pitch groups/chords on the on-screen
  chromatic keyboard; change octave as needed. Enharmonic keyboard pitches
  count as equivalent. On Mac, press A–G to toggle notes in the active hand's selected octave; use 1/2 to choose hand, ↑/↓ for octave, choose accidentals on screen, and Enter to check/advance. The text field accepts C#4 E4 G4 or Bb3, with the current octave used for unspecified octaves. Native devices retain the touch piano and typed entry. The standalone Notes quiz also accepts A–G.
- The importer isolates measures containing invalid durations, negative cursor
  positions, or no recognized notes/rests. The file can still open. These
  measures are marked and cannot be selected for practice until the MusicXML
  is repaired. It does not invent a duration for a zero-duration full rest.
  A warning lists printed measure labels and the UI shows their positions. Practice the adjacent sections rather than editing the original score blindly. The imported score remains open even if local library saving fails.
- In the tested personal MXL, the piano part has 297 measure positions. Both pitch and simplified rhythm planning identify 294 playable positions across 20 sections. The printed measures 173, 174, and 299 need manual recognition review. Strict multi-voice rhythm can reject additional measures.
- Partwise MusicXML only. Grace notes omitted, repeats read in written order,
  no automatic alignment of independent orchestral parts, no complete
  engraving/editor. Always compare optical recognition against original.

A small original fixture `examples/two-hand-demo.musicxml` is included to
test two-hand import. Your personal uploaded score is not bundled.

## 5. Practice dashboard and journal

**Progress → Reports**: choose Day, Month, or Year, enter a date or navigate
with arrows. See time by rhythm, note reading, piece practice (plus legacy historical activities if present);
active days, number of attempts, average accuracy, daily or monthly activity,
and time per piece. The app records active listening/count-in/playing
(including stopped attempts) and untimed quiz/pitch time. It does not count
time spent browsing settings or reports. Untimed modes pause after 90 seconds
of inactivity. Activity is flushed every five seconds, at navigation and
when backgrounded; an abrupt OS kill may lose the last few seconds. Calendar
totals use local dates; intervals crossing midnight are split. Accuracy is
the mean of completed attempts, not a note-weighted average.

You can also manually log piano practice away from the app: date, category,
piece title, minutes. Do not re-log durations already timed automatically.

**Progress → Attempts**: dated results from rhythm, note reading and score pitch/rhythm practice (older historical results are preserved); accuracy, tempo, tap/hold mode
and rhythm timing summary. Older text-only history is shown separately.

**Journal**: separate practice and teacher
notes with independent tabs or All notes. The optional piece, movement, genre,
composer, teacher, and tag fields are searchable. Dropdown values include
previously saved values; choose None or type a custom value and choose Add.
The piece dropdown also suggests titles from practice history/imports. The
text search matches all entered words, case-insensitively and accent-insensitively,
across note text and metadata. Genre and teacher filters can be used together.
A note needs only date and text. Older V5 journal entries still work without
the new fields. Editing and confirmed deletion remain available.

**Recordings** (Home or Library → Recordings): choose audio or video files
using the picker; on Mac browser you can also drag and drop. The originals
are copied into persistent browser IndexedDB. The 100 MB per-file limit prevents oversized imports. Add optional
piece, movement, genre, composer, date, title and observations; search the
library, edit details, listen to supported audio codecs, open browser-supported
video, share/export the original, or delete it after confirmation. Playback depends on the browser and codec, including on iPhone. This is a local recording
library, not automatic recording or audio analysis.

**Important:** Recording media bytes are separate from portable JSON and PostgreSQL
backups (which still include journal metadata and MusicXML). Export the
original files individually to keep independent copies. Browser data may be
cleared or evicted; iPhone app deletion may remove local data.


Journal and practice records are saved on-device using persistent AsyncStorage, not a cloud
account. The local store is an offline JSON-backed data layer; PostgreSQL
provides the relational backup database when enabled on Mac.


V8 adds Mac live sync and Google Drive; see README for storage details.

## Practivace V9

Appearance settings live under Home → Customization. Choose Dark, Light or System and an accent preset or custom color. For hold grading, try Lenient initially, then Normal or Strict. Tap mode continues to grade only onset. In My sheet music, select Independent voices to preserve overlapping rhythms: **S** = LH 1, **D** = LH 2, **J** = RH 1, **K** = RH 2. Listen to the full section or individual lanes before practicing. Dense measures can be swiped horizontally; auto-scroll follows the progress marker. If a passage needs more than two independent rhythms per staff or contains invalid OMR data, use a smaller section, repair the MusicXML, or explicitly simplify overlaps.

## Practivace V10

Select Hold → Custom in Rhythm Studio or imported rhythm practice. Adjust early release (− ms) and late release (+ ms) independently, or use a symmetric shortcut such as ±150 ms. These are absolute duration allowances, not onset allowances. For example, −100/+150 ms on a 500 ms note accepts an actual hold from 400 to 650 ms. A release is still required. Sound settings are now in Home → Customization → Sounds & volume. Select a separate instrument for normal beat, accent, left and right hand, preview it, and adjust the two volume controls. The default mix is unchanged from V9. This is local to each device; all original synthesized percussion is bundled for offline use. Choose from 29 sounds or match your chosen theme, keeping manual selections and volumes intact.

## Seasonal and birthday customization (V11)

Open the gear on Home, or Customization in the desktop sidebar. Choose a holiday or season, light/dark/system mode, and whether to display decorations. Birthday and Classic have separate saved custom colors. Themes do not change automatically by date. In Sounds & volume, enable Match theme sounds to use its suggested mix; switch back to Manual sounds to restore your choices. Theme sounds are short synthesized effects, so keep the metronome soft enough that you can hear your practice rhythm.

## V12: practice routines and journal time

In Progress → Reports, choose a standard, sick-day or custom routine, edit its steps, order and instructions, and use the checklist during practice. Planned time is not logged. Enter actual offline piano time in a practice journal entry instead of the removed manual log; editing or deleting it updates totals. Month/year heatmaps show actual time by day. Appearance has a custom four-emoji theme and private photo theme; the in-app piano avatar and browser icon use the active color. Firebase can synchronize account-specific practice data after setup (see V12-SETUP.md).
