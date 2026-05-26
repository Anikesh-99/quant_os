"use client"

import { useState, useEffect } from "react"

interface Article {
  id: number
  title: string
  url: string
  source: string
  summary: string
  published_at: string | null
}

const SOURCE_COLORS: Record<string, string> = {
  Reuters: "bg-orange-500/10 text-orange-400 border-orange-500/20",
  "Yahoo Finance": "bg-purple-500/10 text-purple-400 border-purple-500/20",
  MarketWatch: "bg-blue-500/10 text-blue-400 border-blue-500/20",
}

function timeAgo(iso: string | null): string {
  if (!iso) return ""
  const diff = Date.now() - new Date(iso).getTime()
  const h = Math.floor(diff / 3_600_000)
  const m = Math.floor(diff / 60_000)
  if (h > 23) return `${Math.floor(h / 24)}d ago`
  if (h > 0) return `${h}h ago`
  return `${m}m ago`
}

export default function NewsPage() {
  const [articles, setArticles] = useState<Article[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lastIngested, setLastIngested] = useState<number | null>(null)

  async function load() {
    try {
      const res = await fetch("/api/news/today")
      if (!res.ok) throw new Error(`${res.status}`)
      setArticles(await res.json())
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
      const res = await fetch("/api/news/refresh", { method: "POST" })
      if (!res.ok) throw new Error(`${res.status}`)
      const data = await res.json()
      setLastIngested(data.ingested)
      await load()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Refresh failed")
    } finally {
      setRefreshing(false)
    }
  }

  useEffect(() => { load() }, [])

  const bySource = articles.reduce<Record<string, Article[]>>((acc, a) => {
    ;(acc[a.source] ??= []).push(a)
    return acc
  }, {})

  return (
    <div className="max-w-4xl mx-auto px-8 py-10">
      {/* Header */}
      <div className="flex items-start justify-between mb-8">
        <div>
          <h1 className="text-xl font-semibold text-zinc-100">Market News</h1>
          <p className="text-sm text-zinc-500 mt-1">
            Live feed from Reuters, Yahoo Finance, and MarketWatch — embedded into your knowledge base.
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
          {refreshing ? "Fetching…" : "Refresh"}
        </button>
      </div>

      {lastIngested !== null && (
        <div className="mb-5 px-4 py-2.5 rounded-lg bg-emerald-500/8 border border-emerald-500/20 text-sm text-emerald-400">
          {lastIngested > 0 ? `${lastIngested} new articles ingested and embedded.` : "Already up to date."}
        </div>
      )}

      {error && (
        <div className="mb-5 px-4 py-3 rounded-lg bg-red-500/8 border border-red-500/20 text-sm text-red-400">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-3 py-20 justify-center">
          <div className="w-5 h-5 rounded-full border-2 border-indigo-400 border-t-transparent animate-spin" />
          <span className="text-sm text-zinc-500">Loading today&apos;s news…</span>
        </div>
      ) : articles.length === 0 ? (
        <div className="text-center py-20">
          <p className="text-sm text-zinc-500">No articles yet.</p>
          <p className="text-xs text-zinc-600 mt-1">Click Refresh to fetch today&apos;s news.</p>
        </div>
      ) : (
        <div className="space-y-8">
          {Object.entries(bySource).map(([source, items]) => (
            <div key={source}>
              <div className="flex items-center gap-2 mb-3">
                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${SOURCE_COLORS[source] ?? "bg-zinc-800 text-zinc-400 border-zinc-700"}`}>
                  {source}
                </span>
                <span className="text-xs text-zinc-600">{items.length} articles</span>
              </div>
              <div className="space-y-2">
                {items.map((a) => (
                  <a
                    key={a.id}
                    href={a.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group block bg-zinc-900 border border-zinc-800 rounded-xl px-5 py-4 hover:border-zinc-600 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <p className="text-sm text-zinc-200 font-medium group-hover:text-white transition-colors leading-snug">
                        {a.title}
                      </p>
                      <div className="flex items-center gap-1 flex-shrink-0 mt-0.5">
                        <span className="text-xs text-zinc-600">{timeAgo(a.published_at)}</span>
                        <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3 text-zinc-700 group-hover:text-zinc-500 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 0 0 3 8.25v10.5A2.25 2.25 0 0 0 5.25 21h10.5A2.25 2.25 0 0 0 18 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
                        </svg>
                      </div>
                    </div>
                    {a.summary && (
                      <p className="mt-1.5 text-xs text-zinc-500 leading-relaxed line-clamp-2">{a.summary}</p>
                    )}
                  </a>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
