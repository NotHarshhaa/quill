import { env, pipeline, type TextGenerationPipeline } from "@huggingface/transformers";

// The model comes from Hugging Face once and stays in the browser's cache
env.allowLocalModels = false;
env.useBrowserCache = true;

const MODEL_ID = "HuggingFaceTB/SmolLM2-135M-Instruct";

type Device = "webgpu" | "wasm";

let generator: TextGenerationPipeline | null = null;

async function load(device: Device) {
  self.postMessage({ type: "status", data: { status: "loading" } });
  generator = await pipeline("text-generation", MODEL_ID, {
    device,
    dtype: "q4",
    progress_callback: (data) => self.postMessage({ type: "progress", data }),
  });
  self.postMessage({ type: "status", data: { status: "ready" } });
  return generator;
}

async function getGenerator() {
  if (generator) return generator;
  if (!("gpu" in navigator)) return load("wasm");
  try {
    return await load("webgpu");
  } catch (error) {
    console.warn("The graphics card cannot run the model, using the processor:", error);
    return load("wasm");
  }
}

self.addEventListener("message", async ({ data }: MessageEvent) => {
  const { id, type, prompt, maxNewTokens } = data;
  try {
    const generate = await getGenerator();
    if (type === "preload") {
      self.postMessage({ id, type: "done", result: "" });
      return;
    }
    const output = await generate(
      [
        {
          role: "system",
          content:
            "You are a concise offline writing assistant for Quill note-taking app. Always output clean Markdown directly without conversational filler.",
        },
        { role: "user", content: prompt },
      ],
      { max_new_tokens: maxNewTokens, do_sample: false }
    );
    const [first] = output as { generated_text: { content: string }[] }[];
    self.postMessage({ id, type: "done", result: first.generated_text.at(-1)?.content.trim() ?? "" });
  } catch (error) {
    self.postMessage({ id, type: "done", error: error instanceof Error ? error.message : String(error) });
  }
});
