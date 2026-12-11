import { HttpException } from "@nestjs/common";
import { OpenAiService } from "./openai.service.js";

const env = { openaiApiKey: "sk-test" };

function fakeFetch(answer: Response | Error) {
  const calls: { url: string; body: Record<string, unknown>; auth: string | null }[] = [];
  const impl: typeof fetch = async (input, init) => {
    const req = new Request(input, init);
    calls.push({ url: req.url, body: await req.json(), auth: req.headers.get("authorization") });
    if (answer instanceof Error) throw answer;
    return answer;
  };
  return { impl, calls };
}

async function codeOf(promise: Promise<unknown>): Promise<{ status: number; code: string }> {
  try {
    await promise;
  } catch (error) {
    const e = error as HttpException;
    return { status: e.getStatus(), code: (e.getResponse() as { code: string }).code };
  }
  throw new Error("expected a rejection");
}

describe("OpenAiService.speech", () => {
  it("returns the audio as base64 and defaults the voice", async () => {
    const { impl, calls } = fakeFetch(new Response(new Uint8Array([1, 2, 3])));
    const res = await new OpenAiService(env, impl).speech({ text: "¿Cómo te sientes?" });
    expect(res).toEqual({ audio: Buffer.from([1, 2, 3]).toString("base64") });
    expect(calls[0].url).toBe("https://api.openai.com/v1/audio/speech");
    expect(calls[0].body).toMatchObject({ model: "gpt-4o-mini-tts", input: "¿Cómo te sientes?", voice: "alloy" });
  });

  it("refuses an unknown voice, an empty text and an oversized text", async () => {
    const { impl, calls } = fakeFetch(new Response(""));
    const service = new OpenAiService(env, impl);
    for (const body of [{ text: "" }, { text: "x".repeat(2_001) }, { text: "x", voice: "robot" }, { text: "x", instructions: 3 }]) {
      expect(await codeOf(service.speech(body))).toEqual({ status: 400, code: "E_INVALID_BODY" });
    }
    expect(calls).toHaveLength(0);
  });
});

describe("OpenAiService errors", () => {
  it("answers 502 without OpenAI's body when OpenAI fails", async () => {
    const { impl } = fakeFetch(new Response("quota exceeded for org-secret", { status: 429 }));
    const err = await codeOf(new OpenAiService(env, impl).speech({ text: "x" }));
    expect(err).toEqual({ status: 502, code: "E_OPENAI_FAILED" });
  });

  it("answers 503 when no key is configured", async () => {
    const { impl, calls } = fakeFetch(Response.json({}));
    const service = new OpenAiService({ openaiApiKey: null }, impl);
    expect(service.configured).toBe(false);
    expect(await codeOf(service.speech({ text: "x" }))).toEqual({ status: 503, code: "E_OPENAI_NOT_CONFIGURED" });
    expect(calls).toHaveLength(0);
  });
});
