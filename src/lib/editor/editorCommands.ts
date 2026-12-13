"use client";

/**
 * Lets the menus and bars around the editor run its commands and show its state,
 * without moving that state out of the editor.
 */
export type EditorCommand =
  | "focus"
  | "find"
  | "typewriter"
  | "undo"
  | "redo"
  | "bold"
  | "italic"
  | "bullet"
  | "checklist"
  | "link";

const EDITOR_COMMAND_EVENT = "quill:editor-command";
const EDITOR_STATE_EVENT = "quill:editor-state";

export function emitEditorCommand(command: EditorCommand): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<EditorCommand>(EDITOR_COMMAND_EVENT, { detail: command })
  );
}

export function subscribeEditorCommands(
  handler: (command: EditorCommand) => void
): () => void {
  const listener = (event: Event) => {
    handler((event as CustomEvent<EditorCommand>).detail);
  };
  window.addEventListener(EDITOR_COMMAND_EVENT, listener);
  return () => window.removeEventListener(EDITOR_COMMAND_EVENT, listener);
}

export interface EditorState {
  canUndo: boolean;
  canRedo: boolean;
  typewriter: boolean;
}

const EMPTY_EDITOR_STATE: EditorState = {
  canUndo: false,
  canRedo: false,
  typewriter: false,
};

let currentEditorState: EditorState = EMPTY_EDITOR_STATE;

export function getEditorState(): EditorState {
  return currentEditorState;
}

export function setEditorState(patch: Partial<EditorState>): void {
  currentEditorState = { ...currentEditorState, ...patch };
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<EditorState>(EDITOR_STATE_EVENT, { detail: currentEditorState })
  );
}

export function subscribeEditorState(
  handler: (state: EditorState) => void
): () => void {
  const listener = (event: Event) => {
    handler((event as CustomEvent<EditorState>).detail);
  };
  window.addEventListener(EDITOR_STATE_EVENT, listener);
  return () => window.removeEventListener(EDITOR_STATE_EVENT, listener);
}
