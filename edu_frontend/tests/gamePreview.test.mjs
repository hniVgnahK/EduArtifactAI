import test from 'node:test';
import assert from 'node:assert/strict';
import { PreviewGame } from '../src/utils/previewGame.ts';
import { newSubmissionId } from '../src/utils/submissionId.ts';

const questions = [{ question: 'What is TCP?', options: ['Reliable', 'Disk', 'CPU', 'GPU'], answer_index: 0 }, { question: 'What is UDP?', options: ['Disk', 'Datagram', 'CPU', 'GPU'], answer_index: 1 }];

test('quiz preview hides answers and rewards a streak', () => {
  const game = new PreviewGame({ title: 'Quiz', artifactType: 'SPEED_QUIZ', source: { questions, timePerQuestion: 30 } });
  assert.equal(game.read().content.question.answer_index, undefined);
  game.answer({ submissionId: newSubmissionId(), selectedAnswer: 0 });
  const first = game.read().score;
  game.answer({ submissionId: newSubmissionId(), selectedAnswer: 1 });
  const done = game.read();
  assert.equal(done.completed, true);
  assert.equal(done.streak, 2);
  assert.ok(done.score - first > first);
});

test('matching preview keeps incorrect pairs and removes a correct pair', () => {
  const game = new PreviewGame({ title: 'Pairs', artifactType: 'MATCHING_PAIR', source: { pairs: [{ id: 1, term: 'TCP', definition: 'Reliable' }, { id: 2, term: 'UDP', definition: 'Datagram' }] } });
  game.answer({ submissionId: newSubmissionId(), termId: 'term-1', definitionId: 'definition-2' });
  assert.equal(game.read().score, 0);
  assert.equal(game.read().content.terms.length, 2);
  game.answer({ submissionId: newSubmissionId(), termId: 'term-1', definitionId: 'definition-1' });
  assert.equal(game.read().score, 10);
  assert.equal(game.read().content.terms.length, 1);
});

test('crossword preview retains cells and grades words on submit', () => {
  const game = new PreviewGame({ title: 'Crossword', artifactType: 'CROSSWORD', source: { size: 10, grid: [{ row: 0, col: 0, letter: 'T', is_start: true }], clues: [{ id: 1, number: 1, answer: 'TCP', clue: 'Reliable protocol', start_row: 0, start_col: 0, direction: 'ACROSS' }] } });
  const state = game.read();
  assert.equal(state.content.grid[0].letter, undefined);
  assert.equal(state.content.clues[0].answer, undefined);
  game.save({ '0:0': 'T', '0:1': 'C', '0:2': 'P' });
  assert.equal(game.read().progress.cells['0:0'], 'T');
  game.answer({ submissionId: newSubmissionId(), finish: true });
  assert.equal(game.read().score, 10);
});

test('submission IDs are unique valid UUIDs without randomUUID', () => {
  const ids = new Set(Array.from({ length: 100 }, () => newSubmissionId()));
  assert.equal(ids.size, 100);
  for (const id of ids) assert.match(id, /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
});
