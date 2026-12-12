import { mkdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { z } from "zod";
import { run } from "@/lib/video/exec";
import { JobError } from "./errors";

type AskOptions = {
  /** "low" for live requests, higher when quality matters more than seconds. */
  effort?: "low" | "medium" | "high";
  timeoutMs?: number;
};

type CliResult = { is_error?: boolean; result?: string; structured_output?: unknown };

/**
 * Asks Claude for JSON that matches the zod schema. Runs on the Claude Code login
 * of this laptop, not on an API key (README, section 4), so it works only in the
 * worker. Retries once when the answer does not match the schema.
 */
export async function askJson<T>(
  system: string,
  user: string,
  schema: z.ZodType<T>,
  options: AskOptions = {},
): Promise<T> {
  const jsonSchema = JSON.stringify(z.toJSONSchema(schema, { target: "draft-7" }));
  let prompt = user;
  for (let attempt = 1; ; attempt++) {
    const answer = schema.safeParse(await callClaude(system, prompt, jsonSchema, options));
    if (answer.success) return answer.data;
    const problems = z.prettifyError(answer.error);
    if (attempt === 2) throw new Error(`Claude returned invalid JSON twice: ${problems}`);
    prompt = `${user}\n\nYour previous answer was rejected:\n${problems}\nAnswer again.`;
  }
}

async function callClaude(
  system: string,
  user: string,
  jsonSchema: string,
  { effort = "low", timeoutMs = 120_000 }: AskOptions,
): Promise<unknown> {
  // An empty folder, so no project instructions are loaded.
  const cwd = path.join(os.tmpdir(), "clipescu-llm");
  await mkdir(cwd, { recursive: true });

  // An API key would win over the subscription login. The other names leak in when
  // the worker itself is started from a Claude Code session.
  const env = { ...process.env };
  for (const name of Object.keys(env)) {
    if (name === "CLAUDE_CODE_OAUTH_TOKEN") continue;
    if (/^(ANTHROPIC_|CLAUDECODE$|CLAUDE_CODE_)/.test(name)) delete env[name];
  }

  const args = [
    "-p",
    "--output-format", "json",
    "--json-schema", jsonSchema,
    "--system-prompt", system,
    "--model", process.env.LLM_MODEL || "claude-sonnet-5-5",
    "--effort", effort,
    "--tools", "",
    "--strict-mcp-config",
    "--setting-sources", "",
    "--disable-slash-commands",
    "--no-session-persistence",
  ];
  const { code, stdout, stderr } = await run("claude", args, {
    cwd,
    env,
    input: user,
    timeoutMs,
  }).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") {
      throw new JobError("Claude Code nu este instalat pe laptopul cu workerul.");
    }
    throw error;
  });

  let result: CliResult | undefined;
  try {
    const parsed = JSON.parse(stdout) as CliResult | CliResult[];
    result = Array.isArray(parsed) ? parsed.at(-1) : parsed;
  } catch {
    // Not JSON: the reason is in the raw output below.
  }
  if (result && !result.is_error && code === 0) return result.structured_output;

  const reason = (result?.result || stderr || stdout).trim().slice(0, 300);
  if (/log ?in|authenticat|oauth/i.test(reason)) {
    throw new JobError("Claude nu este conectat pe laptopul cu workerul. Rulează claude, apoi /login.");
  }
  if (/\blimit\b/i.test(reason)) {
    console.error(`  ${reason}`);
    throw new JobError("Abonamentul Claude a ajuns la limită. Încearcă mai târziu.");
  }
  throw new Error(`Claude failed (${code}): ${reason}`);
}
