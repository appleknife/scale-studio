# Piano Studio

The piano sibling of [Scale Studio](../README.md): scales and sight reading, both
hands, on the grand staff. It lives at `/piano/` on the same site and shares no
code with the violin app, so the folder can be moved to a repository of its own as it is.

- **Scales.** All twelve major keys (with C♭, G♭ and C♯ as alternative spellings)
  and twelve minors in natural, harmonic and melodic form; one to four octaves,
  hands separate or together, parallel or contrary motion, fingering for both hands.
- **Sight reading.** Eight new bars at six levels, two hands, never the same twice.
- **Hear it** plays a recorded grand. **Play along** counts one bar in, then clicks
  and moves a line while the student plays. Tap a bar to start there.
- English and Chinese, light and dark, works offline after the first visit.

## Running it

From the repository root run `python3 -m http.server 8777` and open
<http://localhost:8777/piano/index.html>. Tests: `node --test piano/tests/*.mjs`.

## Why it does not listen

The violin app hears one note at a time, and that is a solved problem. Piano is not:

- Hands-together scales are **parallel octaves**, the hardest case there is. Every
  overtone of the upper note is also an overtone of the lower one, so a missing
  right-hand note looks almost the same as a played one.
- Chords, and strings ringing on under the pedal, overlap the next notes.
- Models that transcribe piano exist and some run in a browser (Spotify's Basic
  Pitch, for one), but they work best on clean recordings, are heavy for a phone or
  tablet, and the research did not turn up accuracy figures for a phone microphone in a
  room. Being told a right note was wrong is worse than not being told.

If grading is wanted later, **MIDI** is the way: a digital piano on a USB cable reports
every key exactly, chords included. Browsers support it on Chrome, Edge and desktop
Firefox, but not Safari or anything on an iPad or iPhone.

## Where the content comes from

**The NYSSMA Manual's piano pages** (scale requirements and the sight-reading table),
as supplied by the app's owner in December 2026.

| Scales | Prepare | Perform | Octaves and rhythm | Tempo | Hands |
| --- | --- | --- | --- | --- | --- |
| I | 3 majors | those 3 | 1 (quarters here) | any | separate or together |
| II | 3 majors | those 3 | 2 (eighths here) | ♩ = 72 | separate or together |
| III–IV | 7 majors | 3, judge's choice | 3, duplet or triplet eighths | ♩ = 72 | together |
| V–VI | 15 majors | 3, judge's choice | 4, sixteenths | ♩ = 92–112 | together |

All from memory, with no visual aid, up and down, in parallel motion. Minor scales and
contrary motion are extras.

| Sight reading | Adds |
| --- | --- |
| I | C, G; ♩ = 60; 2/4, 4/4; 2nds, 3rds; quarters, eighths, halves, wholes; one hand at a time, five-finger patterns; *mf* |
| II | F; ♩ = 72; 3/4; 4ths, 5ths; dotted half; half rest; hands together, one hand easier |
| III | B♭, D; ♩ = 80; eighth rest; slurs; *p*, *f*; simple chords I, IV6/4, V6/5 |
| IV | E♭; ♩ = 92, ♪ = 100; 6/8; two-note chords; *mp*; passing tones, ties, accidentals |
| V | A; ♩. = 60; three-note chords; dotted quarter and eighth; staccato; cresc. and decresc.; ritards |
| VI | E, A♭; mixed meter, 5/4, 7/4; intervals to an octave, broken V7 and arpeggios; sixteenths, triplets; sixteenth rest; two-part counterpoint |

The table is `SIGHT_LEVELS` in `src/sight.js`, and `tests/music.test.mjs` holds a second
copy that 2,400 generated passages are checked against. The Manual does not say how to
combine these things; how a passage is composed is the app's own.

**Fingering.** The Manual requires "standard, traditional (i.e. Hanon) fingerings". The
majors here match several published charts
([Canton Music Academy](https://www.cantonmusicacademy.com/piano-scale-fingering/),
[Chordgrind](https://chordgrind.com/blog/piano-scale-fingering-chart-all-12-keys),
[piano.org](https://piano.org/reference/fingering-data/)) but **have not been compared
with Hanon No. 39 itself**. Look first at the right hand's opening fingers in B♭, E♭
and A♭ (4–1, 3–1 and 3–4 here), where editions are most likely to differ. It is one
table at the top of `src/scales.js`.
