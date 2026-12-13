import { TextState } from "./edits";

const MAX_STEPS = 200;
/** Typing without a longer pause than this is undone in one step. */
const TYPING_PAUSE = 700;

/** The undo and redo steps of one note. */
export class EditHistory {
  private past: TextState[] = [];
  private future: TextState[] = [];
  private lastTyped = 0;

  constructor(private present: TextState) {}

  get text() {
    return this.present.text;
  }

  get canUndo() {
    return this.past.length > 0;
  }

  get canRedo() {
    return this.future.length > 0;
  }

  /** Remember the caret, so undoing the next change brings it back here. */
  select(start: number, end: number) {
    this.present = { ...this.present, start, end };
  }

  record(next: TextState, { typing = false, now = Date.now() } = {}) {
    if (next.text === this.present.text) {
      this.present = next;
      return;
    }
    if (!typing || now - this.lastTyped > TYPING_PAUSE) {
      this.past = [...this.past, this.present].slice(-MAX_STEPS);
    }
    this.lastTyped = typing ? now : 0;
    this.present = next;
    this.future = [];
  }

  undo(): TextState | null {
    const previous = this.past.pop();
    if (!previous) return null;
    this.future.push(this.present);
    this.lastTyped = 0;
    this.present = previous;
    return previous;
  }

  redo(): TextState | null {
    const next = this.future.pop();
    if (!next) return null;
    this.past.push(this.present);
    this.lastTyped = 0;
    this.present = next;
    return next;
  }
}
