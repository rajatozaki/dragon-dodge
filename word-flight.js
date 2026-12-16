// Short consonant-vowel-consonant words with recognizable picture clues.
const words = [
  ['cat', '🐱'], ['dog', '🐶'], ['sun', '☀️'], ['hat', '🎩'],
  ['pig', '🐷'], ['bus', '🚌'], ['cup', '🥤'], ['bed', '🛏️'],
  ['fox', '🦊'], ['bug', '🐞'], ['bat', '🦇'], ['pen', '🖊️']
];
const alphabet = 'abcdefghijklmnopqrstuvwxyz';
export const wordsPerFlight = 3;

export function createWordFlight(random = Math.random) {
  const pool = words.slice();
  const completed = [];
  const game = {
    distance: 0, x: 0, target: 0, rows: [], letterIndex: 0, completed,
    steer(direction) { this.selectLane(this.target + direction); },
    selectLane(lane) { this.target = Math.max(-1, Math.min(1, lane)); },
    nextWord,
    step
  };
  let lastLane, quietTime;
  nextWord();
  return game;

  function nextWord() {
    [game.word, game.picture] = pool.splice(Math.floor(random() * pool.length), 1)[0];
    game.letterIndex = 0;
    lastLane = null;
    quietTime = 0;
    addRow();
  }

  function addRow() {
    const letter = game.word[game.letterIndex];
    const lanes = [-1, 0, 1].filter(lane => lane !== lastLane);
    const lane = lanes[Math.floor(random() * lanes.length)];
    lastLane = lane;
    const distractors = [...alphabet].filter(char => !game.word.includes(char));
    const tiles = [-1, 0, 1].map(position => position === lane
      ? letter
      : distractors.splice(Math.floor(random() * distractors.length), 1)[0]);
    game.rows = [{ z: 20, tiles, lane }];
  }

  function step(dt) {
    game.x += (game.target - game.x) * (1 - Math.exp(-12 * dt));
    game.distance += dt * 5.6;
    if (game.rows.length === 0) {
      if (game.letterIndex < game.word.length && (quietTime -= dt) <= 0) {
        addRow();
        return 'ready';
      }
      return;
    }
    const row = game.rows[0];
    row.z -= dt * 5.6;
    if (row.z > 0) return;

    game.rows = [];
    quietTime = 0.8;
    if (Math.abs(game.x - row.lane) > 0.48) return 'retry';
    game.letterIndex++;
    if (game.letterIndex < game.word.length) return 'letter';
    completed.push([game.word, game.picture]);
    return 'word';
  }
}
