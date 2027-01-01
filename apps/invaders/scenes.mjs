/**
 * What aliens do with cows on the horizon, while the player is busy.
 *
 * Everything is made of large pixels and has a single color, so it isn't
 * confused with what is to shoot or dodge.
 */

const COW = [
  "#.#.........",
  "###.........",
  "###########.",
  ".##########.",
  "...########.",
  "...#.#..#.#.",
  "...#.#..#.#.",
];
const SAUCER = [
  ".....#####.....",
  "....#.###.#....",
  "..###########..",
  "###.##.#.##.###",
  "..###########..",
];

/** How high saucers stop. All sizes here are in pixels of the drawings. */
const HOVER_HEIGHT = 32;
const COW_HEIGHT = COW.length;

/**
 * Each scene has a `duration` in seconds, and a `draw` function called with:
 *   - the time since its start, in seconds
 *   - `side`: 1 or -1, from where things come
 *   - functions to draw. Positions are relative to the place of the scene on the
 *     horizon, `y` goes up.
 */
const SCENES = [
  // A cow is taken away
  {
    duration: 8,
    draw(time, side, { cow, saucer, beam }) {
      const arrival = easeOut(time / 2);
      const departure = Math.max(0, time - 6) ** 2;
      const x = side * (1 - arrival) * 120 - side * departure * 40;
      const y = HOVER_HEIGHT + departure * 25;
      if (time < 5.6) {
        const climbed = easeIn((time - 2.8) / 2.8);
        cow(0, climbed * (HOVER_HEIGHT - 4), {
          angle: climbed * 2.5,
          scale: 1 - climbed * 0.5,
        });
      }
      if (time > 2.3 && time < 5.8) {
        beam(x, y, 0);
      }
      saucer(x, y);
    },
  },

  // Not that one
  {
    duration: 10,
    draw(time, side, { cow, saucer, beam }) {
      const arrival = easeOut(time / 2);
      const departure = Math.max(0, time - 6.8) ** 2;
      const x = side * (1 - arrival) * 120 + side * departure * 60;
      // It hesitates
      const shake = time > 4.8 && time < 5.8 ? Math.sin(time * 40) : 0;
      const top = HOVER_HEIGHT - COW_HEIGHT - 2;
      if (time < 5.8) {
        cow(shake, easeIn((time - 2.6) / 2.2) * top);
      } else {
        const fall = Math.min(1, (time - 5.8) / 0.4) ** 2;
        const bounce =
          time > 6.2 && time < 6.6 ? Math.sin((time - 6.2) * 7.85) * 4 : 0;
        // Then it goes away as if nothing happened
        const walked = Math.max(0, time - 7.2) * 9;
        cow(-walked, top * (1 - fall) + bounce, { isWalking: walked > 0 });
      }
      if (time > 2.1 && time < 5.8) {
        beam(x, HOVER_HEIGHT, 0);
      }
      saucer(x + shake, HOVER_HEIGHT);
    },
  },

  // A cow is smarter than its pursuer
  {
    duration: 8,
    draw(time, side, { cow, saucer, beam }) {
      const turnAt = 3.5;
      const getCowX = (t) =>
        side * (t < turnAt ? 70 - t * 32 : -42 + (t - turnAt) * 32);
      const cowX = getCowX(time);
      cow(cowX, 0, { isWalking: true, isFlipped: time < turnAt !== side > 0 });
      // It notices too late
      const delay = time < turnAt ? 0.7 : 1.5;
      const saucerX =
        time < turnAt
          ? getCowX(time - delay)
          : time < turnAt + delay
            ? side * (-20 - easeOut((time - turnAt) / delay) * 40)
            : side * (-60 + (time - turnAt - delay) * 34);
      if (time % 0.5 < 0.3) {
        beam(saucerX, HOVER_HEIGHT * 0.7, 0);
      }
      saucer(saucerX, HOVER_HEIGHT * 0.7);
    },
  },

  // Two saucers want the same one
  {
    duration: 9.5,
    draw(time, side, { cow, saucer, beam }) {
      const arrival = easeOut(time / 2);
      const departure = Math.max(0, time - 7.2) ** 2;
      const isPulling = time > 2.3 && time < 6.5;
      const pull = isPulling ? Math.sin((time - 2.3) * 3) * 11 : 0;
      const fall = Math.max(0, Math.min(1, (time - 6.5) / 0.4)) ** 2;
      const cowY = easeIn((time - 2.3) / 1.2) * 13 * (1 - fall);
      for (const direction of [-1, 1]) {
        const x =
          direction * (22 + (1 - arrival) * 110 + departure * 60) + pull * 0.3;
        if (isPulling) {
          beam(x, HOVER_HEIGHT, cowY, pull);
        }
        saucer(x, HOVER_HEIGHT);
      }
      cow(pull, cowY, { angle: pull * -0.03, isFlipped: side > 0 });
    },
  },
];

/** Scenes can only start in one of those, so they don't overlap. */
const NB_PLACES = 3;
const FADE_SEC = 0.7;

/** @param {CanvasRenderingContext2D} ctx */
export function createScenes(ctx) {
  let running = [];
  let lastScene = null;
  let timeBeforeNext = 1;

  return { update, draw };

  /**
   * @param {number} elapsed - In milliseconds
   * @param {number} energy - Between 0 and 1: the higher, the more scenes
   */
  function update(elapsed, energy) {
    const seconds = elapsed / 1000;
    running.forEach((scene) => (scene.time += seconds));
    running = running.filter(({ time, scene }) => time < scene.duration);
    timeBeforeNext -= seconds;
    if (timeBeforeNext > 0 || running.length >= 1 + Math.round(energy * 2)) {
      return;
    }
    const scene = pickRandom(SCENES.filter((s) => s !== lastScene));
    const freePlaces = Array.from({ length: NB_PLACES }, (_, i) => i).filter(
      (place) => running.every((other) => other.place !== place),
    );
    const place = pickRandom(freePlaces);
    running.push({
      scene,
      place,
      position: (place + 0.35 + Math.random() * 0.3) / NB_PLACES,
      side: Math.random() < 0.5 ? -1 : 1,
      time: 0,
    });
    lastScene = scene;
    timeBeforeNext = 1.5 + Math.random() * 3.5 * (1 - energy);
  }

  function draw(width, horizonY, alpha) {
    const pixelSize = Math.max(1, Math.min(width / 400, horizonY / 180));
    for (const { scene, position, side, time } of running) {
      const fade = Math.min(
        1,
        time / FADE_SEC,
        (scene.duration - time) / FADE_SEC,
      );
      ctx.save();
      ctx.translate(position * width, horizonY);
      ctx.scale(pixelSize, pixelSize);
      scene.draw(time, side, createPens(alpha * fade));
      ctx.restore();
    }
  }

  function createPens(alpha) {
    return {
      cow(x, y, options = {}) {
        const { angle = 0, scale = 1, isFlipped, isWalking } = options;
        const hop = isWalking ? Math.abs(Math.sin(x * 0.5)) * 1.5 : 0;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(x, -y - hop - COW_HEIGHT / 2);
        ctx.rotate(angle);
        ctx.scale(isFlipped ? -scale : scale, scale);
        drawPixels(COW);
        ctx.restore();
      },
      saucer(x, y) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(x, -y);
        drawPixels(SAUCER);
        ctx.restore();
      },
      /** From a saucer to `bottomY`. */
      beam(x, y, bottomY, bottomX = x) {
        ctx.globalAlpha = alpha * 0.4;
        ctx.beginPath();
        ctx.moveTo(x - 3, -y + SAUCER.length / 2);
        ctx.lineTo(x + 3, -y + SAUCER.length / 2);
        ctx.lineTo(bottomX + 9, -bottomY);
        ctx.lineTo(bottomX - 9, -bottomY);
        ctx.fill();
      },
    };
  }

  /** Centered on the current position. */
  function drawPixels(rows) {
    ctx.beginPath();
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] === "#") {
          ctx.rect(x - row.length / 2, y - rows.length / 2, 1, 1);
        }
      }
    });
    ctx.fill();
  }
}

function easeOut(progress) {
  return 1 - (1 - clamp(progress)) ** 2;
}

function easeIn(progress) {
  return clamp(progress) ** 2;
}

function clamp(value) {
  return Math.max(0, Math.min(1, value));
}

function pickRandom(array) {
  return array[Math.floor(Math.random() * array.length)];
}
