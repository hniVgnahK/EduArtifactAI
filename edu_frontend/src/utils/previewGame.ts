import type { GamePreview, PlayerState, SubmitAnswer } from '../types/gameSession';

/** Local preview uses the same boards but never writes real scores or creates a room. */
export class PreviewGame {
  private state: PlayerState;
  private matched = new Set<number>();
  private cells: Record<string, string> = {};
  private started = Date.now();
  private indexStarted = this.started;
  private preview: GamePreview;
  constructor(preview: GamePreview) {
    this.preview = preview;
    const total = preview.source.questions?.length || preview.source.pairs?.length || preview.source.clues?.length || 0;
    this.state = { participantId: 'preview', roomCode: 'PREVIEW', title: preview.title, artifactType: preview.artifactType, roomStatus: 'PLAYING', completed: !total, score: 0, streak: 0, currentIndex: 0, totalItems: total, serverNow: new Date().toISOString(), deadline: this.deadline(), availableAt: null, content: {}, progress: {}, lastCorrect: null };
  }
  private seconds() { return this.preview.artifactType === 'SPEED_QUIZ' ? this.preview.source.timePerQuestion || 15 : this.preview.source.time_limit_seconds || (this.preview.artifactType === 'MATCHING_PAIR' ? 60 : 300); }
  private deadline() { return new Date(this.indexStarted + this.seconds() * 1000).toISOString(); }
  read(): PlayerState {
    const source = this.preview.source;
    const state = this.state;
    if (!state.completed && Date.now() >= Date.parse(state.deadline!)) this.answer({ submissionId: 'timeout', selectedAnswer: -1, finish: true });
    if (state.completed) state.content = {};
    else if (this.preview.artifactType === 'SPEED_QUIZ') {
      const question = source.questions?.[state.currentIndex];
      state.content = Date.now() < (state.availableAt ? Date.parse(state.availableAt) : 0) ? {} : { question: question && { question: question.question, options: question.options }, timePerQuestion: this.seconds() };
    } else if (this.preview.artifactType === 'MATCHING_PAIR') {
      const pairs = (source.pairs || []).filter(p => !this.matched.has(p.id));
      state.content = { terms: pairs.map(p => ({ id: `term-${p.id}`, text: p.term })), definitions: [...pairs].reverse().map(p => ({ id: `definition-${p.id}`, text: p.definition })) };
      state.progress = { matchedCount: this.matched.size };
    } else {
      state.content = { size: source.size, grid: source.grid?.map(({ letter: _letter, ...cell }) => cell), clues: source.clues?.map(({ answer, source_refs: _refs, ...clue }) => ({ ...clue, length: answer.length })) };
      state.progress = { cells: { ...this.cells } };
    }
    state.content.durationSeconds = this.seconds();
    state.serverNow = new Date().toISOString();
    const result = { ...state, content: { ...state.content } };
    state.lastCorrect = null;
    return result;
  }
  save(cells: Record<string, string>) { this.cells = { ...cells }; }
  answer(answer: SubmitAnswer) {
    if (this.state.completed) return;
    const state = this.state;
    if (this.preview.artifactType === 'SPEED_QUIZ') {
      const question = this.preview.source.questions?.[state.currentIndex];
      const correct = !!question && answer.selectedAnswer === question.answer_index && Date.now() < Date.parse(state.deadline!);
      state.lastCorrect = correct;
      state.streak = correct ? state.streak + 1 : 0;
      if (correct) state.score += 10 + Math.floor(5 * Math.max(0, 1 - (Date.now() - this.indexStarted) / (this.seconds() * 1000))) + 2 * Math.min(state.streak - 1, 5);
      state.currentIndex++;
      if (state.currentIndex >= state.totalItems) state.completed = true;
      else { this.indexStarted = Date.now() + 1500; state.availableAt = new Date(this.indexStarted).toISOString(); state.deadline = this.deadline(); }
    } else if (this.preview.artifactType === 'MATCHING_PAIR') {
      if (answer.finish) { state.completed = true; return; }
      const id = Number(answer.termId?.replace('term-', ''));
      const correct = answer.definitionId === `definition-${id}` && !this.matched.has(id);
      state.lastCorrect = correct;
      if (correct) { this.matched.add(id); state.score += 10; state.streak = this.matched.size; }
      if (this.matched.size === state.totalItems) { state.completed = true; state.score += Math.floor(5 * Math.max(0, 1 - (Date.now() - this.started) / (this.seconds() * 1000))); }
    } else {
      if (answer.cells) this.save(answer.cells);
      state.score = (this.preview.source.clues || []).reduce((score, clue) => {
        const actual = Array.from(clue.answer, (_, index) => this.cells[`${clue.start_row + (clue.direction === 'DOWN' ? index : 0)}:${clue.start_col + (clue.direction === 'ACROSS' ? index : 0)}`] || ' ').join('');
        return score + (actual.toLocaleUpperCase() === clue.answer.toLocaleUpperCase() ? 10 : 0);
      }, 0);
      state.completed = true;
    }
  }
}
