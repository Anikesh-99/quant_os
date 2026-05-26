"use client"

import { useState, FormEvent, KeyboardEvent, useEffect, Suspense } from "react"
import { useSearchParams } from "next/navigation"

interface ResearchResponse {
  question: string
  answer: string
  chunks?: string[]
  context_quality?: "good" | "bad"
  intent?: "explanation" | "strategy" | "math" | "unknown"
}

interface CodeResult {
  sharpe?: number
  max_drawdown?: number
  total_return?: number
  description?: string
  error?: string
}

const EXAMPLE_QUESTIONS = [
  "What are the key assumptions behind the Black-Litterman model?",
  "How does CVaR differ from VaR in tail risk estimation?",
  "Summarize the main findings on momentum factor decay.",
]

function fmt(v: number, kind: "ratio" | "percent") {
  if (!isFinite(v)) return "—"
  return kind === "percent" ? `${(v * 100).toFixed(2)}%` : v.toFixed(3)
}

function ResearchPageInner() {
  const searchParams = useSearchParams()
  const [question, setQuestion] = useState("")
  const [loading, setLoading] = useState(false)
  const [response, setResponse] = useState<ResearchResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [generatingCode, setGeneratingCode] = useState(false)
  const [generatedCode, setGeneratedCode] = useState<string | null>(null)
  const [runningCode, setRunningCode] = useState(false)
  const [codeResult, setCodeResult] = useState<CodeResult | null>(null)

  // Pre-fill from ?q= param (e.g. redirected from signals page)
  useEffect(() => {
    const q = searchParams.get("q")
    if (q) {
      setQuestion(q)
      submit(q)
    }
  }, [searchParams])

  async function submit(q: string) {
    const trimmed = q.trim()
    if (!trimmed) return

    setError(null)
    setResponse(null)
    setGeneratedCode(null)
    setCodeResult(null)
    setLoading(true)

    try {
      const res = await fetch("/api/research/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed }),
      })
      if (!res.ok) {
        const text = await res.text()
        throw new Error(`Request failed (${res.status}): ${text}`)
      }
      const data: ResearchResponse = await res.json()
      setResponse(data)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unknown error")
    } finally {
      setLoading(false)
    }
  }

  async function generateCode() {
    if (!response) return
    setGeneratedCode(null)
    setCodeResult(null)
    setGeneratingCode(true)
    try {
      const res = await fetch("/api/codegen/strategy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: response.question ?? question,
          answer: response.answer,
          context: response.chunks?.join("\n\n") ?? "",
        }),
      })
      if (!res.ok) throw new Error(`${res.status}`)
      const data = await res.json()
      setGeneratedCode(data.code)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Code generation failed")
    } finally {
      setGeneratingCode(false)
    }
  }

  async function runCode() {
    if (!generatedCode) return
    setCodeResult(null)
    setRunningCode(true)
    try {
      const res = await fetch("/api/codegen/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: generatedCode }),
      })
      if (!res.ok) throw new Error(`${res.status}`)
      setCodeResult(await res.json())
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Execution failed")
    } finally {
      setRunningCode(false)
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    submit(question)
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      submit(question)
    }
  }

  const isStrategy = response?.intent === "strategy"

  return (
    <div className="max-w-3xl mx-auto px-8 py-10">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-xl font-semibold text-zinc-100">Research Assistant</h1>
        <p className="text-sm text-zinc-500 mt-1">
          Ask questions about your ingested papers and news. Retrieves relevant chunks via pgvector, then answers with Claude Opus 4.7.
        </p>
      </div>

      {/* Input form */}
      <form onSubmit={handleSubmit} className="space-y-3">
        <textarea
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="e.g. What are the key assumptions behind the Black-Litterman model?"
          rows={4}
          className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-4 py-3 text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-indigo-500/70 focus:ring-1 focus:ring-indigo-500/30 resize-none transition-all"
        />
        <div className="flex items-center justify-between">
          <span className="text-xs text-zinc-600">
            <kbd className="px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-500 text-[10px] font-mono">⌘</kbd>
            {" + "}
            <kbd className="px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-500 text-[10px] font-mono">↵</kbd>
            {" to submit"}
          </span>
          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? (
              <>
                <div className="w-3.5 h-3.5 rounded-full border-2 border-white/50 border-t-white animate-spin" />
                Thinking…
              </>
            ) : (
              <>
                <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 12 3.269 3.125A59.769 59.769 0 0 1 21.485 12 59.768 59.768 0 0 1 3.27 20.875L5.999 12Zm0 0h7.5" />
                </svg>
                Ask
              </>
            )}
          </button>
        </div>
      </form>

      {/* Example questions */}
      {!response && !loading && (
        <div className="mt-6">
          <p className="text-xs text-zinc-600 mb-2">Try an example</p>
          <div className="flex flex-col gap-1.5">
            {EXAMPLE_QUESTIONS.map((q) => (
              <button
                key={q}
                onClick={() => { setQuestion(q); submit(q) }}
                className="text-left text-xs text-zinc-500 hover:text-zinc-300 px-3 py-2 rounded-lg border border-zinc-800 hover:border-zinc-700 hover:bg-zinc-900/60 transition-colors"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="mt-6 flex items-start gap-3 px-4 py-3 rounded-lg bg-red-500/8 border border-red-500/20">
          <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
          </svg>
          <p className="text-sm text-red-400">{error}</p>
        </div>
      )}

      {/* Response */}
      {response && (
        <div className="mt-8 space-y-4">
          {/* Metadata pills */}
          <div className="flex items-center gap-2 flex-wrap">
            {response.context_quality && (
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                response.context_quality === "good"
                  ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                  : "bg-yellow-500/10 text-yellow-400 border border-yellow-500/20"
              }`}>
                <div className={`w-1.5 h-1.5 rounded-full ${response.context_quality === "good" ? "bg-emerald-400" : "bg-yellow-400"}`} />
                {response.context_quality === "good" ? "Good context" : "Limited context"}
              </span>
            )}
            {response.intent && response.intent !== "unknown" && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                {response.intent}
              </span>
            )}
            <span className="text-xs text-zinc-600">{response.chunks?.length ?? 0} chunks retrieved</span>
          </div>

          {/* Answer card */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
            <div className="flex items-center gap-2.5 px-5 py-3 border-b border-zinc-800">
              <div className="w-5 h-5 rounded bg-indigo-500 flex items-center justify-center flex-shrink-0">
                <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09Z" />
                </svg>
              </div>
              <span className="text-xs font-medium text-zinc-400">Claude Opus 4.7 · RAG Answer</span>
            </div>
            <div className="px-5 py-4">
              <p className="text-sm text-zinc-200 leading-relaxed whitespace-pre-wrap">{response.answer}</p>
            </div>
          </div>

          {/* Code gen — shown for strategy intent */}
          {isStrategy && (
            <div className="rounded-xl border border-zinc-800 overflow-hidden">
              <div className="flex items-center justify-between px-5 py-3 bg-zinc-900 border-b border-zinc-800">
                <div className="flex items-center gap-2">
                  <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4 text-zinc-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 6.75 22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3-4.5 16.5" />
                  </svg>
                  <span className="text-xs font-medium text-zinc-400">Strategy Code Generator</span>
                </div>
                {!generatedCode && (
                  <button
                    onClick={generateCode}
                    disabled={generatingCode}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    {generatingCode ? (
                      <>
                        <div className="w-3 h-3 rounded-full border-2 border-white/50 border-t-white animate-spin" />
                        Generating…
                      </>
                    ) : (
                      <>Generate Code</>
                    )}
                  </button>
                )}
              </div>

              {generatedCode ? (
                <div className="bg-zinc-950">
                  <pre className="px-5 py-4 text-xs text-zinc-300 font-mono leading-relaxed overflow-x-auto whitespace-pre">{generatedCode}</pre>
                  <div className="px-5 py-3 border-t border-zinc-800 flex items-center justify-between">
                    <button
                      onClick={() => { setGeneratedCode(null); setCodeResult(null) }}
                      className="text-xs text-zinc-600 hover:text-zinc-400 transition-colors"
                    >
                      Regenerate
                    </button>
                    <button
                      onClick={runCode}
                      disabled={runningCode}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      {runningCode ? (
                        <>
                          <div className="w-3 h-3 rounded-full border-2 border-white/50 border-t-white animate-spin" />
                          Running…
                        </>
                      ) : (
                        <>
                          <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.347a1.125 1.125 0 0 1 0 1.972l-11.54 6.347a1.125 1.125 0 0 1-1.667-.986V5.653Z" />
                          </svg>
                          Run Backtest
                        </>
                      )}
                    </button>
                  </div>

                  {codeResult && (
                    <div className="border-t border-zinc-800 px-5 py-4">
                      {codeResult.error ? (
                        <p className="text-xs text-red-400 font-mono">{codeResult.error}</p>
                      ) : (
                        <div className="space-y-3">
                          {codeResult.description && (
                            <p className="text-xs text-zinc-400 italic">{codeResult.description}</p>
                          )}
                          <div className="grid grid-cols-3 gap-3">
                            {[
                              { label: "Sharpe", value: codeResult.sharpe, kind: "ratio" as const },
                              { label: "Max DD", value: codeResult.max_drawdown, kind: "percent" as const },
                              { label: "Return", value: codeResult.total_return, kind: "percent" as const },
                            ].map(({ label, value, kind }) => (
                              <div key={label} className="bg-zinc-900 rounded-lg px-3 py-2.5">
                                <p className="text-[10px] text-zinc-500 uppercase tracking-wider">{label}</p>
                                <p className={`text-lg font-bold font-mono mt-1 ${
                                  label === "Max DD" ? "text-red-400"
                                  : (value ?? 0) > 0 ? "text-emerald-400" : "text-red-400"
                                }`}>
                                  {value != null ? fmt(value, kind) : "—"}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="px-5 py-4 bg-zinc-950">
                  <p className="text-xs text-zinc-600">
                    A strategy intent was detected. Click <span className="text-zinc-400">Generate Code</span> to produce a runnable vectorbt backtest from the described approach.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Retrieved chunks */}
          {response.chunks && response.chunks.length > 0 && (
            <details className="group">
              <summary className="flex items-center gap-2 text-xs text-zinc-600 hover:text-zinc-400 cursor-pointer select-none transition-colors list-none">
                <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3 transition-transform group-open:rotate-90" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
                </svg>
                View {response.chunks.length} retrieved chunks
              </summary>
              <div className="mt-3 space-y-2">
                {response.chunks.map((chunk, i) => (
                  <div key={i} className="bg-zinc-900 border border-zinc-800 rounded-lg px-4 py-3">
                    <p className="text-[10px] text-zinc-600 mb-1 font-mono">CHUNK {i + 1}</p>
                    <p className="text-xs text-zinc-400 leading-relaxed line-clamp-4">{chunk}</p>
                  </div>
                ))}
              </div>
            </details>
          )}
        </div>
      )}
    </div>
  )
}

export default function ResearchPage() {
  return (
    <Suspense>
      <ResearchPageInner />
    </Suspense>
  )
}
