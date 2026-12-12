import { z } from "zod";
import { JobError } from "./errors";

type AskOptions = {
  /** "low" for live requests, higher when quality matters more than seconds. */
  effort?: "low" | "medium" | "high";
  timeoutMs?: number;
  /**
   * Tries when the network or the API fails for a moment. 3 for live requests;
   * more when nobody waits in front of the screen and a new start costs minutes.
   */
  attempts?: number;
  /** Pictures for the model to look at, as data URLs. Sent small ("low" detail). */
  images?: string[];
  /** Ends the request, the waits between tries and the second ask when it aborts. */
  signal?: AbortSignal;
};

type ApiAnswer = {
  status?: string;
  incomplete_details?: { reason?: string } | null;
  output?: { type: string; content?: { type: string; text?: string; refusal?: string }[] }[];
  usage?: { input_tokens: number; output_tokens: number };
};

const MODEL = "gpt-6.2-sol";

/**
 * Asks the OpenAI API for JSON that matches the zod schema. The key stays on the
 * machine with the worker. Retries once when the answer does not match the schema.
 */
export async function askJson<T>(
  system: string,
  user: string,
  schema: z.ZodType<T>,
  options: AskOptions = {},
): Promise<T> {
  const jsonSchema = z.toJSONSchema(schema, { target: "draft-7" });
  let prompt = user;
  for (let attempt = 1; ; attempt++) {
    const answer = schema.safeParse(await callApi(system, prompt, jsonSchema, options));
    if (answer.success) return answer.data;
    const problems = z.prettifyError(answer.error);
    options.signal?.throwIfAborted();
    if (attempt === 2) throw new Error(`The model returned invalid JSON twice: ${problems}`);
    prompt = `${user}\n\nYour previous answer was rejected:\n${problems}\nAnswer again.`;
  }
}

async function callApi(
  system: string,
  user: string,
  jsonSchema: object,
  { effort = "low", timeoutMs = 120_000, attempts = 3, images = [], signal }: AskOptions,
): Promise<unknown> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new JobError("Lipsește OPENAI_API_KEY pe calculatorul cu workerul.");
  // An old .env.local may still name a Claude model.
  const chosen = process.env.LLM_MODEL;
  const body = JSON.stringify({
    model: chosen?.startsWith("gpt-") ? chosen : MODEL,
    instructions: system,
    input: images.length ? withImages(user, images) : user,
    reasoning: { effort },
    text: { format: { type: "json_schema", name: "answer", strict: true, schema: jsonSchema } },
    store: false,
  });

  for (let attempt = 1; ; attempt++) {
    let status: number | undefined;
    let reason: string;
    try {
      const response = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
        body,
        signal: requestSignal(timeoutMs, signal),
      });
      if (response.ok) return read((await response.json()) as ApiAnswer);
      status = response.status;
      reason = (await response.text()).slice(0, 300);
    } catch (error) {
      if (error instanceof JobError || error instanceof Refused) throw error;
      reason = error instanceof Error ? error.message : String(error);
    }
    if (status === 401) throw new JobError("Cheia OpenAI nu este validă.");
    if (/insufficient_quota|billing/i.test(reason)) {
      throw new JobError("Contul OpenAI nu mai are credit. Încarcă-l și încearcă din nou.");
    }
    const passing = status === undefined || status === 429 || status >= 500;
    // The caller has stopped waiting: another try would only spend money.
    if (!passing || attempt >= attempts || signal?.aborted) {
      throw new Error(`OpenAI failed (${status ?? "network"}): ${reason}`);
    }
    await new Promise((resolve) => setTimeout(resolve, retryDelay(attempt)));
  }
}

/** Ends with the time limit of one request, or earlier when the caller gives up. */
export const requestSignal = (timeoutMs: number, signal?: AbortSignal) =>
  signal ? AbortSignal.any([AbortSignal.timeout(timeoutMs), signal]) : AbortSignal.timeout(timeoutMs);

/** Milliseconds before the next try: 1, 4, 9 seconds, then 15 at most. */
export const retryDelay = (attempt: number) => Math.min(1000 * attempt ** 2, 15_000);

/** The user turn of the Responses API with pictures after the text. */
export function withImages(text: string, images: string[]) {
  return [
    {
      role: "user",
      content: [
        { type: "input_text", text },
        ...images.map((image_url) => ({ type: "input_image", image_url, detail: "low" })),
      ],
    },
  ];
}

class Refused extends Error {}

function read(answer: ApiAnswer): unknown {
  const parts = answer.output?.flatMap((item) => (item.type === "message" ? (item.content ?? []) : [])) ?? [];
  const refusal = parts.find((part) => part.type === "refusal")?.refusal;
  if (refusal) throw new Refused(`The model refused: ${refusal.slice(0, 200)}`);
  const text = parts.find((part) => part.type === "output_text")?.text;
  if (!text || answer.status !== "completed") {
    throw new Refused(`No answer (${answer.incomplete_details?.reason ?? answer.status ?? "empty"})`);
  }
  return JSON.parse(text);
}
