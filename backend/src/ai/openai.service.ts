import { HttpException, HttpStatus } from "@nestjs/common";
import type { Env } from "../config/env.js";

// The OpenAI call the front makes (spoken questions during the capture), with
// the key on this side (OPENAI_API_KEY; without it the route answers 503 and the
// front reads the questions with the browser's own voice). The model is fixed
// here and every input is capped: any signed-in user can reach this route,
// and each call is billed.

const OPENAI = "https://api.openai.com/v1";
const TIMEOUT_MS = 30_000;
const TTS_MODEL = "gpt-4o-mini-tts";

const MAX_TTS_TEXT = 2_000;
const MAX_TTS_INSTRUCTIONS = 1_500;
const VOICES = new Set(["alloy", "ash", "ballad", "coral", "echo", "fable", "nova", "onyx", "sage", "shimmer", "verse"]);

export class OpenAiService {
  constructor(
    private readonly env: Pick<Env, "openaiApiKey">,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  get configured(): boolean {
    return this.env.openaiApiKey !== null;
  }

  // Answers the MP3 as base64 ({ audio }), as the old proxy did.
  async speech(body: unknown): Promise<{ audio: string }> {
    const { text, voice, instructions } = parseSpeech(body);
    const res = await this.call("/audio/speech", { model: TTS_MODEL, input: text, voice, instructions });
    return { audio: Buffer.from(await res.arrayBuffer()).toString("base64") };
  }

  private async call(path: string, payload: unknown): Promise<Response> {
    if (!this.env.openaiApiKey) {
      throw new HttpException({ code: "E_OPENAI_NOT_CONFIGURED" }, HttpStatus.SERVICE_UNAVAILABLE);
    }
    let res: Response;
    try {
      res = await this.fetchImpl(`${OPENAI}${path}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${this.env.openaiApiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      console.error(`[openai] ${path} unreachable:`, (error as Error).message);
      throw new HttpException({ code: "E_OPENAI_FAILED" }, HttpStatus.BAD_GATEWAY);
    }
    if (!res.ok) {
      // OpenAI's body stays in the log: it can echo the request.
      console.error(`[openai] ${path} answered ${res.status}:`, (await res.text()).slice(0, 500));
      throw new HttpException({ code: "E_OPENAI_FAILED" }, HttpStatus.BAD_GATEWAY);
    }
    return res;
  }
}

function invalid(): HttpException {
  return new HttpException({ code: "E_INVALID_BODY" }, HttpStatus.BAD_REQUEST);
}

function parseSpeech(body: unknown): { text: string; voice: string; instructions: string } {
  const { text, voice, instructions } = (body ?? {}) as { text?: unknown; voice?: unknown; instructions?: unknown };
  if (typeof text !== "string" || !text.trim() || text.length > MAX_TTS_TEXT) throw invalid();
  if (voice !== undefined && (typeof voice !== "string" || !VOICES.has(voice))) throw invalid();
  if (instructions !== undefined && (typeof instructions !== "string" || instructions.length > MAX_TTS_INSTRUCTIONS)) {
    throw invalid();
  }
  return { text, voice: voice ?? "alloy", instructions: instructions ?? "" };
}
