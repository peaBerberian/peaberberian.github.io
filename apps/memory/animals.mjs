import { pickRandom, shuffleArray } from "./utils.mjs";

/** All animals, among which the ones of each game are randomly picked. */
const ANIMALS = [
  "🦜", // Polly wants a cracker etc. Not continuing this one's lyrics
  "🦚", // What a show-off that guy
  "🦩", // なんであいつらはピンク？
  "🐪",
  "🐫",
  "🐅",
  "🐆",
  "🦉",
  "🦤",
  "🐊", // Interior crocodile alligator, I drive a chevrolet movie theater
  "🐢",
  "🦎",
  "🐏", // Give your heart to someboooody, sooon, riiiight awayyyyy
  "🐑",
  "🐍",
  "🐙",
  "🐧",
  "🐀",
  "🐁",
  "🦀",
  "🐋",
  "🦭",
  "🐟",
  "🦪",
  "🦑", // I'd like to be etc.
  "🦐",
  "🦞",
  "🐬",
  "🐸",
  "🦈",
  "🐛",
  "🐞",
  "🐌",
  "🦘",
];

/**
 * Animals easily mistaken for one another, with the optional line said by the
 * last revealed one when that happens.
 */
export const LOOKALIKES = [
  {
    emojis: ["🐪", "🐫"],
    line: "WTF, a dromedary and a camel? They're nothing alike!",
  },
  { emojis: ["🐅", "🐆"], line: "Stripes: breakfast. Spots: leggings." },
  { emojis: ["🐀", "🐁"], line: "Wrong: One is cuter than the other" },
];

/**
 * Pick the animals of a game, among which there are always lookalikes.
 * @param {number} nbPairs - At most the number of animals.
 * @returns {Array.<string>} - Shuffled emojis, each of them being there twice.
 */
export function pickAnimals(nbPairs) {
  const lookalikes = pickRandom(LOOKALIKES).emojis;
  const others = ANIMALS.filter((emoji) => !lookalikes.includes(emoji));
  const picked = [...lookalikes, ...shuffleArray(others)].slice(0, nbPairs);
  return shuffleArray([...picked, ...picked]);
}
