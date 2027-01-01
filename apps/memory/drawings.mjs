/**
 * Parts of creatures, as SVG paths.
 *
 * They are in a 100x100 square which is the body. What is on the head goes above
 * it: not by more than 11, or it may be cut by the edge of the grid.
 */

/** How far down marks of the giant creature go. */
const GIANT_MARKS_HEIGHT = 1500;

/**
 * What can be on the head.
 *   - `outline`: starts and ends inside the card, to be merged with it.
 *   - `inside`: optional darker part.
 */
export const HEADS = [
  // Round ears
  {
    outline: "M10 3 C4 -14 30 -14 29 3 M71 3 C70 -14 96 -14 90 3",
    inside: "M15 3 C12 -7 25 -7 24 3 M76 3 C75 -7 88 -7 85 3",
  },
  // Pointy ears
  {
    outline: "M8 3 L12 -11 L32 3 M68 3 L88 -11 L92 3",
    inside: "M13 3 L15 -5 L25 3 M75 3 L85 -5 L87 3",
  },
  // Horns
  {
    outline:
      "M20 3 C16 -2 14 -6 17 -11 C20 -6 28 -4 31 3 M69 3 C72 -4 80 -6 83 -11 C86 -6 84 -2 80 3",
  },
  // Tuft
  {
    outline: "M38 3 L36 -7 L44 -2 L50 -11 L56 -2 L64 -7 L62 3",
  },
  // Spikes
  {
    outline:
      "M14 3 L23 -8 L32 3 M32 3 L41 -10 L50 3 M50 3 L59 -10 L68 3 M68 3 L77 -8 L86 3",
  },
  // Antennas
  {
    outline:
      "M33 3 L28 -5 A3 3 0 1 1 31 -6 L37 3 M63 3 L69 -6 A3 3 0 1 1 72 -5 L67 3",
  },
];

/** What can be on the body of a card: filled shapes, away from its face. */
export const MARKS = [
  // None
  "",
  // Spots
  "M8 66 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0 M20 84 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 M78 78 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 M80 12 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0",
  // Stripes, from both sides
  "M1 52 L20 57 L1 62 M1 68 L24 73 L1 78 M1 84 L20 89 L1 94 M99 52 L80 57 L99 62 M99 68 L76 73 L99 78 M99 84 L80 89 L99 94",
  // Belly
  "M22 99 C22 76 78 76 78 99",
  // Cheeks
  "M10 60 a7 5 0 1 0 14 0 a7 5 0 1 0 -14 0 M76 60 a7 5 0 1 0 14 0 a7 5 0 1 0 -14 0",
  // Stripes on the forehead
  "M42 1 L45 18 L48 1 M52 1 L55 18 L58 1 M32 1 L35 11 L38 1 M62 1 L65 11 L68 1",
];

/** Possible mouths, only drawn as lines. */
export const MOUTHS = [
  // Smile
  "M40 63 Q50 71 60 63",
  // Smirk
  "M42 66 Q54 68 61 61",
  // Not impressed
  "M42 66 L58 66",
  // Worried
  "M41 67 q4.5 -6 9 0 t9 0",
  // Surprised
  "M46 66 a4 4.5 0 1 0 8 0 a4 4.5 0 1 0 -8 0",
  // Cat-like
  "M40 62 Q45 70 50 62 Q55 70 60 62",
  // Two teeth
  "M39 63 L61 63 M44 63 L44 69 L50 69 L50 63 M50 69 L56 69 L56 63",
];

/** Mouths for when a creature reacts to something, instead of its usual one. */
export const REACTION_MOUTHS = {
  surprised: "M44 67 a6 7 0 1 0 12 0 a6 7 0 1 0 -12 0",
  judging: "M39 67 L61 67",
  cheating: "M40 65 Q56 72 63 59",
};

/**
 * What can be on the left side of the giant creature, in a 100x100 square as wide
 * as what they can take. They continue far below it, as the board may be much
 * higher than it is wide.
 */
export const GIANT_SIDE_MARKS = [getStripes(), getSpots(), getFur()];

function getStripes() {
  let path = "";
  for (let y = 30, i = 0; y < GIANT_MARKS_HEIGHT; y += 34, i++) {
    const length = [62, 88, 74][i % 3];
    path += `M-2 ${y} Q${length * 0.6} ${y + 2} ${length} ${y + 12} Q${length * 0.6} ${y + 18} -2 ${y + 20} Z `;
  }
  return path;
}

function getSpots() {
  let path = "";
  for (let y = 0; y < GIANT_MARKS_HEIGHT; y += 120) {
    for (const [cx, cy, radius] of [
      [22, 36, 13],
      [58, 58, 8],
      [12, 78, 7],
      [42, 100, 15],
      [78, 112, 6],
    ]) {
      path += `M${cx - radius} ${y + cy} a${radius} ${radius} 0 1 0 ${radius * 2} 0 a${radius} ${radius} 0 1 0 ${-radius * 2} 0 `;
    }
  }
  return path;
}

function getFur() {
  let path = "";
  for (let y = 24, i = 0; y < GIANT_MARKS_HEIGHT; y += 30, i++) {
    for (let x = i % 2 === 0 ? 8 : 24; x < 90; x += 32) {
      // Three hairs, joined at the top
      path += `M${x} ${y} q1 8 -5 13 q7 -1 9 -6 q0 7 -2 12 q7 -5 7 -12 q3 4 8 4 q-5 -5 -5 -11 Z `;
    }
  }
  return path;
}
