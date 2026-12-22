import { previewPathPrefix } from "@/lib/preview-path-prefix";
import { parseDisplayTonnes } from "./preprocess.ts";

type Worker = import("tesseract.js").Worker;

let workerPromise: Promise<Worker> | null = null;
let failed = false;

function asset(path: string): string {
  const prefix = previewPathPrefix(window.location.hostname, window.location.pathname) ?? "";
  return `${prefix}${path}`;
}

async function getWorker(): Promise<Worker> {
  if (workerPromise) return workerPromise;
  workerPromise = (async () => {
    const { createWorker } = await import("tesseract.js");
    const worker = await createWorker("eng", 1, {
      workerPath: asset("/ocr/worker.min.js"),
      corePath: asset("/ocr/core"),
      langPath: asset("/ocr/lang"),
      workerBlobURL: true,
    });
    await worker.setParameters({
      tessedit_char_whitelist: "0123456789.",
      tessedit_pageseg_mode: "7",
    });
    return worker;
  })().catch((error: unknown) => {
    workerPromise = null;
    failed = true;
    throw error;
  });
  return workerPromise;
}

export function publicAsset(path: string): string {
  if (typeof window === "undefined") return path;
  return asset(path);
}

export async function recognizeCanvas(canvas: HTMLCanvasElement): Promise<{
  raw: string;
  value: number | null;
  confidence: number;
  readable: boolean;
}> {
  const worker = await getWorker();
  const { data } = await worker.recognize(canvas);
  const raw = (data.text || "").trim();
  const parsed = parseDisplayTonnes(raw);
  let confidence = Number.isFinite(data.confidence) ? data.confidence : 0;
  if (parsed.insertedDecimal) confidence = Math.max(0, confidence - 8);
  const readable = parsed.value != null && confidence >= 35 && raw.length > 0;
  return { raw, value: parsed.value, confidence: Math.round(confidence), readable };
}

export async function warmupOcr(): Promise<void> {
  await getWorker();
}
