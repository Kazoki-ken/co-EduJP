const { test } = require('node:test');
const assert = require('node:assert/strict');
const { blocksAnswerPayload } = require('../src/lib/games.ts');
const { isAnswerCorrect: clientGrades } = require('../src/lib/answer-check.ts');
const { isAnswerCorrect: serverGrades } = require('../../backend/src/utils/answerCheck.ts');

const words = [
  { id: 'book', japaneseWord: '本', hiragana: 'ほん', meaning: 'Kitob' },
  { id: 'school', japaneseWord: '学校', hiragana: 'がっこう', meaning: 'Maktab' },
  { id: 'friend', japaneseWord: '友達', hiragana: 'ともだち', meaning: 'Do‘st' },
  { id: 'hello', japaneseWord: 'こんにちは', hiragana: 'こんにちは', meaning: 'Salom' },
];

test('correct choice-only answers pass the existing server grader at every session position, including repeated questions', () => {
  for (let question = 0; question < words.length * 3; question++) {
    const index = question % words.length;
    const word = words[index];
    const choice = word.meaning;
    const correct = clientGrades(word, choice, 'toMeaning');
    assert.equal(correct, true);
    const payload = blocksAnswerPayload(word, index, choice, correct);
    assert.equal(serverGrades(word, payload, index % 2 === 0 ? 'toMeaning' : 'toJapanese'), true,
      `question ${question + 1} must keep its correct result on the server`);
  }
});

test('wrong choices cannot unlock a correct server result at either position', () => {
  words.forEach((word, index) => {
    const choice = words[(index + 1) % words.length].meaning;
    const correct = clientGrades(word, choice, 'toMeaning');
    assert.equal(correct, false);
    const payload = blocksAnswerPayload(word, index, choice, correct);
    assert.equal(serverGrades(word, payload, index % 2 === 0 ? 'toMeaning' : 'toJapanese'), false);
  });
});
