import { Agent, run } from "@openai/agents";
import { NextResponse } from "next/server";
import { z } from "zod";

export const runtime = "nodejs";

const requestSchema = z.object({
  prompt: z.string().trim().min(1, "A prompt is required.").max(20_000, "Prompt must be 20,000 characters or fewer."),
});

// Prices for gpt-4.1-mini, expressed as dollars per token.
// Update these constants if the selected model or published rates change.
const INPUT_TOKEN_RATE = 0.4 / 1_000_000;
const OUTPUT_TOKEN_RATE = 1.6 / 1_000_000;

const codeGenerator = new Agent({
  name: "Code Generator",
  model: "gpt-4.1-mini",
  instructions: `You are an expert software engineer. Generate clean, production-quality code from the user's request.
Return only the requested code: no markdown fences, no explanation, and no preamble.
Prefer clear types, secure defaults, and idiomatic framework conventions.`,
});

export async function POST(request: Request) {
  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json(
      { error: "The server is missing its OPENAI_API_KEY configuration." },
      { status: 500 },
    );
  }

  try {
    const body: unknown = await request.json();
    const parsedRequest = requestSchema.safeParse(body);

    if (!parsedRequest.success) {
      return NextResponse.json(
        { error: "Invalid request body.", details: parsedRequest.error.issues },
        { status: 400 },
      );
    }

    const startedAt = performance.now();
    const result = await run(codeGenerator, parsedRequest.data.prompt);
    const latencyMs = Math.round(performance.now() - startedAt);

    const code = typeof result.finalOutput === "string" ? result.finalOutput : "";
    if (!code) {
      return NextResponse.json(
        { error: "The code generation agent returned no code." },
        { status: 502 },
      );
    }

    const { inputTokens, outputTokens, totalTokens } = result.state.usage;
    const tokenCost = inputTokens * INPUT_TOKEN_RATE + outputTokens * OUTPUT_TOKEN_RATE;

    return NextResponse.json({
      code,
      latencyMs,
      tokenCost: `$${tokenCost.toFixed(6)}`,
      totalTokens,
    });
  } catch (error) {
    console.error("Code generation request failed:", error);

    const message = error instanceof Error ? error.message : "An unexpected error occurred while generating code.";
    return NextResponse.json({ error: `Code generation failed: ${message}` }, { status: 502 });
  }
}
