/* Trivia Studio - the built-in sample quiz, so a first-time user has something to play and copy.
   Its pictures are drawn here as small SVGs (an emoji on a gradient), so no image files are needed. */
(function (TS) {
  'use strict';

  TS.emojiArt = function (emoji, c1, c2) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>
<rect width="800" height="450" fill="url(#g)"/>
<circle cx="660" cy="70" r="130" fill="#fff" opacity=".13"/><circle cx="110" cy="410" r="170" fill="#fff" opacity=".1"/>
<text x="400" y="300" font-size="240" text-anchor="middle" font-family="Segoe UI Emoji, Apple Color Emoji, Noto Color Emoji, sans-serif">${emoji}</text>
</svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  };

  const A = (...list) => list.map(x => (typeof x === 'string' ? { text: x, correct: false } : { text: x[0], correct: true }));

  TS.sampleQuiz = function () {
    const art = TS.emojiArt;
    const quiz = TS.newQuiz({ title: 'Fun Facts Challenge', description: 'A quick tour of planets, animals and myths. A good one to play first, then change to make it yours.' });
    const q = (over) => Object.assign(TS.newQuestion(over.type || 'choice'), over);
    quiz.questions = [
      q({ type: 'slide', text: 'Welcome to the Fun Facts Challenge!', note: 'Answer fast: quicker answers score more points.', image: art('🎉', '#ffd166', '#ef476f') }),
      q({ text: 'Which planet is known as the Red Planet?', image: art('🪐', '#ff9a8b', '#ff6a88'), answers: A('Venus', ['Mars'], 'Jupiter', 'Saturn'), note: 'Mars looks red because of iron oxide (rust) in its soil.' }),
      q({ type: 'truefalse', text: 'An octopus has three hearts.', image: art('🐙', '#a18cd1', '#fbc2eb'), answers: A(['True'], 'False'), time: 10, note: 'Two hearts pump blood to the gills, one to the rest of the body.' }),
      q({ text: 'What is the largest ocean on Earth?', image: art('🌊', '#30cfd0', '#330867'), answers: A('Atlantic', 'Indian', ['Pacific'], 'Arctic') }),
      q({ type: 'typed', text: 'What is the chemical symbol for gold?', image: art('🥇', '#f6d365', '#fda085'), accepted: ['Au'], note: 'It comes from the Latin word "aurum".' }),
      q({ text: 'How many legs does a spider have?', image: art('🕷️', '#434343', '#8e9eab'), answers: A('6', ['8'], '10', '12'), time: 10, points: 'double' }),
      q({ type: 'truefalse', text: 'The Great Wall of China is visible from the Moon with the naked eye.', image: art('🧱', '#c79081', '#dfa579'), answers: A('True', ['False']), note: 'A myth: the wall is far too narrow to see from that far away.' }),
      q({ text: 'Which instrument usually has 88 keys?', image: art('🎹', '#667eea', '#764ba2'), answers: A('Guitar', 'Violin', ['Piano'], 'Flute') }),
      q({ text: 'Which of these are mammals? (more than one is right)', image: art('🐬', '#43cea2', '#185a9d'), answers: A(['Dolphin'], 'Shark', ['Bat'], 'Penguin'), time: 30, note: 'Dolphins and bats are mammals; sharks are fish and penguins are birds.' })
    ];
    return quiz;
  };

  // A small board game (Jeopardy-style): 4 topics x 3 point values. Each question sits on one square.
  TS.sampleBoard = function () {
    const quiz = TS.newQuiz({
      title: 'Brain Board', description: 'Pick a topic and a value. Harder questions are worth more points.',
      style: 'board', board: { categories: ['Space', 'Animals', 'Geography', 'Food'], values: [100, 200, 300] }
    });
    const q = (c, r, over) => Object.assign(TS.newQuestion(over.type || 'choice'), over, { cell: { c, r } });
    quiz.questions = [
      q(0, 0, { text: 'Which planet is closest to the Sun?', answers: A(['Mercury'], 'Venus', 'Earth', 'Mars') }),
      q(0, 1, { type: 'typed', text: 'How many planets are in our solar system?', accepted: ['8', 'eight'], note: 'Pluto was reclassified as a dwarf planet in 2006.' }),
      q(0, 2, { type: 'typed', text: 'What is the name of the galaxy we live in?', accepted: ['Milky Way', 'The Milky Way'] }),
      q(1, 0, { text: 'What is the largest animal ever known to have lived?', answers: A('African elephant', ['Blue whale'], 'Megalodon', 'Giraffe') }),
      q(1, 1, { type: 'truefalse', text: 'A group of lions is called a pride.', answers: A(['True'], 'False') }),
      q(1, 2, { text: 'Which bird is the fastest animal when diving?', answers: A('Golden eagle', ['Peregrine falcon'], 'Ostrich', 'Swift'), note: 'In a dive it can pass 300 km/h.' }),
      q(2, 0, { text: 'What is the capital of Japan?', answers: A('Kyoto', 'Osaka', ['Tokyo'], 'Seoul') }),
      q(2, 1, { text: 'On which continent is the Sahara Desert?', answers: A('Asia', ['Africa'], 'Australia', 'South America') }),
      q(2, 2, { text: 'Mount Everest sits on the border of Nepal and which other country?', answers: A('India', 'Bhutan', ['China'], 'Pakistan') }),
      q(3, 0, { text: 'What is the main ingredient of guacamole?', answers: A(['Avocado'], 'Pea', 'Cucumber', 'Lime') }),
      q(3, 1, { type: 'truefalse', text: 'Botanically, a tomato is a fruit.', answers: A(['True'], 'False') }),
      q(3, 2, { text: 'Paella is a traditional dish from which country?', answers: A('Italy', 'Mexico', 'Portugal', ['Spain']) })
    ];
    return quiz;
  };

  // A blank board: 4 topics x 5 values, with one empty question on the first square.
  TS.blankBoard = function () {
    const quiz = TS.newQuiz({ title: 'Untitled board', style: 'board', board: TS.newBoard(4, 5) });
    quiz.questions[0].cell = { c: 0, r: 0 };
    return quiz;
  };
})(window.TS);
