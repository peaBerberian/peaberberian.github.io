/**
 * Everything which is only visual: particles, smoke, explosions, shaking...
 */

import { LOW_HEALTH } from "./constants.mjs";
import { applyStyle } from "./utils.mjs";

const MAX_PARTICLES = 250; // they are most of the elements in big waves

/** @param {Object} game - See `index.mjs` */
export function createEffects(game) {
  const { gameArea, STYLE } = game;

  return {
    spawnParticles,
    updateParticles,
    explodeAt,
    drawBlast,
    flingAway,
    shakeScreen,
    updateSmoke,
    freeze,
  };

  function spawnParticles(cx, cy, color) {
    if (game.state.particles.length > MAX_PARTICLES) {
      return;
    }
    const count = 8;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const speed = (Math.random() * 2 + 1) * game.config.playerSize * 0.06;
      const particle = {
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        decay: 0.04 + Math.random() * 0.04,
        size: Math.max(3, game.config.playerSize * 0.08),
      };
      const elt = document.createElement("div");
      applyStyle(elt, {
        position: "absolute",
        left: particle.x + "px",
        top: particle.y + "px",
        width: particle.size + "px",
        height: particle.size + "px",
        borderRadius: "50%",
        backgroundColor: color,
        pointerEvents: "none",
        zIndex: "500",
      });
      gameArea.appendChild(elt);
      particle.element = elt;
      game.state.particles.push(particle);
    }
  }

  function updateParticles() {
    game.state.particles = game.state.particles.filter((p) => {
      p.x += p.vx;
      p.y += p.vy;
      p.life -= p.decay;
      if (p.life <= 0) {
        p.element.remove();
        return false;
      }
      p.element.style.left = p.x + "px";
      p.element.style.top = p.y + "px";
      p.element.style.opacity = p.life;
      return true;
    });
  }

  function explodeAt(target) {
    spawnParticles(
      target.x + target.width / 2,
      target.y + target.height / 2,
      STYLE.windowActiveHeaderText,
    );
  }

  function drawBlast(centerX, centerY, radius, opacity) {
    const blastElt = document.createElement("div");
    applyStyle(blastElt, {
      position: "absolute",
      left: centerX - radius + "px",
      top: centerY - radius + "px",
      width: radius * 2 + "px",
      height: radius * 2 + "px",
      borderRadius: "50%",
      backgroundColor: STYLE.windowActiveHeaderText,
      pointerEvents: "none",
      zIndex: "9",
    });
    gameArea.appendChild(blastElt);
    blastElt.animate(
      [
        { scale: 0.2, opacity },
        { scale: 1, opacity: opacity * 0.65, offset: 0.35 },
        { scale: 1.05, opacity: 0 },
      ],
      { duration: 420, easing: "ease-out", fill: "forwards" },
    ).onfinish = () => blastElt.remove();
  }

  /** Remove the element of something killed by throwing it back, spinning. */
  function flingAway(element) {
    const side = Math.random() < 0.5 ? -1 : 1;
    delete element.dataset.type;
    element.style.pointerEvents = "none";
    element.animate(
      [
        { opacity: 1 },
        {
          translate: `${side * (20 + Math.random() * 50)}px ${-60 - Math.random() * 50}px`,
          rotate: `${side * 400}deg`,
          scale: 0.3,
          opacity: 0,
        },
      ],
      { duration: 380, easing: "ease-out", fill: "forwards" },
    ).onfinish = () => element.remove();
  }

  /** @param {number} strength - 1 for the usual one */
  function shakeScreen(strength) {
    const offsets = [
      [0, 0],
      [-4, 2],
      [4, -2],
      [-3, 3],
      [3, -1],
      [0, 0],
    ];
    gameArea.animate(
      offsets.map(([x, y]) => ({
        translate: `${x * strength}px ${y * strength}px`,
      })),
      { duration: 300, easing: "ease-out" },
    );
  }

  /** The rocket smokes when it is about to be destroyed. */
  function updateSmoke() {
    const { player } = game.state;
    if (player.health > LOW_HEALTH || game.time - player.lastSmokeTs < 130) {
      return;
    }
    player.lastSmokeTs = game.time;
    const smokeElt = document.createElement("div");
    smokeElt.textContent = "💨";
    applyStyle(smokeElt, {
      position: "absolute",
      left: player.x + Math.random() * player.width * 0.5 + "px",
      top: player.y + player.height * 0.4 + "px",
      fontSize: player.width * 0.5 + "px",
      lineHeight: "1",
      pointerEvents: "none",
      zIndex: "9",
    });
    gameArea.appendChild(smokeElt);
    smokeElt.animate(
      [
        { opacity: 0.8, rotate: "90deg" },
        { opacity: 0, rotate: "90deg", translate: "0 -45px", scale: 1.6 },
      ],
      { duration: 600, fill: "forwards" },
    ).onfinish = () => smokeElt.remove();
  }

  /** Stop everything for a very short time, to give weight to big kills. */
  function freeze(nbFrames) {
    game.state.freezeFrames = Math.max(game.state.freezeFrames, nbFrames);
    game.state.lastFreezeTs = game.time;
  }
}
