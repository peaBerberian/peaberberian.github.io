const style = document.createElement("style");
style.textContent = `
@keyframes circle {
  0%   { transform: translate(5px, 0px); }
  25%  { transform: translate(0px, -5px); }
  50%  { transform: translate(-5px, 0px); }
  75%  { transform: translate(0px, 5px); }
  100% { transform: translate(5px, 0px); }
}
@keyframes upDown {
  0%   { transform: translate(0px, -5px); }
  100% { transform: translate(0px, 5px); }
}
@keyframes swing {
  0% {
    transform: rotate(-15deg);
  }
  100% {
    transform: rotate(15deg);
  }
}
@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
@keyframes powerupFloat {
  0%   { transform: translateY(0px) scale(1); }
  50%  { transform: translateY(-6px) scale(1.1); }
  100% { transform: translateY(0px) scale(1); }
}
@keyframes superPowerupGlow {
  0%   { box-shadow: 0 0 10px 3px #ffd700; filter: hue-rotate(0deg); }
  33%  { box-shadow: 0 0 18px 6px #00ffff; filter: hue-rotate(120deg); }
  66%  { box-shadow: 0 0 18px 6px #ff4dff; filter: hue-rotate(240deg); }
  100% { box-shadow: 0 0 10px 3px #ffd700; filter: hue-rotate(360deg); }
}
@keyframes shieldPulse {
  0%   { opacity: 0.3; }
  50%  { opacity: 0.7; }
  100% { opacity: 0.3; }
}
@keyframes diveEnemy {
  0%   { filter: brightness(1); }
  50%  { filter: brightness(2) hue-rotate(60deg); }
  100% { filter: brightness(1); }
}
`;
document.head.appendChild(style);
