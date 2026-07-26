import { Agent, OpenAIProvider, run } from "@openai/agents";
import { NextResponse } from "next/server";
import { z } from "zod";

export const runtime = "nodejs";

const evaluateRequestSchema = z
  .object({
    code: z.string().trim().min(1, "Code is required.").max(100_000, "Code must be 100,000 characters or fewer."),
  })
  .strict();

const evaluationSchema = z
  .object({
    hallucination_detected: z.boolean(),
    confidence_score: z.number().min(0).max(100),
    reasoning: z.string().min(1).max(1_000),
    faulty_lines: z.array(z.number().int().positive()),
  })
  .strict();

const xAIProvider = new OpenAIProvider({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: "https://api.x.ai/v1",
});

const judge = new Agent({
  name: "Judge",
  model: "grok-4.5",
  instructions: `You are a meticulous senior code reviewer. Analyze the supplied code for:
- hallucinated, nonexistent, or incorrectly used APIs and libraries;
- syntax and type errors;
- architectural, security, and framework-convention flaws.

Return a grounded evaluation only. Set hallucination_detected to true only when the code makes an unsupported or nonexistent API/library claim. Use 1-based line numbers in faulty_lines. Include every line with a material issue, or an empty array when there are none. Keep reasoning brief and actionable.`,
  outputType: evaluationSchema,
});

export async function POST(request: Request) {
  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json(
      { error: "The server is missing its OPENAI_API_KEY configuration." },
      { status: 500 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const parsedRequest = evaluateRequestSchema.safeParse(body);
  if (!parsedRequest.success) {
    return NextResponse.json(
      { error: "Invalid request body.", details: parsedRequest.error.issues },
      { status: 400 },
    );
  }

  try {
    const result = await run(judge, `Review this code:\n\n${parsedRequest.data.code}`, { modelProvider: xAIProvider });
    const evaluation = result.finalOutput;

    if (!evaluation) {
      return NextResponse.json(
        { error: "The Judge agent returned no evaluation." },
        { status: 502 },
      );
    }

    return NextResponse.json(evaluation);
  } catch (error) {
    console.error("Code evaluation request failed:", error);

    const message = error instanceof Error ? error.message : "An unexpected error occurred while evaluating code.";
    return NextResponse.json({ error: `Code evaluation failed: ${message}` }, { status: 502 });
  }
}
