/**
 * The sky above the game. There are always stars, more of them along the milky way, and
 * a planet slowly passing. Once in a while:
 *   - some stars happen to draw something
 *   - something crosses the sky
 *
 * Like the rest of the background, it is very transparent and has a single color.
 */

const NB_STARS = 90;
const NB_MILKY_WAY_STARS = 130;
/** Where it stops, as a share of the height. They fade out before that. */
const BOTTOM = 0.55;
const MAX_ALPHA = 0.3;
const MAX_STAR_ALPHA = 0.6; // they are much smaller than the rest
const DRIFT_SPEED = 0.0012; // in widths per second

/**
 * `stars` are positions between 0 and 1, `links` are pairs of indexes in it
 * (the one after 9 is "a").
 */
const CONSTELLATIONS = [
  // A cow. Its head is on the left
  {
    ratio: 1.6,
    stars: [
      [0, 0.34],
      [0.1, 0.1],
      [0.24, 0.24],
      [0.88, 0.22],
      [0.9, 0.64],
      [0.88, 1],
      [0.36, 0.66],
      [0.34, 1],
      [0.12, 0.5],
      [1, 0.55],
    ],
    links: "01 12 23 34 45 46 67 62 28 80 39",
  },
  // A saucer
  {
    ratio: 2.2,
    stars: [
      [0, 0.6],
      [0.3, 0.38],
      [0.38, 0.05],
      [0.62, 0],
      [0.7, 0.38],
      [1, 0.58],
      [0.68, 0.95],
      [0.32, 1],
    ],
    links: "01 12 23 34 45 56 67 70 14",
  },
  // A bottle of milk
  {
    ratio: 0.5,
    stars: [
      [0.3, 0],
      [0.72, 0.02],
      [0.7, 0.24],
      [1, 0.42],
      [0.97, 1],
      [0.03, 0.98],
      [0, 0.44],
      [0.3, 0.25],
    ],
    links: "01 12 23 34 45 56 67 70 63",
  },
  // A pitchfork
  {
    ratio: 0.55,
    stars: [
      [0.5, 1],
      [0.5, 0.42],
      [0.05, 0.36],
      [0, 0],
      [0.5, 0.02],
      [0.95, 0.36],
      [1, 0],
    ],
    links: "01 12 23 14 15 56",
  },
  // A rocket
  {
    ratio: 0.6,
    stars: [
      [0.5, 0],
      [0.76, 0.3],
      [0.76, 0.72],
      [1, 1],
      [0.5, 0.84],
      [0, 1],
      [0.24, 0.72],
      [0.24, 0.3],
    ],
    links: "01 12 23 34 45 56 67 70 17 26",
  },
  // A duck. Its head is on the right
  {
    ratio: 1.2,
    stars: [
      [0, 0.16],
      [0.22, 0.42],
      [0.58, 0.44],
      [0.7, 0.06],
      [0.86, 0.1],
      [1, 0.2],
      [0.84, 0.28],
      [0.78, 0.66],
      [0.46, 0.8],
      [0.14, 0.64],
    ],
    links: "01 12 23 34 45 56 67 78 89 90",
  },
  // A barn
  {
    ratio: 1.1,
    stars: [
      [0, 1],
      [0, 0.45],
      [0.18, 0.14],
      [0.5, 0],
      [0.82, 0.14],
      [1, 0.45],
      [1, 1],
      [0.64, 1],
      [0.64, 0.58],
      [0.36, 0.58],
      [0.36, 1],
    ],
    links: "01 12 23 34 45 56 67 78 89 9a a0 15 7a",
  },
  // The head of an alien
  {
    ratio: 0.85,
    stars: [
      [0.5, 0],
      [0.94, 0.26],
      [0.84, 0.68],
      [0.5, 1],
      [0.16, 0.68],
      [0.06, 0.26],
      [0.2, 0.4],
      [0.42, 0.56],
      [0.8, 0.4],
      [0.58, 0.56],
    ],
    links: "01 12 23 34 45 50 67 89",
  },
].map(({ links, ...others }) => ({
  ...others,
  links: links
    .split(" ")
    .map((link) => [...link].map((index) => parseInt(index, 36))),
}));
const MAX_CONSTELLATIONS = 2;
const CONSTELLATION_SEC = 18;
const CONSTELLATION_FADE_SEC = 3;
const CONSTELLATION_HEIGHT = 0.13; // as a share of the height

const PLANETS = [
  // With a ring
  [
    ".......####.......",
    ".....########.....",
    "....##########..##",
    "....#########..##.",
    "...########..###..",
    "...#####...####...",
    "..###...#######...",
    ".##..#########....",
    "##..##########....",
    ".....########.....",
    ".......####.......",
  ],
  // A moon with craters
  [
    "....#####....",
    "..#########..",
    ".###..######.",
    ".###..######.",
    "########..###",
    "########..###",
    "#############",
    "##.##########",
    ".######..###.",
    ".######..###.",
    "..#########..",
    "....#####....",
  ],
  // A crescent
  [
    "....####.",
    "..####...",
    ".####....",
    ".###.....",
    "####.....",
    "####.....",
    ".###.....",
    ".####....",
    "..####...",
    "....####.",
  ],
  // With clouds, and its own moon
  [
    "....#####.........",
    "..#########....##.",
    ".###########..####",
    "...............##.",
    "#############.....",
    "####......###.....",
    "#############.....",
    "..................",
    ".###########......",
    "..#########.......",
    "....#####.........",
  ],
];
const PLANET_SPEED = 0.003; // in widths per second

const LOST_COW = [
  "#.#.........",
  "###.........",
  "###########.",
  ".##########.",
  "...########.",
  "...#.#..#.#.",
  "...#.#..#.#.",
];
const TINY_SAUCER = ["..#..", "#####", ".###."];

/**
 * What crosses the sky. `draw` is called with the time since the start, in seconds. The
 * current position is where the thing is, `direction` is 1 when it goes to the right.
 *   - `speed`: in widths per second
 *   - `slope`: how much it goes down, as a share of what it crosses
 */
const PASSERS = [
  // A shooting star
  {
    speed: 0.9,
    slope: 0.3,
    draw({ line }) {
      line(-45, 1);
      line(-22, 1);
    },
  },
  // A satellite, blinking
  {
    speed: 0.035,
    slope: 0.03,
    draw({ pixels }, time) {
      pixels(["##.#.##"], time % 1.4 < 0.2 ? 1 : 0.45);
    },
  },
  // A cow which was let go too high
  {
    speed: 0.02,
    slope: 0.08,
    draw({ pixels }, time) {
      pixels(LOST_COW, 0.7, { angle: time * 0.35 });
    },
  },
  // Saucers going on holidays
  {
    speed: 0.06,
    slope: -0.06,
    draw({ pixels }, time) {
      for (const rank of [0, -1, 1, -2, 2]) {
        pixels(TINY_SAUCER, 0.7, {
          x: -Math.abs(rank) * 9,
          y: rank * 5 + Math.sin(time * 2 + rank) * 0.8,
        });
      }
    },
  },
];

/** @param {CanvasRenderingContext2D} ctx */
export function createSky(ctx) {
  const stars = [
    ...Array.from({ length: NB_STARS }, () =>
      createStar(Math.random(), Math.random(), Math.random() < 0.25 ? 2 : 1),
    ),
    ...Array.from({ length: NB_MILKY_WAY_STARS }, () => {
      const x = Math.random();
      // Denser in the middle
      const distance =
        (Math.random() + Math.random() + Math.random()) / 3 - 0.5;
      return createStar(x, getMilkyWayY(x) + distance * 0.5, 1);
    }),
  ];
  let time = 0;
  let constellations = [];
  let lastShape = null;
  let timeBeforeNext = 2;
  let planet = createPlanet(Math.random() * 0.8 + 0.1);
  let passer = null;
  let lastPasser = null;
  let timeBeforePasser = 4;
  /** Between 0 and 1: 0 when only stars are shown. */
  let presence = 1;

  return { update, draw };

  /**
   * @param {number} elapsed - In milliseconds
   * @param {boolean} isPlain - Only show stars
   */
  function update(elapsed, isPlain) {
    const seconds = elapsed / 1000;
    time += seconds;
    const step = seconds * 4;
    presence = Math.max(0, Math.min(1, presence + (isPlain ? -step : step)));
    planet.x += seconds * PLANET_SPEED;
    if (planet.x > 1.1) {
      planet = createPlanet(-0.1, planet.drawing);
    }
    updatePasser(seconds);
    updateConstellations(seconds);
  }

  function updatePasser(seconds) {
    if (passer !== null) {
      passer.age += seconds;
      if (passer.age * passer.kind.speed > 1.3) {
        passer = null;
        timeBeforePasser = 3 + Math.random() * 8;
      }
      return;
    }
    timeBeforePasser -= seconds;
    if (timeBeforePasser <= 0) {
      lastPasser = pickRandom(PASSERS.filter((kind) => kind !== lastPasser));
      passer = {
        kind: lastPasser,
        direction: Math.random() < 0.5 ? 1 : -1,
        y: 0.12 + Math.random() * 0.25,
        age: 0,
      };
    }
  }

  function updateConstellations(seconds) {
    constellations.forEach((constellation) => (constellation.age += seconds));
    constellations = constellations.filter(
      ({ age }) => age < CONSTELLATION_SEC,
    );
    timeBeforeNext -= seconds;
    if (timeBeforeNext > 0 || constellations.length >= MAX_CONSTELLATIONS) {
      return;
    }
    lastShape = pickRandom(
      CONSTELLATIONS.filter((shape) => shape !== lastShape),
    );
    // One on each side, so they don't overlap
    const isOnLeft =
      constellations.length > 0
        ? !constellations[0].isOnLeft
        : Math.random() < 0.5;
    constellations.push({
      shape: lastShape,
      isOnLeft,
      x: (isOnLeft ? 0.08 : 0.52) + Math.random() * 0.2,
      y: 0.14 + Math.random() * 0.16,
      angle: (Math.random() - 0.5) * 0.5,
      age: 0,
    });
    timeBeforeNext = 7 + Math.random() * 6;
  }

  function draw(width, height) {
    const pixelSize = Math.max(1, width / 700);
    for (const { x, y, size, phase, twinkleSpeed } of stars) {
      const twinkle = 0.65 + 0.35 * Math.sin(phase + time * twinkleSpeed);
      ctx.globalAlpha = MAX_STAR_ALPHA * twinkle * Math.max(0, 1 - y);
      const side = size * pixelSize;
      ctx.fillRect(
        ((x + time * DRIFT_SPEED) % 1) * width,
        y * BOTTOM * height,
        side,
        side,
      );
    }
    if (presence === 0) {
      return;
    }
    // From the furthest to the closest
    for (const constellation of constellations) {
      drawConstellation(constellation, width, height, pixelSize);
    }
    drawAt(planet.x * width, planet.y * height, pixelSize * 2, () =>
      drawPixels(planet.drawing, 0.4),
    );
    if (passer !== null) {
      drawPasser(width, height, pixelSize);
    }
  }

  function drawPasser(width, height, pixelSize) {
    const { kind, direction, y, age } = passer;
    const crossed = age * kind.speed - 0.15;
    const x = direction > 0 ? crossed : 1 - crossed;
    const pens = {
      pixels: drawPixels,
      /** Toward where it comes from, when `length` is negative. */
      line(length, alpha) {
        ctx.globalAlpha = MAX_ALPHA * presence * alpha;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(length, (length * kind.slope * height) / width);
        ctx.stroke();
      },
    };
    drawAt(x * width, (y + crossed * kind.slope) * height, pixelSize, () => {
      ctx.scale(direction, 1);
      kind.draw(pens, age);
    });
  }

  function drawAt(x, y, scale, drawContent) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    drawContent();
    ctx.restore();
  }

  /**
   * Centered on the current position, each character being 1 wide. It hides what is
   * behind, even though it is transparent.
   * @param {string[]} rows
   * @param {number} alpha - Relative to what is the most visible here
   */
  function drawPixels(rows, alpha, { x = 0, y = 0, angle = 0 } = {}) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.globalCompositeOperation = "destination-out";
    ctx.globalAlpha = presence;
    fillPixels(rows, (row, col) => isInside(rows, row, col));
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = MAX_ALPHA * presence * alpha;
    fillPixels(rows, (row, col) => rows[row][col] === "#");
    ctx.restore();
  }

  /** @param {Function} isFilled - Called with a row and a column */
  function fillPixels(rows, isFilled) {
    const nbCols = rows[0].length;
    ctx.beginPath();
    for (let row = 0; row < rows.length; row++) {
      for (let col = 0; col < nbCols; col++) {
        if (isFilled(row, col)) {
          ctx.rect(col - nbCols / 2, row - rows.length / 2, 1, 1);
        }
      }
    }
    ctx.fill();
  }

  function drawConstellation(constellation, width, height, pixelSize) {
    const { shape, x, y, angle, age } = constellation;
    const fade = Math.min(
      presence,
      age / CONSTELLATION_FADE_SEC,
      (CONSTELLATION_SEC - age) / CONSTELLATION_FADE_SEC,
    );
    const shapeHeight = CONSTELLATION_HEIGHT * height;
    const points = shape.stars.map(([starX, starY]) => [
      starX * shapeHeight * shape.ratio,
      starY * shapeHeight,
    ]);
    ctx.save();
    ctx.translate((x + age * DRIFT_SPEED) * width, y * height);
    ctx.rotate(angle);
    ctx.lineWidth = 1;
    ctx.globalAlpha = MAX_ALPHA * 0.35 * fade;
    ctx.beginPath();
    for (const [from, to] of shape.links) {
      ctx.moveTo(...points[from]);
      ctx.lineTo(...points[to]);
    }
    ctx.stroke();
    ctx.globalAlpha = MAX_ALPHA * fade;
    const side = 2 * pixelSize;
    for (const [pointX, pointY] of points) {
      ctx.fillRect(pointX - side / 2, pointY - side / 2, side, side);
    }
    ctx.restore();
  }
}

/** Whether it is part of a drawing, including its holes, e.g. the craters of a moon. */
function isInside(rows, row, col) {
  const line = rows[row];
  const column = rows.map((other) => other[col]).join("");
  return (
    (line.indexOf("#") <= col && col <= line.lastIndexOf("#")) ||
    (column.indexOf("#") <= row && row <= column.lastIndexOf("#"))
  );
}

/** @param {string[]} [previousDrawing] - The next one is different */
function createPlanet(x, previousDrawing) {
  return {
    drawing: pickRandom(PLANETS.filter((other) => other !== previousDrawing)),
    x,
    y: 0.16 + Math.random() * 0.2,
  };
}

function createStar(x, y, size) {
  return {
    x,
    y,
    size,
    phase: Math.random() * Math.PI * 2,
    twinkleSpeed: 0.4 + Math.random() * 1.2,
  };
}

/** It has to be at the same height on both sides, as stars move from one to the other. */
function getMilkyWayY(x) {
  return 0.42 + Math.sin(x * Math.PI * 2) * 0.2;
}

function pickRandom(array) {
  return array[Math.floor(Math.random() * array.length)];
}
