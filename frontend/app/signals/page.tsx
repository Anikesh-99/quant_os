"use client"

import { useState, useEffect, FormEvent } from "react"
import { useRouter } from "next/navigation"

interface SignalRow {
  symbol: string
  signal: "long" | "flat"
  close_price: number
  fast_ma: number
  slow_ma: number
  date: string
}

function SignalCard({ row, onRemove, onExplain }: {
  row: SignalRow
  onRemove: (s: string) => void
  onExplain: (s: string) => void
}) {
  const isLong = row.signal === "long"
  const pctAbove = ((row.fast_ma - row.slow_ma) / row.slow_ma) * 100

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 flex flex-col gap-4">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-base font-bold text-zinc-100 font-mono">{row.symbol}</p>
          <p className="text-xs text-zinc-600 mt-0.5">{row.date}</p>
        </div>
        <button
          onClick={() => onRemove(row.symbol)}
          className="text-zinc-700 hover:text-zinc-400 transition-colors"
          title="Remove from watchlist"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div>
        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-semibold ${
          isLong
            ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/25"
            : "bg-zinc-800 text-zinc-400 border border-zinc-700"
        }`}>
          <div className={`w-1.5 h-1.5 rounded-full ${isLong ? "bg-emerald-400" : "bg-zinc-500"}`} />
          {isLong ? "LONG" : "FLAT"}
        </span>
      </div>

      <div className="space-y-1.5">
        <div className="flex justify-between text-xs">
          <span className="text-zinc-500">Price</span>
          <span className="text-zinc-300 font-mono">${row.close_price.toFixed(2)}</span>
        </div>
        <div className="flex justify-between text-xs">
          <span className="text-zinc-500">MA20</span>
          <span className={`font-mono ${isLong ? "text-emerald-400" : "text-zinc-400"}`}>${row.fast_ma.toFixed(2)}</span>
        </div>
        <div className="flex justify-between text-xs">
          <span className="text-zinc-500">MA50</span>
          <span className="text-zinc-400 font-mono">${row.slow_ma.toFixed(2)}</span>
        </div>
        <div className="flex justify-between text-xs">
          <span className="text-zinc-500">Spread</span>
          <span className={`font-mono ${pctAbove >= 0 ? "text-emerald-400" : "text-red-400"}`}>
            {pctAbove >= 0 ? "+" : ""}{pctAbove.toFixed(2)}%
          </span>
        </div>
      </div>

      <button
        onClick={() => onExplain(row.symbol)}
        className="flex items-center justify-center gap-1.5 w-full px-3 py-1.5 rounded-lg border border-zinc-700 hover:border-indigo-500/50 hover:bg-indigo-500/5 text-xs text-zinc-500 hover:text-indigo-400 transition-colors"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
        </svg>
        Explain via Research
      </button>
    </div>
  )
}

export default function SignalsPage() {
  const router = useRouter()
  const [signals, setSignals] = useState<SignalRow[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [newSymbol, setNewSymbol] = useState("")
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function load() {
    try {
      const res = await fetch("/api/signals/")
      if (!res.ok) throw new Error(`${res.status}`)
      setSignals(await res.json())
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load")
    } finally {
      setLoading(false)
    }
  }

  async function refresh() {
    setRefreshing(true)
    setError(null)
    try {
      const res = await fetch("/api/signals/refresh", { method: "POST" })
      if (!res.ok) throw new Error(`${res.status}`)
      setSignals(await res.json())
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Refresh failed")
    } finally {
      setRefreshing(false)
    }
  }

  async function addSymbol(e: FormEvent) {
    e.preventDefault()
    const sym = newSymbol.trim().toUpperCase()
    if (!sym) return
    setAdding(true)
    try {
      await fetch("/api/signals/watchlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol: sym }),
      })
      setNewSymbol("")
      await refresh()
    } finally {
      setAdding(false)
    }
  }

  async function removeSymbol(symbol: string) {
    await fetch(`/api/signals/watchlist/${symbol}`, { method: "DELETE" })
    setSignals((prev) => prev.filter((r) => r.symbol !== symbol))
  }

  function explainSymbol(symbol: string) {
    const q = encodeURIComponent(
      `What systematic factors (momentum, value, volatility regime) typically explain price moves in ${symbol}? Reference relevant literature.`
    )
    router.push(`/research?q=${q}`)
  }

  useEffect(() => { load() }, [])

  const longCount = signals.filter((s) => s.signal === "long").length

  return (
    <div className="max-w-5xl mx-auto px-8 py-10">
      {/* Header */}
      <div className="flex items-start justify-between mb-8">
        <div>
          <h1 className="text-xl font-semibold text-zinc-100">Signal Monitor</h1>
          <p className="text-sm text-zinc-500 mt-1">
            Daily 20/50 MA crossover signals across your watchlist.
          </p>
        </div>
        <button
          onClick={refresh}
          disabled={refreshing}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-sm text-zinc-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex-shrink-0"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99" />
          </svg>
          {refreshing ? "Computing…" : "Refresh"}
        </button>
      </div>

      {error && (
        <div className="mb-6 px-4 py-3 rounded-lg bg-red-500/8 border border-red-500/20 text-sm text-red-400">
          {error}
        </div>
      )}

      {/* Summary bar */}
      {signals.length > 0 && (
        <div className="mb-6 flex items-center gap-6 px-5 py-3 rounded-xl bg-zinc-900 border border-zinc-800">
          <div>
            <p className="text-xs text-zinc-500">Long signals</p>
            <p className="text-lg font-bold text-emerald-400">{longCount} / {signals.length}</p>
          </div>
          <div className="h-8 w-px bg-zinc-800" />
          <div>
            <p className="text-xs text-zinc-500">Flat signals</p>
            <p className="text-lg font-bold text-zinc-400">{signals.length - longCount} / {signals.length}</p>
          </div>
          <div className="h-8 w-px bg-zinc-800" />
          <div>
            <p className="text-xs text-zinc-500">Strategy</p>
            <p className="text-sm text-zinc-400 font-mono">20 / 50 MA crossover</p>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-3 py-20 justify-center">
          <div className="w-5 h-5 rounded-full border-2 border-indigo-400 border-t-transparent animate-spin" />
          <span className="text-sm text-zinc-500">Computing signals…</span>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {signals.map((row) => (
            <SignalCard
              key={row.symbol}
              row={row}
              onRemove={removeSymbol}
              onExplain={explainSymbol}
            />
          ))}
        </div>
      )}

      {/* Add symbol */}
      <div className="mt-8">
        <p className="text-xs text-zinc-600 mb-2">Add to watchlist</p>
        <form onSubmit={addSymbol} className="flex gap-2">
          <input
            type="text"
            value={newSymbol}
            onChange={(e) => setNewSymbol(e.target.value.toUpperCase())}
            placeholder="e.g. NVDA"
            maxLength={12}
            className="w-40 bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-indigo-500/70 focus:ring-1 focus:ring-indigo-500/30 font-mono transition-all"
          />
          <button
            type="submit"
            disabled={adding || !newSymbol.trim()}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-sm text-zinc-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {adding ? (
              <div className="w-3.5 h-3.5 rounded-full border-2 border-zinc-400 border-t-transparent animate-spin" />
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
              </svg>
            )}
            Add
          </button>
        </form>
      </div>
    </div>
  )
}
