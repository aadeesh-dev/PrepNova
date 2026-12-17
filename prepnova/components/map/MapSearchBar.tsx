"use client";

import { useState, useRef, useEffect, useCallback } from "react";

export interface GeoResult {
  id: string;
  name: string;
  fullName: string;
  lat: number;
  lng: number;
  type: string;
}

interface Props {
  onSelect: (result: GeoResult) => void;
  placeholder?: string;
  /** Dark background variant — white text, dark input */
  dark?: boolean;
  className?: string;
}

export function MapSearchBar({ onSelect, placeholder = "Search places…", dark = false, className = "" }: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeoResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const search = useCallback((q: string) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (q.trim().length < 2) { setResults([]); setOpen(false); return; }
    timerRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`);
        const data: GeoResult[] = await res.json();
        setResults(data);
        setOpen(data.length > 0);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 350);
  }, []);

  const handleSelect = (r: GeoResult) => {
    onSelect(r);
    setQuery(r.name);
    setOpen(false);
    setResults([]);
    inputRef.current?.blur();
  };

  const clear = () => { setQuery(""); setResults([]); setOpen(false); inputRef.current?.focus(); };

  return (
    <div ref={wrapperRef} className={`relative ${className}`}>
      {/* Input row */}
      <div className={`flex items-center gap-2 rounded-xl px-3 py-2 shadow-lg border transition-all ${
        dark
          ? "bg-gray-900/90 border-gray-700 backdrop-blur-sm"
          : "bg-white/95 border-gray-200/60 backdrop-blur-sm"
      }`}>
        <span className="text-sm flex-shrink-0" aria-hidden>
          {loading ? "⏳" : "🔍"}
        </span>
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => { setQuery(e.target.value); search(e.target.value); }}
          onFocus={() => results.length > 0 && setOpen(true)}
          placeholder={placeholder}
          className={`flex-1 bg-transparent text-sm outline-none min-w-0 placeholder-gray-400 ${
            dark ? "text-white" : "text-gray-800"
          }`}
        />
        {query && (
          <button
            onClick={clear}
            className="flex-shrink-0 text-gray-400 hover:text-gray-600 text-base leading-none"
            aria-label="Clear"
          >×</button>
        )}
      </div>

      {/* Dropdown */}
      {open && results.length > 0 && (
        <div className="absolute top-full mt-1 left-0 right-0 bg-white dark:bg-gray-900 rounded-xl shadow-2xl border border-gray-100 dark:border-gray-700 overflow-hidden z-[9999]">
          {results.map((r, i) => (
            <button
              key={r.id}
              onClick={() => handleSelect(r)}
              className="w-full text-left px-3 py-2.5 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors border-b border-gray-50 dark:border-gray-800 last:border-none group"
            >
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-400 flex-shrink-0 w-4 text-center">{i + 1}</span>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-800 dark:text-gray-200 truncate">{r.name}</p>
                  <p className="text-[10px] text-gray-400 truncate">{r.fullName.split(",").slice(1, 4).join(", ").trim()}</p>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
