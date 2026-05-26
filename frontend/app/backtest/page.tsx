"use client"

import { useState, FormEvent } from "react"

interface Metrics {
  sharpe: number
  max_drawdown: number
  total_return: number
}

interface BacktestResult {
  symbol: string
  metrics: Metrics
}

const PRESETS = ["SPY", "QQQ", "AAPL", "GLD", "BTC-USD"]

function fmt(value: number, kind: "ratio" | "percent") {
  if (!isFinite(value)) return "—"
  return kind === "percent"
    ? `${(value * 100).toFixed(2)}%`
    : value.toFixed(3)
}

function metricColor(label: string, value: number) {
  if (!isFinite(value)) return "text-zinc-500"
  if (label === "Max Drawdown") return "text-red-400"
  return value > 0 ? "text-emerald-400" : "text-red-400"
}

function MetricCard({
  label,
  value,
  kind,
  description,
  benchmark,
}: {
  label: string
  value: number
  kind: "ratio" | "percent"
  description: string
  benchmark?: string
}) {
  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 flex flex-col gap-3">
      <div>
        <p className="text-[11px] font-medium text-zinc-500 uppercase tracking-wider">{label}</p>
        {benchmark && (
          <p className="text-[10px] text-zinc-700 mt-0.5">{benchmark}</p>
        )}
      </div>
      <p className={`text-3xl font-bold tabular-nums tracking-tight ${metricColor(label, value)}`}>
        {fmt(value, kind)}
      </p>
      <p className="text-xs text-zinc-600 mt-auto">{description}</p>
    </div>
  )
}

export default function BacktestPage() {
  const [symbol, setSymbol] = useState("")
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<BacktestResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function run(sym: string) {
    const s = sym.trim().toUpperCase()
    if (!s) return

    setError(null)
    setResult(null)
    setLoading(true)
    setSymbol(s)

    try {
      const res = await fetch("/api/backtest/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol: s }),
      })
      if (!res.ok) {
        const text = await res.text()
        throw new Error(`Request failed (${res.status}): ${text}`)
      }
      const data: BacktestResult = await res.json()
      setResult(data)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unknown error")
    } finally {
      setLoading(false)
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    run(symbol)
  }

  return (
    <div className="max-w-2xl mx-auto px-8 py-10">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-xl font-semibold text-zinc-100">Strategy Backtester</h1>
        <p className="text-sm text-zinc-500 mt-1">
          Run a 20/50 moving average crossover strategy on any ticker. Prices from Yahoo Finance, portfolio simulation via vectorbt.
        </p>
      </div>

      {/* Input */}
      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          type="text"
          value={symbol}
          onChange={(e) => setSymbol(e.target.value.toUpperCase())}
          placeholder="AAPL"
          maxLength={12}
          className="flex-1 bg-zinc-900 border border-zinc-700 rounded-lg px-4 py-2.5 text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-indigo-500/70 focus:ring-1 focus:ring-indigo-500/30 font-mono transition-all"
        />
        <button
          type="submit"
          disabled={loading || !symbol.trim()}
          className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
        >
          {loading ? (
            <>
              <div className="w-3.5 h-3.5 rounded-full border-2 border-white/50 border-t-white animate-spin" />
              Running…
            </>
          ) : (
            <>
              <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.347a1.125 1.125 0 0 1 0 1.972l-11.54 6.347a1.125 1.125 0 0 1-1.667-.986V5.653Z" />
              </svg>
              Run Backtest
            </>
          )}
        </button>
      </form>

      {/* Preset tickers */}
      <div className="mt-3 flex items-center gap-2 flex-wrap">
        <span className="text-xs text-zinc-600">Quick select:</span>
        {PRESETS.map((s) => (
          <button
            key={s}
            onClick={() => run(s)}
            disabled={loading}
            className="px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-400 hover:text-zinc-200 font-mono transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {s}
          </button>
        ))}
      </div>

      {/* Error */}
      {error && (
        <div className="mt-6 flex items-start gap-3 px-4 py-3 rounded-lg bg-red-500/8 border border-red-500/20">
          <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
          </svg>
          <p className="text-sm text-red-400">{error}</p>
        </div>
      )}

      {/* Results */}
      {result && (
        <div className="mt-8 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-zinc-100 font-mono">{result.symbol}</span>
              <span className="text-xs text-zinc-500">— backtest complete</span>
            </div>
            <span className="text-xs text-zinc-600">20 / 50 MA crossover · full history</span>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <MetricCard
              label="Sharpe Ratio"
              value={result.metrics.sharpe}
              kind="ratio"
              description="Annualized (√252 scaling)"
              benchmark="> 1.0 is good"
            />
            <MetricCard
              label="Max Drawdown"
              value={result.metrics.max_drawdown}
              kind="percent"
              description="Largest peak-to-trough decline"
            />
            <MetricCard
              label="Total Return"
              value={result.metrics.total_return}
              kind="percent"
              description="Cumulative return over full period"
            />
          </div>

          {/* Strategy note */}
          <div className="rounded-lg bg-zinc-900 border border-zinc-800 px-4 py-3">
            <p className="text-xs text-zinc-600">
              <span className="text-zinc-500 font-medium">Strategy:</span> Long when 20-day MA crosses above 50-day MA; exit when it crosses below. No transaction costs, no slippage.
            </p>
          </div>
        </div>
      )}

      {/* Info card — shown before results */}
      {!result && !loading && (
        <div className="mt-8 rounded-xl bg-zinc-900 border border-zinc-800 p-5">
          <p className="text-xs font-medium text-zinc-400 mb-3">Strategy details</p>
          <div className="space-y-2 text-xs text-zinc-500">
            <div className="flex justify-between">
              <span>Entry signal</span>
              <span className="text-zinc-400 font-mono">20-day MA &gt; 50-day MA</span>
            </div>
            <div className="flex justify-between">
              <span>Exit signal</span>
              <span className="text-zinc-400 font-mono">20-day MA &lt; 50-day MA</span>
            </div>
            <div className="flex justify-between">
              <span>Data source</span>
              <span className="text-zinc-400">Yahoo Finance (adjusted close)</span>
            </div>
            <div className="flex justify-between">
              <span>Simulation engine</span>
              <span className="text-zinc-400">vectorbt</span>
            </div>
            <div className="flex justify-between">
              <span>Sharpe scaling</span>
              <span className="text-zinc-400 font-mono">√252 (daily → annual)</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
