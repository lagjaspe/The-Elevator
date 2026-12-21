// ---------------------------------------------------------------------------
// Static game data: difficulties, maps, levels, story, endings
// ---------------------------------------------------------------------------

export const DIFFICULTIES = {
  easy: {
    id: 'easy', name: 'ROOKIE', blurb: '5 sanity · slow stalker · audio hints',
    strikes: 5, anomalyChance: 0.6, doubleChance: 0, elevChance: 0.2,
    entityDelay: 100, entitySpeed: 0.8, hint: 1.0, mult: 1,
  },
  normal: {
    id: 'normal', name: 'INSPECTOR', blurb: '3 sanity · stalker hunts you · faint hints',
    strikes: 3, anomalyChance: 0.7, doubleChance: 0.06, elevChance: 0.28,
    entityDelay: 60, entitySpeed: 1.0, hint: 0.45, mult: 1.5,
  },
  hard: {
    id: 'hard', name: 'NIGHT SHIFT', blurb: '2 sanity · fast stalker · no hints',
    strikes: 2, anomalyChance: 0.8, doubleChance: 0.16, elevChance: 0.35,
    entityDelay: 36, entitySpeed: 1.2, hint: 0, mult: 2,
  },
  nightmare: {
    id: 'nightmare', name: 'NIGHTMARE', blurb: '1 sanity · relentless · one mistake and it is over',
    strikes: 1, anomalyChance: 0.85, doubleChance: 0.3, elevChance: 0.42,
    entityDelay: 20, entitySpeed: 1.45, hint: 0, mult: 3,
  },
};
export const DIFF_ORDER = ['easy', 'normal', 'hard', 'nightmare'];

// Visual / audio theme per map ----------------------------------------------
export const MAPS = [
  {
    id: 'hotel', name: 'HOLLOW GRAND HOTEL', short: 'HOTEL',
    tagline: 'Checkout is never.',
    accent: '#c9a24a', gradient: 'linear-gradient(135deg,#2b0a0a,#5a1c14 55%,#1a0505)',
    levelNames: ['Check-In', 'Room Service', 'Late Checkout'],
    building: 'HOLLOW GRAND', floorWord: 'GUEST FLOOR',
    templates: ['ring', 'cross'],
    theme: {
      wall: 'hotel', floor: 'hotel', ceil: 'plaster',
      light: 0xffc27a, lightShape: 'sconce', fog: 0x0a0506, fogDensity: 0.07,
      ambient: 0x3a2428, step: 'carpet', door: '#2c1810', drone: 55,
      furniture: ['bed', 'armchair', 'cart', 'table'],
    },
    intro: 'Unit 13 stops at a hotel that closed in 1987. The carpet is still damp.',
    outro: 'The key was warm. Someone held it moments ago. Someone who loved you.',
    memento: { name: 'Brass Room Key', text: 'Room 13. A tag reads: "Keep her safe." The handwriting is yours, but you cannot recall writing it.' },
  },
  {
    id: 'hospital', name: "ST. MERCY HOSPITAL", short: 'HOSPITAL',
    tagline: 'Visiting hours are over.',
    accent: '#6fcf97', gradient: 'linear-gradient(135deg,#041a14,#12453a 55%,#03100c)',
    levelNames: ['Triage', 'Ward 13', 'Lower Level'],
    building: "ST. MERCY", floorWord: 'WARD',
    templates: ['wide', 'cross'],
    theme: {
      wall: 'hospital', floor: 'hospital', ceil: 'tile',
      light: 0xd8ffe8, lightShape: 'panel', fog: 0x040a08, fogDensity: 0.07,
      ambient: 0x203830, step: 'tile', door: '#8a9a92', drone: 49,
      furniture: ['gurney', 'wheelchair', 'ivstand', 'cabinet'],
    },
    intro: 'The monitors are beeping, but no one is connected to them.',
    outro: 'Admitted: the night of the crash. Discharged: pending. Your name is on the bracelet.',
    memento: { name: 'Hospital Wristband', text: 'PATIENT: YOU. ADMITTED: THE NIGHT OF THE ACCIDENT. STATUS: STILL CRITICAL.' },
  },
  {
    id: 'office', name: 'VERTEX TOWER', short: 'OFFICE',
    tagline: 'Overtime. Forever.',
    accent: '#7aa7ff', gradient: 'linear-gradient(135deg,#070b18,#1c2a4d 55%,#050812)',
    levelNames: ['Open Plan', 'Overtime', 'Executive Suite'],
    building: 'VERTEX CORP', floorWord: 'LEVEL',
    templates: ['wide', 'cross', 'ring'],
    theme: {
      wall: 'office', floor: 'office', ceil: 'tile',
      light: 0xe6f0ff, lightShape: 'panel', fog: 0x05070b, fogDensity: 0.065,
      ambient: 0x242c3c, step: 'carpet', door: '#3a3f4a', drone: 52,
      furniture: ['desk', 'cabinet', 'cooler', 'table'],
    },
    intro: 'Every screen in the tower shows the same empty chair.',
    outro: 'Your badge photo is yours. The status field says "MISSING".',
    memento: { name: 'Employee Badge', text: 'VERTEX CORP — Elevator Inspector — Clearance 13. Status: MISSING since the night of the storm.' },
  },
  {
    id: 'apartment', name: 'MAPLE COURT APARTMENTS', short: 'APARTMENTS',
    tagline: 'Someone is still home.',
    accent: '#e0a458', gradient: 'linear-gradient(135deg,#1b1006,#4a3016 55%,#120a04)',
    levelNames: ['Welcome Mat', 'Thin Walls', 'Penthouse 13'],
    building: 'MAPLE COURT', floorWord: 'FLOOR',
    templates: ['ring', 'cross'],
    theme: {
      wall: 'apartment', floor: 'apartment', ceil: 'stained',
      light: 0xffb866, lightShape: 'round', fog: 0x0a0704, fogDensity: 0.075,
      ambient: 0x38281a, step: 'wood', door: '#4a3320', drone: 58,
      furniture: ['bed', 'sofa', 'shelf', 'tv'],
    },
    intro: 'Every door has a welcome mat. Every mat says your name.',
    outro: 'A crayon family of three. And a tall black rectangle behind them.',
    memento: { name: "Child's Drawing", text: 'Three stick figures hold hands beside a black rectangle. In shaky letters: "Daddy rides the elevator."' },
  },
  {
    id: 'lab', name: 'SITE-9 RESEARCH LAB', short: 'LABORATORY',
    tagline: 'Containment has failed.',
    accent: '#4fe3e3', gradient: 'linear-gradient(135deg,#02161a,#0b4650 55%,#010c0e)',
    levelNames: ['Quarantine', 'Specimen Hall', 'The Core'],
    building: 'SITE-9', floorWord: 'SECTOR',
    templates: ['cross', 'wide'],
    theme: {
      wall: 'lab', floor: 'lab', ceil: 'steel',
      light: 0xb8fbff, lightShape: 'panel', fog: 0x030a0c, fogDensity: 0.07,
      ambient: 0x1c3a40, step: 'metal', door: '#2a3a40', drone: 46,
      furniture: ['labtable', 'tank', 'rack', 'cabinet'],
    },
    intro: 'The warning signs are in every language. The one you read says: DO NOT OPEN.',
    outro: 'Elevator 13 was never an elevator. It is a door, and something keeps it shut by watching it.',
    memento: { name: 'Black Box Disk', text: 'LOG 13: "We built it to carry people between places. It carries people between *versions* of places. Do not trust floor numbers."' },
  },
];

// 15 levels = 5 maps x 3 ------------------------------------------------------
export const LEVELS = [];
for (let n = 1; n <= 15; n++) {
  const m = Math.floor((n - 1) / 3), idx = (n - 1) % 3;
  LEVELS.push({
    n, mapIndex: m, idx, map: MAPS[m],
    name: MAPS[m].levelNames[idx],
    floors: 3 + Math.min(m, 3) + (idx === 2 ? 1 : 0),
    tierMax: n <= 3 ? 1 : n <= 8 ? 2 : 3,
    hasMemento: idx === 1,
  });
}
export const FINAL_LEVEL = 15;

export const TIPS = [
  'Walk the whole floor. Anomalies hide in rooms, halls and the elevator itself.',
  'Point the crosshair at the wrong thing and press the camera button to report it.',
  'Leaving a floor with an unreported anomaly costs sanity. A false report does too.',
  'The elevator is safe. The stalker cannot follow you inside.',
  'If it is standing still, keep your eyes on it. It only moves when you look away.',
  'Check the elevator before you leave it — and turn around.',
  'Light flickers when it is near. So does your pulse.',
];

export const FLOOR_NAMES = ['G', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13'];

// Endings --------------------------------------------------------------------
export const ENDINGS = {
  dawn: {
    id: 'dawn', title: 'DAWN', kind: 'TRUE ENDING', color: '#ffe8a8',
    hint: 'Leave through the light with every memory recovered and a steady mind.',
    slides: [
      'The five memories fit together like broken glass finding its shape.',
      'The crash. The storm. The elevator falling between floors... and you, holding a key that said "Keep her safe."',
      'Light. Voices. A paramedic: "We have a pulse — stay with us, sir!"',
      'The doors of Unit 13 open on a hospital ceiling, and for the first time in a very long night, nothing watches you.',
      'You survived. The elevator is only an elevator now.',
    ],
  },
  daylight: {
    id: 'daylight', title: 'DAYLIGHT', kind: 'GOOD ENDING', color: '#bfe9ff',
    hint: 'Walk into the light of the exit door.',
    slides: [
      'You step through the door of light and the corridor folds shut behind you.',
      'Morning. A real street, real noise, rain on your face.',
      'You do not remember everything. Maybe that is a mercy.',
      'But you never ride elevators again.',
    ],
  },
  loop: {
    id: 'loop', title: 'THE LOOP', kind: 'NEUTRAL ENDING', color: '#9aa0a6',
    hint: 'Leave the building after making too many mistakes.',
    slides: [
      'You walk into the light, but you are too frayed to see where it leads.',
      'A soft ding. Brushed steel doors slide open.',
      'Unit 13. The same floor display. The same hum.',
      '"Welcome back, Inspector," says the empty elevator. "Your shift begins."',
    ],
  },
  replacement: {
    id: 'replacement', title: 'REPLACEMENT', kind: 'BAD ENDING', color: '#ff4a4a',
    hint: 'Leave after the stalker has caught you far too many times.',
    slides: [
      'You step out into daylight. Nobody looks at you.',
      'A shop window. Your reflection stays one second longer than you do.',
      'It smiles. It has been practising your face for a long time.',
      'Somewhere far below, an elevator door slides open for the real you.',
    ],
  },
  operator: {
    id: 'operator', title: 'THE OPERATOR', kind: 'DARK ENDING', color: '#b01818',
    hint: 'Press the red button.',
    slides: [
      'You press the red button. The elevator exhales.',
      'The doors shut on the light. The panel grows a thirteenth floor — and a name plate: INSPECTOR.',
      'Now YOU keep the doors closed. Now YOU watch.',
      'And every night, a lost soul steps inside and asks: "Which floor?"',
    ],
  },
  ascension: {
    id: 'ascension', title: 'ASCENSION', kind: 'SECRET ENDING', color: '#c28bff',
    hint: 'Press the red button with all five memories recovered.',
    slides: [
      'The red button. Five memories. The elevator trembles as if it recognizes you.',
      'You remember what it is: not a machine, but a wound between worlds. You have the key.',
      'You turn the key. Every door in every building opens at once — and everything inside is finally free.',
      'The elevator is gone. Dawn is not a place anymore. It is you.',
    ],
  },
};
export const ENDING_ORDER = ['dawn', 'daylight', 'loop', 'replacement', 'operator', 'ascension'];
