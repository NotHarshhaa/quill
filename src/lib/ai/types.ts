export type AIProvider = "webgpu" | "window_ai" | "heuristic";

export type AIAction = "summarize" | "action_items" | "polish" | "tags";

export interface AIModelProgress {
  status: "idle" | "downloading" | "loading" | "ready" | "error";
  /** 0 to 100, of the file that is being downloaded. */
  progress?: number;
}
