"use client"

import { useState, useRef, useEffect, DragEvent, ChangeEvent } from "react"

interface PaperResult {
  id: number
  title: string
  file_path: string
}

interface Paper {
  id: number
  title: string
  authors: string | null
  created_at: string | null
  chunk_count: number
}

export default function PapersPage() {
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [result, setResult] = useState<PaperResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const [papers, setPapers] = useState<Paper[]>([])
  const [loadingList, setLoadingList] = useState(true)

  async function loadPapers() {
    try {
      const res = await fetch("/api/papers/")
      if (res.ok) setPapers(await res.json())
    } finally {
      setLoadingList(false)
    }
  }

  useEffect(() => { loadPapers() }, [])

  async function handleUpload(file: File) {
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setError("Only PDF files are supported.")
      return
    }

    setError(null)
    setResult(null)
    setUploading(true)

    const form = new FormData()
    form.append("file", file)

    try {
      const res = await fetch("/api/papers/upload", {
        method: "POST",
        body: form,
      })
      if (!res.ok) {
        const text = await res.text()
        throw new Error(`Upload failed (${res.status}): ${text}`)
      }
      const data: PaperResult = await res.json()
      setResult(data)
      loadPapers()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unknown error")
    } finally {
      setUploading(false)
    }
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) handleUpload(file)
  }

  function onFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) handleUpload(file)
    e.target.value = ""
  }

  function formatDate(iso: string | null) {
    if (!iso) return ""
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
  }

  return (
    <div className="max-w-2xl mx-auto px-8 py-10">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-xl font-semibold text-zinc-100">Research Papers</h1>
        <p className="text-sm text-zinc-500 mt-1">
          Upload PDF papers to build your knowledge base. Each paper is chunked, embedded, and indexed for RAG retrieval.
        </p>
      </div>

      {/* Drop zone */}
      <div
        onClick={() => !uploading && inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`relative flex flex-col items-center justify-center gap-3 h-48 rounded-xl border-2 border-dashed cursor-pointer select-none transition-all duration-150 ${
          dragging
            ? "border-indigo-400 bg-indigo-500/5 scale-[1.01]"
            : uploading
            ? "border-zinc-700 bg-zinc-900/50 cursor-default"
            : "border-zinc-700 hover:border-zinc-500 bg-zinc-900/40 hover:bg-zinc-900/80"
        }`}
      >
        <input ref={inputRef} type="file" accept=".pdf" className="hidden" onChange={onFileChange} />

        {uploading ? (
          <>
            <div className="w-8 h-8 rounded-full border-2 border-indigo-400 border-t-transparent animate-spin" />
            <div className="text-center">
              <p className="text-sm text-zinc-300 font-medium">Processing paper…</p>
              <p className="text-xs text-zinc-600 mt-1">Extracting text · chunking · embedding</p>
            </div>
          </>
        ) : (
          <>
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center transition-colors ${dragging ? "bg-indigo-500/20" : "bg-zinc-800"}`}>
              <svg xmlns="http://www.w3.org/2000/svg" className={`w-6 h-6 transition-colors ${dragging ? "text-indigo-400" : "text-zinc-400"}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" />
              </svg>
            </div>
            <div className="text-center">
              <p className="text-sm text-zinc-300">
                Drop a PDF here, or{" "}
                <span className="text-indigo-400 underline underline-offset-2">click to select</span>
              </p>
              <p className="text-xs text-zinc-600 mt-1">PDF only · any size</p>
            </div>
          </>
        )}
      </div>

      {/* Pipeline legend */}
      <div className="mt-3 flex items-center gap-1.5 text-xs text-zinc-600 flex-wrap">
        <span>PDF</span><ArrowRight />
        <span>PyMuPDF extraction</span><ArrowRight />
        <span>1 200-char chunks</span><ArrowRight />
        <span>all-MiniLM-L6-v2</span><ArrowRight />
        <span>pgvector</span>
      </div>

      {/* Error */}
      {error && (
        <div className="mt-4 flex items-start gap-3 px-4 py-3 rounded-lg bg-red-500/8 border border-red-500/20">
          <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
          </svg>
          <p className="text-sm text-red-400">{error}</p>
        </div>
      )}

      {/* Upload success */}
      {result && (
        <div className="mt-4 flex items-start gap-3 px-4 py-3 rounded-lg bg-emerald-500/8 border border-emerald-500/20">
          <div className="w-5 h-5 rounded-full bg-emerald-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
            <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
            </svg>
          </div>
          <div>
            <p className="text-sm text-emerald-400 font-medium">Paper ingested</p>
            <p className="text-xs text-zinc-400 mt-0.5 font-mono">{result.title}</p>
          </div>
        </div>
      )}

      {/* Ingested papers list */}
      <div className="mt-8">
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs font-medium text-zinc-400">
            Knowledge base
            {papers.length > 0 && (
              <span className="ml-2 px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-500 font-mono">
                {papers.length}
              </span>
            )}
          </p>
        </div>

        {loadingList ? (
          <div className="flex items-center gap-2 py-6 text-xs text-zinc-600">
            <div className="w-3.5 h-3.5 rounded-full border-2 border-zinc-700 border-t-zinc-400 animate-spin" />
            Loading…
          </div>
        ) : papers.length === 0 ? (
          <div className="py-8 text-center rounded-xl border border-dashed border-zinc-800">
            <p className="text-xs text-zinc-600">No papers ingested yet. Upload a PDF above.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {papers.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-4 px-4 py-3 rounded-xl bg-zinc-900 border border-zinc-800">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-zinc-800 flex items-center justify-center flex-shrink-0">
                    <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5 text-zinc-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
                    </svg>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm text-zinc-200 truncate">{p.title}</p>
                    {p.authors && (
                      <p className="text-xs text-zinc-600 truncate mt-0.5">{p.authors}</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0 text-right">
                  <div>
                    <p className="text-xs text-zinc-500 font-mono">{p.chunk_count} chunks</p>
                    <p className="text-xs text-zinc-700 mt-0.5">{formatDate(p.created_at)}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function ArrowRight() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
    </svg>
  )
}
