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

**Scale levels** follow published summaries of NYSSMA's piano requirements
([Jericho handbook](https://resources.finalsite.net/images/v1756817114/jerichoschoolsorg/wiwox6kft3n5qbkiiu2m/NYSSMAInformation.pdf),
[Teacher's Choice IV](https://iteacherschoice.com/nyssma/nyssmapiano4),
[VI](https://iteacherschoice.com/nyssma/nyssmapiano6)):

| Level | Octaves | Rhythm | Tempo | Hands |
| --- | --- | --- | --- | --- |
| I | 1 | (quarters here) | any | separate or together |
| II | 2 | eighths | ♩ = 72 | separate or together |
| III–IV | 3 | triplets | ♩ = 72 | together |
| V–VI | 4 | sixteenths | ♩ = 92 (one source: 92–112) | together |

The sources disagree on how many scales V–VI needs (12 or 15), so the app does not say.
**Check these against the current NYSSMA Manual.** Minor scales and contrary motion
are extras.

**Fingering** is the usual textbook set. The majors were checked against several
published charts ([Canton Music Academy](https://www.cantonmusicacademy.com/piano-scale-fingering/),
[Chordgrind](https://chordgrind.com/blog/piano-scale-fingering-chart-all-12-keys),
[piano.org](https://piano.org/reference/fingering-data/)). Charts differ on B♭ major's
first right-hand finger (4 here, 2 in some) and on the right hand in F♯ and C♯ minor
(3–4 to start here, 2–3 in some). It is one table at the top of `src/scales.js`.

**Sight-reading levels are this app's own.** NYSSMA's per-level table for piano could not
be found in readable form. Only the eight-bar length is from it. The steps follow the usual
order of piano teaching: one hand at a time in a five-finger position, then together,
then moving about with two-note chords, then broken chords and 6/8, then Alberti bass
and triads under sixteenths, then right-hand thirds and sixths with syncopation. With the
Manual's page to hand, the table to edit is `SIGHT_LEVELS` in `src/sight.js`.
