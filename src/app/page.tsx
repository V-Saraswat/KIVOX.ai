"use client";

import Editor from "@monaco-editor/react";
import { useEffect, useState } from "react";

const features = [
  "Real-time Hallucination Detection",
  "Token Cost & Latency Benchmarking",
  "Multi-Agent Review Loop",
  "AST Syntax Tree Parsing",
  "Structured Judge Agent Verdicts",
  "Trace-level Execution Analytics",
];

const starterCode = `// Your generated code will appear here\n\nexport function greet(name: string) {\n  return \`Hello, \${name}!\`;\n}`;

type StudioMode = "playground" | "benchmark";

type GenerateResponse = {
  code: string;
  latencyMs: number;
  tokenCost: string;
  totalTokens: number;
};

type EvaluationResponse = {
  hallucination_detected: boolean;
  confidence_score: number;
  reasoning: string;
  faulty_lines: number[];
};

type RunResult = GenerateResponse & { evaluation: EvaluationResponse };

type Metrics = {
  latency: string;
  cost: string;
  verdict: string;
  confidence: string;
  reasoning: string;
  reliability?: string;
};

async function requestJson<T>(url: string, body: object): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const payload: unknown = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = payload as { error?: string };
    throw new Error(error.error ?? `Request failed with status ${response.status}.`);
  }

  return payload as T;
}

function toCurrency(value: string): number {
  return Number(value.replace(/[^0-9.]/g, "")) || 0;
}

export default function Home() {
  const [mode, setMode] = useState<StudioMode>("playground");
  const [prompt, setPrompt] = useState("");
  const [code, setCode] = useState(starterCode);
  const [featureIndex, setFeatureIndex] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [hasHallucination, setHasHallucination] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [metrics, setMetrics] = useState<Metrics>({
    latency: "Awaiting run",
    cost: "Awaiting run",
    verdict: "Awaiting evaluation",
    confidence: "—",
    reasoning: "Generate code to begin the agent review loop.",
  });

  useEffect(() => {
    const timer = window.setInterval(() => {
      setFeatureIndex((current) => (current + 1) % features.length);
    }, 6000);

    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  async function executeRun(input: string): Promise<RunResult> {
    const generated = await requestJson<GenerateResponse>("/api/generate", { prompt: input });
    const evaluation = await requestJson<EvaluationResponse>("/api/evaluate", { code: generated.code });
    return { ...generated, evaluation };
  }

  function applyPlaygroundMetrics(result: RunResult) {
    const { evaluation } = result;
    setCode(result.code);
    setHasHallucination(evaluation.hallucination_detected);
    setMetrics({
      latency: `${result.latencyMs.toLocaleString()} ms`,
      cost: result.tokenCost,
      verdict: evaluation.hallucination_detected ? "Warning: issue detected" : "No hallucination detected",
      confidence: `${evaluation.confidence_score}%`,
      reasoning: evaluation.reasoning,
    });
  }

  function applyBenchmarkMetrics(results: RunResult[]) {
    const totalLatency = results.reduce((sum, result) => sum + result.latencyMs, 0);
    const totalCost = results.reduce((sum, result) => sum + toCurrency(result.tokenCost), 0);
    const clearRuns = results.filter((result) => !result.evaluation.hallucination_detected).length;
    const averageConfidence = Math.round(results.reduce((sum, result) => sum + result.evaluation.confidence_score, 0) / results.length);
    const lastResult = results.at(-1)!;

    setCode(lastResult.code);
    setHasHallucination(clearRuns !== results.length);
    setMetrics({
      latency: `${Math.round(totalLatency / results.length).toLocaleString()} ms avg`,
      cost: `$${totalCost.toFixed(6)} total`,
      verdict: clearRuns === results.length ? "All benchmark runs clear" : `${results.length - clearRuns}/${results.length} runs flagged`,
      confidence: `${averageConfidence}% avg`,
      reasoning: `${clearRuns}/${results.length} independent Judge runs found no hallucinated APIs or libraries. Last review: ${lastResult.evaluation.reasoning}`,
      reliability: `${Math.round((clearRuns / results.length) * 100)}% reliable`,
    });
  }

  async function runExecution() {
    if (!prompt.trim()) {
      setToast("Enter a prompt before running the studio.");
      return;
    }

    setToast(null);
    setIsRunning(true);
    setHasHallucination(false);
    setMetrics({
      latency: "Measuring…",
      cost: "Calculating…",
      verdict: mode === "benchmark" ? "Running 3 evaluations…" : "Generating and reviewing…",
      confidence: "Reviewing…",
      reasoning: "The agent run is in progress. Code will appear as soon as generation completes.",
    });

    try {
      if (mode === "benchmark") {
        const results = await Promise.all(Array.from({ length: 3 }, () => executeRun(prompt)));
        applyBenchmarkMetrics(results);
      } else {
        applyPlaygroundMetrics(await executeRun(prompt));
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "An unexpected network error occurred.";
      setToast(message);
      setMetrics((current) => ({ ...current, verdict: "Execution failed", reasoning: message }));
    } finally {
      setIsRunning(false);
    }
  }

  const editorFrameClass = hasHallucination
    ? "min-h-[500px] rounded-2xl border border-red-500 bg-red-500/10 p-px shadow-[0_0_25px_rgba(239,68,68,0.8)] animate-pulse"
    : "rgb-border min-h-[500px] rounded-2xl p-px";

  return (
    <main className="canvas-gradient min-h-screen overflow-hidden bg-[#05050b] text-zinc-100">
      {toast && (
        <div role="alert" className="fixed right-5 top-5 z-50 flex max-w-md items-start gap-3 rounded-xl border border-amber-400/50 bg-[#1a1210]/95 px-4 py-3 text-sm text-amber-100 shadow-[0_0_30px_rgba(251,191,36,0.2)] backdrop-blur-xl">
          <span className="text-base text-amber-300">⚠</span>
          <p>{toast}</p>
          <button type="button" onClick={() => setToast(null)} aria-label="Dismiss warning" className="ml-2 text-amber-200/70 transition hover:text-white">×</button>
        </div>
      )}

      <div className="mx-auto flex min-h-screen max-w-[1800px] flex-col px-4 py-4 sm:px-6 lg:px-8">
        <header className="mb-5 flex flex-col gap-4 rounded-2xl border border-white/10 bg-black/30 px-5 py-4 backdrop-blur-xl md:flex-row md:items-center md:justify-between">
          <div>
            <p className="mb-1 text-[10px] font-bold tracking-[0.28em] text-violet-300/80">OPENAI AGENT WORKBENCH</p>
            <h1 className="kivox-title text-2xl font-semibold tracking-tight sm:text-3xl">KIVOX AI</h1>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-1.5 text-xs font-semibold">
            <span className={mode === "playground" ? "px-3 text-cyan-200" : "px-3 text-zinc-500"}>Playground Mode</span>
            <button type="button" aria-label="Toggle studio mode" aria-pressed={mode === "benchmark"} disabled={isRunning} onClick={() => setMode((current) => (current === "playground" ? "benchmark" : "playground"))} className="relative h-7 w-12 rounded-full bg-gradient-to-r from-cyan-500 via-violet-600 to-fuchsia-500 p-0.5 shadow-[0_0_18px_rgba(139,92,246,0.45)] transition disabled:opacity-50">
              <span className={`block h-6 w-6 rounded-full bg-white shadow transition-transform duration-300 ${mode === "benchmark" ? "translate-x-5" : "translate-x-0"}`} />
            </button>
            <span className={mode === "benchmark" ? "px-3 text-fuchsia-200" : "px-3 text-zinc-500"}>Benchmark Mode</span>
          </div>
        </header>

        <section className="grid flex-1 gap-5 xl:grid-cols-[minmax(330px,0.72fr)_minmax(0,1.7fr)]">
          <aside className="flex flex-col gap-5">
            <div className="rgb-border rounded-2xl p-px"><div className="rounded-[15px] bg-[#0a0a12]/95 p-5 backdrop-blur-xl">
              <div className="mb-4 flex items-center justify-between"><div><p className="text-sm font-semibold text-white">Execution prompt</p><p className="mt-1 text-xs text-zinc-500">Describe what the agent should create or evaluate.</p></div><span className="rounded-full bg-violet-500/10 px-2.5 py-1 text-[10px] font-bold tracking-wider text-violet-200">{mode.toUpperCase()}</span></div>
              <textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} disabled={isRunning} placeholder="Build a secure API route with validated structured output…" className="h-44 w-full resize-none rounded-xl border border-white/10 bg-black/40 p-4 text-sm leading-6 text-zinc-200 outline-none placeholder:text-zinc-600 focus:border-violet-400/70 focus:ring-2 focus:ring-violet-500/15 disabled:opacity-60" />
              <button type="button" onClick={runExecution} disabled={isRunning} className="rgb-border mt-4 flex w-full items-center justify-center gap-2 rounded-xl p-px text-sm font-bold disabled:cursor-wait disabled:opacity-75"><span className="flex w-full items-center justify-center gap-2 rounded-[11px] bg-gradient-to-r from-violet-700 via-purple-600 to-cyan-600 px-4 py-3.5 transition-all duration-300 hover:-translate-y-1 hover:scale-105 hover:shadow-[0_0_20px_rgba(168,85,247,0.4)]"><span className="text-base">{isRunning ? "◌" : "▶"}</span>{isRunning ? (mode === "benchmark" ? "Benchmarking 3 runs…" : "Executing agent…") : "Run Execution"}</span></button>
            </div></div>

            <div className="rgb-border rounded-2xl p-px"><div className="rounded-[15px] bg-[#0a0a12]/95 p-5"><p className="text-[10px] font-bold tracking-[0.2em] text-zinc-500">LIVE CAPABILITY FEED</p><div className="mt-3 flex min-h-13 items-center gap-3"><span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-cyan-300 shadow-[0_0_12px_rgba(103,232,249,1)]" /><p key={featureIndex} className="feature-enter text-sm font-medium leading-5 text-cyan-100">{features[featureIndex]}</p></div><div className="mt-4 flex gap-1.5">{features.map((feature, index) => <span key={feature} className={`h-1 flex-1 rounded-full transition-colors duration-500 ${index === featureIndex ? "bg-violet-400" : "bg-white/10"}`} />)}</div></div></div>
          </aside>

          <section className="grid min-h-[570px] gap-5 lg:grid-cols-[minmax(0,1fr)_250px]">
            <div className={editorFrameClass}><div className="relative flex h-full min-h-[500px] flex-col overflow-hidden rounded-[15px] bg-[#090911]"><div className="flex items-center justify-between border-b border-white/10 px-4 py-3"><div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-rose-400" /><span className="h-2 w-2 rounded-full bg-amber-300" /><span className="h-2 w-2 rounded-full bg-emerald-400" /></div><span className="font-mono text-[11px] text-zinc-500">generated.ts</span><span className="rounded bg-cyan-400/10 px-2 py-1 text-[10px] font-semibold text-cyan-200">TYPESCRIPT</span></div><div className="min-h-0 flex-1"><Editor height="100%" language="typescript" value={code} onChange={(value) => setCode(value ?? "")} theme="vs-dark" options={{ minimap: { enabled: false }, fontSize: 14, padding: { top: 18 }, scrollBeyondLastLine: false, automaticLayout: true }} /></div>{isRunning && <div className="editor-shimmer pointer-events-none absolute inset-0 z-10" aria-label="Generating code" />}</div></div>

            <aside className="rgb-border rounded-2xl p-px"><div className="flex h-full min-h-[330px] flex-col rounded-[15px] bg-[#0a0a12]/95 p-5"><p className="text-[10px] font-bold tracking-[0.2em] text-zinc-500">RUN TELEMETRY</p><h2 className="mt-2 text-lg font-semibold text-white">Live Metrics</h2><div className="mt-6 space-y-4"><Metric label="Latency" value={metrics.latency} accent="text-cyan-200" /><Metric label="Token Cost" value={metrics.cost} accent="text-violet-200" /><Metric label="Hallucination Verdict" value={metrics.verdict} accent={hasHallucination ? "text-red-200" : "text-emerald-200"} /><Metric label="Confidence Score" value={metrics.confidence} accent="text-fuchsia-200" />{metrics.reliability && <Metric label="Reliability" value={metrics.reliability} accent="text-cyan-200" />}</div><div className="mt-4 rounded-xl border border-violet-400/15 bg-violet-400/[0.06] p-3 text-xs leading-5 text-zinc-300"><span className="mb-1 block text-[10px] font-bold tracking-wider text-violet-200">JUDGE REASONING</span>{metrics.reasoning}</div></div></aside>
          </section>
        </section>
      </div>
    </main>
  );
}

function Metric({ label, value, accent }: { label: string; value: string; accent: string }) {
  return <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3.5"><p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">{label}</p><p className={`mt-2 text-sm font-semibold leading-5 ${accent}`}>{value}</p></div>;
}
