const pictureWords = [
  ['cat', '🐱'], ['dog', '🐶'], ['sun', '☀️'], ['hat', '🎩'],
  ['pig', '🐷'], ['bus', '🚌'], ['cup', '🥤'], ['bed', '🛏️'],
  ['fox', '🦊'], ['bug', '🐞'], ['bat', '🦇'], ['pen', '🖊️'],
  ['bee', '🐝'], ['hen', '🐔'], ['van', '🚐'], ['web', '🕸️'],
  ['nut', '🥜'], ['map', '🗺️'], ['egg', '🥚'], ['owl', '🦉'],
  ['key', '🔑'], ['box', '📦'], ['cow', '🐮'], ['ant', '🐜']
];
const shapes = ['●', '▲', '■', '◆', '★', '♥'];
const alphabet = [...'abcdefghijklmnopqrstuvwxyz'];
const numbers = Array.from({ length: 11 }, (_, n) => String(n));

function choose(items, random) {
  return items.splice(Math.floor(random() * items.length), 1)[0];
}

export function createLessonDeck(random = Math.random) {
  const lessonsByTopic = [
    pictureWords.map(([word, picture]) => ({
      topic: 'Spell the word', picture, word, answers: [...word], choices: alphabet, success: 'You spelled ' + word + '!'
    })),
    ['🍎', '🌼', '🐟', '🍓'].flatMap(picture => numbers.slice(1, 7).map(answer => ({
      topic: 'How many?', clue: (picture + ' ').repeat(Number(answer)).trim(),
      ariaClue: 'Count the ' + ({ '🍎': 'apples', '🌼': 'flowers', '🐟': 'fish', '🍓': 'strawberries' })[picture],
      answers: [answer], choices: numbers.slice(1, 9), success: 'You counted ' + answer + '!'
    }))),
    [1, 2, 3, 4].flatMap(a => [1, 2, 3].flatMap(b => [
      { topic: 'Add', clue: a + ' + ' + b + ' = ?', answers: [String(a + b)], choices: numbers, success: a + ' + ' + b + ' = ' + (a + b) },
      { topic: 'Take away', clue: (a + b) + ' − ' + b + ' = ?', answers: [String(a)], choices: numbers, success: (a + b) + ' − ' + b + ' = ' + a }
    ])),
    shapes.flatMap((a, i) => [1, 2].flatMap(offset => {
      const b = shapes[(i + offset) % shapes.length];
      return [
        { topic: 'What comes next?', clue: [a, b, a, b, '?'].join(' '), answers: [a], choices: shapes, success: 'Pattern found!' },
        { topic: 'What comes next?', clue: [a, a, b, a, a, '?'].join(' '), answers: [b], choices: shapes, success: 'Pattern found!' }
      ];
    }))
  ];
  let remaining = [], topic = 0, lastLesson;
  return () => {
    if (!remaining.some(bucket => bucket.length)) remaining = lessonsByTopic.map(lessons => lessons.slice());
    while (!remaining[topic].length) topic = (topic + 1) % remaining.length;
    const bucket = remaining[topic];
    const previous = bucket.length > 1 ? bucket.indexOf(lastLesson) : -1;
    if (previous >= 0) bucket.splice(previous, 1);
    const lesson = choose(bucket, random);
    if (previous >= 0) bucket.push(lastLesson);
    topic = (topic + 1) % remaining.length;
    lastLesson = lesson;
    return lesson;
  };
}

export function createWordFlight(random = Math.random, getLesson = createLessonDeck(random)) {
  const game = {
    distance: 0, x: 0, target: 0, rows: [], answerIndex: 0, completed: 0, lesson: getLesson(),
    steer(direction) { this.selectLane(this.target + direction); },
    selectLane(lane) { this.target = Math.max(-1, Math.min(1, lane)); },
    step
  };
  let lastLane, quietTime = 0;
  addRow();
  return game;

  function addRow() {
    const { answers, choices } = game.lesson;
    const answer = answers[game.answerIndex];
    const lane = choose([-1, 0, 1].filter(lane => lane !== lastLane), random);
    lastLane = lane;
    const distractors = choices.filter(choice => !answers.includes(choice));
    const tiles = [-1, 0, 1].map(position => position === lane ? answer : choose(distractors, random));
    game.rows = [{ z: 20, tiles, lane }];
  }

  function step(dt) {
    game.x += (game.target - game.x) * (1 - Math.exp(-12 * dt));
    game.distance += dt * 5.6;
    if (!game.rows.length) {
      if ((quietTime -= dt) > 0) return;
      if (game.answerIndex === game.lesson.answers.length) {
        game.lesson = getLesson();
        game.answerIndex = 0;
      }
      addRow();
      return 'ready';
    }
    const row = game.rows[0];
    row.z -= dt * 5.6;
    if (row.z > 0) return;

    game.rows = [];
    quietTime = 0.65;
    if (Math.abs(game.x - row.lane) > 0.48) return 'retry';
    game.answerIndex++;
    if (game.answerIndex < game.lesson.answers.length) return 'letter';

    game.completed++;
    quietTime = 1.4;
    return 'solved';
  }
}
