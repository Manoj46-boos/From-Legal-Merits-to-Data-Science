/**
 * THE CHAMBERS SCORE — score as DATA, single source of truth for the three
 * bed renderers: the deterministic DSP fallback in audio.ts, the MIDI
 * exporter (midi-export.ts) and the offline soundfont bed render (sf2.ts +
 * scripts/render-bed.mjs).
 *
 * LT — HOW TO UNDERWRITE A LAWSUIT. The previous film (Architecting
 * Resilience) ran a 76 BPM D-minor 4/4 bed: string pad, felt piano, sub
 * bass, shaker, kick, and the "Resilience descent" A4-F4-D4-A3. This film
 * is a different instrument altogether — a chamber score for a law
 * library: 70 BPM in THREE-FOUR (a slow, measured waltz — the pendulum of a
 * long case), E minor with a Dorian light (C major / G major relatives, the
 * raised F# of Em9 carrying the hope in the arithmetic), SIX voices (the
 * bowed CELLO joins the pad, felt piano, double bass, brush and heartbeat),
 * and a new brand motif — THE SUMMONS: B3-E4-G4-F#4 (a rising fourth, a
 * rising third, a fall) that opens the cold open, sounds under the chapter
 * cards and resolves at the end screen.
 *
 * Pure data + pure functions. No browser APIs, no audio buffers — runs
 * identically in the studio page, the render harness, and node scripts.
 */

import { seededRandom } from './easing';

export const SR_BGM = 24000;
export const BPM = 70;
export const BEAT = 60 / BPM;
/** 3/4 — the bar is three beats. */
export const BEATS_PER_BAR = 3;
export const BAR = BEAT * BEATS_PER_BAR;
export const LOOP_BARS = 4;
export const LOOP_DUR = BAR * LOOP_BARS; // ≈ 10.29 s
export const LOOP_LEN = Math.round(LOOP_DUR * SR_BGM);

// ── Note vocabulary ──────────────────────────────────────────────────────────

const NOTE_VALUES: Record<string, number> = {
  C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5,
  'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11,
};

/** 'C3' → MIDI 48 (C4 = 60). Unknown names fall back to 60. */
export function midiOf(note: string): number {
  const m = note.match(/^([A-G]#?)(-?\d)$/);
  if (!m) return 60;
  return NOTE_VALUES[m[1]] + (Number(m[2]) + 1) * 12;
}

/** LT: the E-minor book — voiced low and open, ninths and suspensions,
 *  the dominant always suspended (B7sus4: the verdict never quite lands). */
export const CHORDS: Record<string, { root: string; notes: string[] }> = {
  Em9:     { root: 'E2',  notes: ['E3', 'B3', 'F#4', 'G4'] },
  EmAdd9:  { root: 'E2',  notes: ['E3', 'B3', 'F#4', 'G4'] },
  Cmaj9:   { root: 'C2',  notes: ['C3', 'G3', 'E4', 'D4'] },
  Gmaj9:   { root: 'G2',  notes: ['G3', 'B3', 'D4', 'A4'] },
  Am9:     { root: 'A1',  notes: ['A3', 'C4', 'E4', 'B4'] },
  B7sus4:  { root: 'B1',  notes: ['B3', 'E4', 'F#4', 'A4'] },
  'F#m7b5':{ root: 'F#2', notes: ['F#3', 'C4', 'E4', 'A4'] },
  Dmaj9:   { root: 'D2',  notes: ['D3', 'A3', 'F#4', 'E4'] },
  Cmaj7:   { root: 'C2',  notes: ['C3', 'G3', 'B3', 'E4'] },
};

/** LT: the eight moods — one per chapter of the underwriter's journey. */
export type Mood = 'chambers' | 'ledger' | 'merits' | 'drafting' | 'adverse' | 'verdict' | 'grid' | 'exit';

export const PROGRESSIONS: Record<Mood, string[]> = {
  chambers: ['Em9', 'Cmaj9', 'Am9', 'B7sus4'],           // the cold open — a question
  ledger:   ['Cmaj9', 'Gmaj9', 'Em9', 'Dmaj9'],           // what is actually being sold
  merits:   ['Gmaj9', 'Em9', 'Cmaj9', 'Dmaj9'],           // the arithmetic, flowing
  drafting: ['Em9', 'Am9', 'Cmaj9', 'B7sus4'],            // the contract — weight
  adverse:  ['F#m7b5', 'B7sus4', 'Em9', 'F#m7b5'],        // tension — the half-diminished
  verdict:  ['Am9', 'Em9', 'Cmaj9', 'Dmaj9'],             // the calendar — motion
  grid:     ['Em9', 'Cmaj9', 'Gmaj9', 'B7sus4'],          // the grid — the apex
  exit:     ['Cmaj9', 'Em9', 'Gmaj9', 'Dmaj9'],           // the close — warmth
};

/** All distinct moods used by the chapter map (bed render covers these). */
export const MOODS: Mood[] = ['chambers', 'ledger', 'merits', 'drafting', 'adverse', 'verdict', 'grid', 'exit'];

/** LT: eight chapters — the standoff, what's sold, the merits, the contract,
 *  adverse selection, duration, the grid, who owns the exit. */
export const CHAPTER_MOODS: Mood[] = ['chambers', 'ledger', 'merits', 'drafting', 'adverse', 'verdict', 'grid', 'exit'];

export function levelFor(mood: Mood, vol: number): number {
  const base = 0.5 * vol;
  switch (mood) {
    case 'chambers': return base * 0.52; // the cold open sits lowest
    case 'merits':   return base * 0.78;
    case 'ledger':   return base * 0.86;
    case 'drafting': return base * 0.96;
    case 'adverse':  return base * 1.00;
    case 'verdict':  return base * 1.06;
    case 'exit':     return base * 1.10;
    case 'grid':     return base * 1.16; // the apex
  }
}

// ── The score ────────────────────────────────────────────────────────────────

export type VoiceName = 'pad' | 'cello' | 'piano' | 'bass' | 'brush' | 'kick';

/**
 * One played note. `vel`/`pan` are the DSP score's values (rendered 1:1 by
 * the fallback); `midiVelocityFor()` maps them to musical MIDI velocities
 * for the soundfont/MIDI renderers.
 */
export interface ScoreNote {
  voice: VoiceName;
  midi: number;
  startSec: number;
  durSec: number;
  vel: number;
  pan: number;
}

/**
 * General MIDI mapping for the soundfont render: string pad → String
 * Ensemble, cello → Cello, felt piano → Acoustic Grand, double bass →
 * Acoustic Bass, brush/heartbeat → the GM drum kit (bank 128).
 */
export const GM_MAP: Record<VoiceName, { bank: number; program: number; drum: boolean }> = {
  pad:    { bank: 0,   program: 48, drum: false }, // String Ensemble 1
  cello:  { bank: 0,   program: 42, drum: false }, // Cello
  piano:  { bank: 0,   program: 0,  drum: false }, // Acoustic Grand
  bass:   { bank: 0,   program: 32, drum: false }, // Acoustic Bass
  brush:  { bank: 128, program: 0,  drum: true  }, // GM kit · closed hi-hat (key 42)
  kick:   { bank: 128, program: 0,  drum: true  }, // GM kit · bass drum 1 (key 36)
};

/** Percussion keys for the drum voices (ignored for melodic voices). */
export const DRUM_KEYS: Record<'brush' | 'kick', number> = {
  brush: 42, // Closed Hi-Hat (brushed)
  kick: 36,  // Bass Drum 1
};

/** DSP score velocity → musical MIDI velocity (1..127), per voice. */
export function midiVelocityFor(n: ScoreNote): number {
  let v: number;
  switch (n.voice) {
    case 'pad':    v = 28 + n.vel * 90;  break; // soft string bed
    case 'cello':  v = 36 + n.vel * 150; break; // bowed, expressive
    case 'piano':  v = 40 + n.vel * 260; break; // felt, expressive
    case 'bass':   v = 45 + n.vel * 180; break;
    case 'brush':  v = 25 + n.vel * 350; break;
    case 'kick':   v = 50 + n.vel * 200; break;
  }
  return Math.max(1, Math.min(127, Math.round(v)));
}

/** Which moods carry the heartbeat (kick) and the brush. */
const DRUM_MOODS = new Set<Mood>(['adverse', 'verdict', 'grid', 'exit']);
const BRUSH_MOODS = new Set<Mood>(['ledger', 'merits', 'drafting', 'verdict', 'grid', 'exit']);
/** Which moods voice the cello counter-line (the lower strings enter with weight). */
const CELLO_MOODS = new Set<Mood>(['chambers', 'drafting', 'adverse', 'grid', 'exit']);

/**
 * One 4-bar loop of a mood as note events. Deterministic per
 * (mood, variant) — the seeded stream is consumed in a fixed order so the
 * figures roll identically in every renderer. In 3/4: six eighth-note
 * steps per bar, the arpeggio figures roll over them.
 */
export function moodScore(mood: Mood, variant: number): ScoreNote[] {
  const notes: ScoreNote[] = [];
  const rng = seededRandom(variant * 977 + mood.length * 131 + 17);
  const prog = PROGRESSIONS[mood];
  const eighth = BEAT * 0.5;
  const STEPS = BEATS_PER_BAR * 2;

  // the DSP renderer draws its brush noise from the same seeded stream;
  // burn those draws here in the same order so the figures below see the
  // identical stream state.
  const NOISE_DRAWS_PER_HIT = Math.round(0.14 * SR_BGM);
  const burnNoise = (hits: number) => {
    for (let h = 0; h < hits; h++) for (let i = 0; i < NOISE_DRAWS_PER_HIT; i++) rng();
  };

  for (let bar = 0; bar < LOOP_BARS; bar++) {
    const barT = bar * BAR;
    const chordName = prog[bar % 4];
    const chord = CHORDS[chordName];

    // pad — full bar, every chord tone
    chord.notes.forEach((n) => {
      notes.push({ voice: 'pad', midi: midiOf(n), startSec: barT, durSec: BAR * 1.02, vel: 0.32, pan: 0 });
    });
    // bass — the root on the downbeat, one octave felt (the waltz's "one")
    notes.push({ voice: 'bass', midi: midiOf(chord.root), startSec: barT, durSec: BAR * 0.55, vel: 0.44, pan: 0 });
    // the fifth on beat three — the second step of the dance (moving moods)
    if (mood !== 'chambers') {
      notes.push({ voice: 'bass', midi: midiOf(chord.notes[1]) - 12, startSec: barT + BEAT * 2, durSec: BEAT * 0.8, vel: 0.26, pan: 0 });
    }
    // cello — the root or the fifth, bowed a whole bar, in the weighted moods
    if (CELLO_MOODS.has(mood)) {
      const cell = bar % 2 === 0 ? chord.notes[0] : chord.notes[1];
      notes.push({ voice: 'cello', midi: midiOf(cell), startSec: barT + 0.02, durSec: BAR * 0.96, vel: 0.22, pan: -0.1 });
    }

    // the dance — brush on beats two and three, the heartbeat under tension
    if (DRUM_MOODS.has(mood)) {
      notes.push({ voice: 'kick', midi: DRUM_KEYS.kick, startSec: barT, durSec: 0.3, vel: 0.30, pan: 0 });
      if (mood === 'adverse' || mood === 'grid') notes.push({ voice: 'kick', midi: DRUM_KEYS.kick, startSec: barT + BEAT * 2, durSec: 0.3, vel: 0.2, pan: 0 });
      for (let e = 0; e < STEPS; e++) {
        const accent = e % 2 === 1 ? 0.85 : 0.4; // the off-beats brush
        notes.push({ voice: 'brush', midi: DRUM_KEYS.brush, startSec: barT + e * eighth, durSec: 0.14, vel: 0.26 * accent, pan: 0 });
      }
      burnNoise(STEPS);
    } else if (BRUSH_MOODS.has(mood)) {
      notes.push({ voice: 'brush', midi: DRUM_KEYS.brush, startSec: barT + BEAT * 1.5, durSec: 0.14, vel: 0.22, pan: 0 });
      notes.push({ voice: 'brush', midi: DRUM_KEYS.brush, startSec: barT + BEAT * 2.5, durSec: 0.14, vel: 0.16, pan: 0 });
      burnNoise(2);
    }

    // felt-piano figure — the melody of the bed. Densities widen with mood.
    const figNotes = [...chord.notes.slice(1), chord.notes[1], chord.notes[0]];
    const density = mood === 'chambers' ? 0.3 : mood === 'drafting' ? 0.46 : mood === 'adverse' ? 0.5 : 0.66;
    for (let step = 0; step < STEPS; step++) {
      if (rng() < density) {
        const ni = (step + bar + variant) % figNotes.length;
        let note = figNotes[ni];
        if (rng() < 0.1) note = note.replace(/(\d)$/, (d) => String(Number(d) + 1));
        const swing = (rng() - 0.5) * 0.03;
        const vel = 0.38 + rng() * 0.22;
        const pan = (rng() - 0.5) * 1.2;
        const startSec = Math.max(0, barT + step * eighth + swing);
        notes.push({ voice: 'piano', midi: midiOf(note), startSec, durSec: 2.6, vel, pan });
      }
    }
  }

  return notes;
}

/** Absolute DSP velocities for a mood loop at a given mix volume. */
export function scaledScore(mood: Mood, variant: number, vol: number): ScoreNote[] {
  const lv = levelFor(mood, vol);
  return moodScore(mood, variant).map((n) => ({ ...n, vel: n.vel * lv }));
}

// ── LT: THE SHOW THEME — 8 bars, stated three times ─────────────────────────
// THE SUMMONS — B3 E4 G4 F#4 — a rising fourth, a rising minor third, a
// fall onto the ninth: a name called, an answer begun, the verdict left
// open. Same key and chord language as the beds (E minor / G relative),
// 70 BPM in three-four, fully deterministic.

export const THEME_BARS = 8;
export const THEME_DUR = BAR * THEME_BARS; // ≈ 20.6 s

/** The theme's own progression — the question (i) → the relative answer (VI/III) → the suspended verdict. */
const THEME_PROGRESSION = ['Em9', 'Cmaj9', 'Gmaj9', 'B7sus4', 'Em9', 'Am9', 'Cmaj9', 'EmAdd9'];

/** [midi, bar, beat, durBeats, vel, pan] — the melody, phrase by phrase. */

const THEME_MELODY_DATA: Array<[number, number, number, number, number, number]> = [
  // phrase 1 — the summons, calm: B3 E4 | G4
  [59, 0, 0, 1, 0.46, -0.15],
  [64, 0, 1, 1, 0.42, 0.20],
  [67, 0, 2, 1, 0.44, 0.10],
  // the fall onto the ninth, held: F#4
  [66, 1, 0, 2, 0.48, -0.10],
  [64, 1, 2, 1, 0.38, 0.15],
  // phrase 2 — the answer, rising: E4 G4 B4
  [64, 2, 0, 1.5, 0.44, -0.10],
  [67, 2, 1.5, 1, 0.40, 0.20],
  [71, 2, 2.5, 1.5, 0.42, 0.00],
  // settles: A4 F#4 over the suspended verdict
  [69, 3, 0, 1.5, 0.42, -0.20],
  [66, 3, 1.5, 1.5, 0.40, 0.10],
  // phrase 3 — the summons an octave up: E5 (G4) B4 → the ceiling of the theme
  [76, 4, 0, 1.5, 0.46, -0.10],
  [71, 4, 1.5, 1, 0.42, 0.20],
  [67, 4, 2, 1, 0.40, -0.15],
  // the held question: A4 B4
  [69, 5, 0, 1.5, 0.44, 0.10],
  [71, 5, 1.5, 1.5, 0.40, -0.20],
  // phrase 4 — the walk home: G4 ... E4 F#4
  [67, 6, 0, 1.5, 0.42, 0.00],
  [64, 6, 1.5, 1, 0.36, 0.20],
  [66, 6, 2.5, 0.5, 0.38, 0.25],
  // resolution — E4 held over Em(add9): the summons's first answer, at rest
  [64, 7, 0, 3, 0.50, 0.00],
];

/**
 * The theme as note events, truncated to `bars` (2 = the summons quote,
 * 4 = the A-phrase statement, 8 = the full arc). Melody in the felt-piano
 * voice, soft pad chords, bowed cello, single-note bass, brush in the back
 * half only — the theme is a foreground gesture over the bed, never a
 * second bed.
 */
export function themeScore(bars: number = THEME_BARS): ScoreNote[] {
  const notes: ScoreNote[] = [];
  const nBars = Math.max(1, Math.min(THEME_BARS, bars));
  for (let bar = 0; bar < nBars; bar++) {
    const barT = bar * BAR;
    const chord = CHORDS[THEME_PROGRESSION[bar]];
    // pad — chord tones, one bar, soft support
    chord.notes.forEach((n) => {
      notes.push({ voice: 'pad', midi: midiOf(n), startSec: barT, durSec: BAR * 1.02, vel: 0.10, pan: 0 });
    });
    // cello — the root, bowed
    notes.push({ voice: 'cello', midi: midiOf(chord.notes[0]), startSec: barT, durSec: BAR * 0.96, vel: 0.14, pan: -0.1 });
    // bass — the root
    notes.push({ voice: 'bass', midi: midiOf(chord.root), startSec: barT, durSec: BAR * 0.92, vel: 0.18, pan: 0 });
    // brush — bars 5-8 only, the second and third beats, light
    if (bar >= 4) {
      notes.push({ voice: 'brush', midi: DRUM_KEYS.brush, startSec: barT + BEAT * 1, durSec: 0.14, vel: 0.16, pan: 0 });
      notes.push({ voice: 'brush', midi: DRUM_KEYS.brush, startSec: barT + BEAT * 2, durSec: 0.14, vel: 0.12, pan: 0 });
    }
  }
  // melody — the phrases, cut at the requested bar count
  for (const [midi, bar, beat, durBeats, vel, pan] of THEME_MELODY_DATA) {
    const startSec = bar * BAR + beat * BEAT;
    if (startSec >= nBars * BAR - 0.05) continue;
    notes.push({ voice: 'piano', midi, startSec, durSec: durBeats * BEAT, vel, pan });
  }
  return notes;
}

/** The coda — bar 8 alone (the held E4 over Em add9): appended after a
 *  4-bar statement so the end screen both quotes the theme AND resolves it. */
export function themeCoda(): ScoreNote[] {
  return themeScore(THEME_BARS).filter((n) => n.startSec >= 7 * BAR - 0.05)
    .map((n) => ({ ...n, startSec: n.startSec - 7 * BAR }));
}
