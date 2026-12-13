import { AIAction, AIModelProgress, AIProvider } from "./types";
import {
  heuristicExtractActions,
  heuristicExtractTags,
  heuristicSummarize,
  polishMarkdown,
} from "./heuristic";

const PROVIDER_KEY = "quill_ai_preferred_provider";
/** How long the model may take before the built-in rules step in. */
const GENERATE_TIMEOUT = 25000;

type ModelAction = Exclude<AIAction, "polish">;

/** The model that some browsers bring along. */
interface BrowserModel {
  availability(): Promise<string>;
  create(options: { initialPrompts: { role: "system"; content: string }[] }): Promise<{
    prompt(text: string): Promise<string>;
    destroy(): void;
  }>;
}

const getBrowserModel = () =>
  typeof window === "undefined"
    ? undefined
    : (window as Window & { LanguageModel?: BrowserModel }).LanguageModel;

function buildPrompt(action: ModelAction, markdown: string): string {
  const text = markdown.slice(0, 1500); // A small model cannot take in more
  switch (action) {
    case "summarize":
      return `Summarize the following notes into 2 to 3 concise bullet points:\n\n${text}`;
    case "action_items":
      return `Extract actionable tasks from this note into a markdown checklist using "- [ ] task" syntax:\n\n${text}`;
    case "tags":
      return `List 3 to 5 relevant hashtags (e.g. #project #meeting) for this text:\n\n${text}`;
  }
}

function runRules(action: AIAction, markdown: string): string {
  switch (action) {
    case "summarize":
      return heuristicSummarize(markdown);
    case "action_items":
      return heuristicExtractActions(markdown);
    case "tags":
      return heuristicExtractTags(markdown).join(" ");
    case "polish":
      return polishMarkdown(markdown);
  }
}

class AIEngine {
  private worker: Worker | null = null;
  private requests = new Map<
    string,
    { resolve: (result: string) => void; reject: (error: Error) => void }
  >();
  private requestCount = 0;
  private listeners = new Set<(progress: AIModelProgress) => void>();
  private progress: AIModelProgress = { status: "idle" };
  private provider: AIProvider = "heuristic";

  constructor() {
    if (typeof window === "undefined") return;
    // The model is an 85 MB download, so it is only used once someone picks it
    const saved = localStorage.getItem(PROVIDER_KEY);
    if (saved === "webgpu" || saved === "window_ai") this.provider = saved;
  }

  getPreferredProvider(): AIProvider {
    return this.provider;
  }

  setPreferredProvider(provider: AIProvider) {
    this.provider = provider;
    localStorage.setItem(PROVIDER_KEY, provider);
  }

  subscribe(listener: (progress: AIModelProgress) => void): () => void {
    this.listeners.add(listener);
    listener(this.progress);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(progress: AIModelProgress) {
    this.progress = progress;
    this.listeners.forEach((listener) => listener(progress));
  }

  async hasBrowserModel(): Promise<boolean> {
    try {
      const availability = await getBrowserModel()?.availability();
      return !!availability && availability !== "unavailable";
    } catch {
      return false;
    }
  }

  private getWorker(): Worker {
    if (this.worker) return this.worker;
    const worker = new Worker(new URL("./ai.worker.ts", import.meta.url), { type: "module" });

    worker.onmessage = ({ data: { id, type, data, result, error } }: MessageEvent) => {
      if (type === "status") {
        this.notify(data);
      } else if (type === "progress") {
        if (data.status === "progress" && data.total) {
          this.notify({ status: "downloading", progress: (data.loaded / data.total) * 100 });
        }
      } else {
        const request = this.requests.get(id);
        this.requests.delete(id);
        if (error) request?.reject(new Error(error));
        else request?.resolve(result);
      }
    };
    worker.onerror = () => {
      worker.terminate();
      this.worker = null;
      this.requests.forEach(({ reject }) => reject(new Error("The local model stopped working")));
      this.requests.clear();
    };
    this.worker = worker;
    return worker;
  }

  private ask(message: { type: "preload" | "generate"; prompt?: string; maxNewTokens?: number }) {
    return new Promise<string>((resolve, reject) => {
      const id = String(++this.requestCount);
      const worker = this.getWorker();
      this.requests.set(id, { resolve, reject });
      worker.postMessage({ id, ...message });
    });
  }

  /** Download the model ahead of time. */
  async preloadModel(): Promise<void> {
    this.notify({ status: "downloading", progress: 0 });
    try {
      await this.ask({ type: "preload" });
      this.notify({ status: "ready" });
    } catch (error) {
      console.error(error);
      this.notify({ status: "error" });
    }
  }

  /** Run a writing tool. The built-in rules step in when a model does not answer. */
  async execute(action: AIAction, markdown: string): Promise<string> {
    // Tidying replaces the whole note, and a model only sees the start of it
    if (this.provider === "heuristic" || action === "polish") return runRules(action, markdown);
    try {
      return this.provider === "window_ai"
        ? await this.askBrowserModel(buildPrompt(action, markdown))
        : await this.askLocalModel(action, markdown);
    } catch (error) {
      console.warn("The model gave no answer, using the built-in rules:", error);
      return runRules(action, markdown);
    }
  }

  private async askLocalModel(action: ModelAction, markdown: string): Promise<string> {
    let timer = 0;
    const timeout = new Promise<never>((_, reject) => {
      timer = window.setTimeout(() => reject(new Error("The model took too long")), GENERATE_TIMEOUT);
    });
    try {
      return await Promise.race([
        this.ask({
          type: "generate",
          prompt: buildPrompt(action, markdown),
          maxNewTokens: action === "tags" ? 48 : 200,
        }),
        timeout,
      ]);
    } finally {
      window.clearTimeout(timer);
    }
  }

  private async askBrowserModel(prompt: string): Promise<string> {
    const session = await getBrowserModel()!.create({
      initialPrompts: [
        {
          role: "system",
          content:
            "You are a concise assistant for a markdown notes app. Output markdown directly without preamble.",
        },
      ],
    });
    try {
      return (await session.prompt(prompt)).trim();
    } finally {
      session.destroy();
    }
  }
}

export const aiEngine = new AIEngine();
