"use client";

import { useSyncExternalStore } from "react";
import { EditorState, getEditorState, subscribeEditorState } from "@/lib/editor/editorCommands";

/** Whether the editor can undo or redo, and whether typewriter scrolling is on. */
export function useEditorState(): EditorState {
  return useSyncExternalStore(subscribeEditorState, getEditorState, getEditorState);
}
