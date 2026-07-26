# Codex Agent Directives: Dual-Mode AI Code Studio

## Goal
Build a Next.js (React) application that acts as an AI Code Studio with two modes:
1. **Playground Mode:** A real-time generation environment that outputs code via the `@openai/agents` SDK and tracks latency/cost.
2. **Benchmark Mode:** An evaluation harness that tests prompts against a secondary Judge Agent to detect hallucinations.

## Technical Stack
- **Frontend:** Next.js (App Router), Tailwind CSS, `@monaco-editor/react` (for the code editor).
- **Backend:** Next.js API Routes (Node.js runtime).
- **AI Integration:** `@openai/agents` SDK, `zod` for structured outputs.

## Architectural Rules
1. Never expose `OPENAI_API_KEY` on the frontend. All AI calls must route through backend API routes.
2. Use strict Zod schemas for the Judge Agent's structured output.
3. For latency and token calculation, extract the metadata from the agent run trace.
4. Implement a clean, dark-mode focused UI. 