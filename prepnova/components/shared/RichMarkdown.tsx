"use client";

/**
 * RichMarkdown — Shared generative UI renderer for Chat + AI Swarm.
 *
 * Tables → SmartTable (styled + bar/pie chart toggle)  [requires remark-gfm]
 * Code   → macOS-style block with copy button
 * [CHART:type=bar|title=...|labels=A,B|values=10,20]  → Recharts
 * [STAT:label=...|value=...|unit=...|color=blue]       → Stat card
 * [WEATHER:city=...|temp=...|condition=...|...]        → Weather card
 */

import { useState, useCallback } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { vscDarkPlus } from "react-syntax-highlighter/dist/esm/styles/prism";
import {
  BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from "recharts";

const CHART_COLORS = ["#3b82f6","#8b5cf6","#10b981","#f59e0b","#ef4444","#06b6d4","#ec4899"];

// ─── Copy button ──────────────────────────────────────────────────────────────
function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = useCallback(() => {
    navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); });
  }, [text]);
  return (
    <button onClick={copy} className="px-2 py-0.5 rounded text-[10px] font-semibold transition-all"
      style={{ background: copied ? "#10b981" : "#4b5563", color: "white" }}>
      {copied ? "✓ Copied" : "Copy"}
    </button>
  );
}

// ─── Code block ───────────────────────────────────────────────────────────────
function CodeBlock({ language, code }: { language: string; code: string }) {
  return (
    <div className="relative my-3 rounded-xl overflow-hidden border border-gray-700/60 shadow-lg">
      <div className="flex items-center justify-between px-4 py-1.5 bg-gray-900 border-b border-gray-700/60">
        <div className="flex gap-1.5">
          <div className="w-2.5 h-2.5 rounded-full bg-red-500/70" />
          <div className="w-2.5 h-2.5 rounded-full bg-amber-500/70" />
          <div className="w-2.5 h-2.5 rounded-full bg-green-500/70" />
        </div>
        <span className="text-[10px] text-gray-500 font-mono uppercase">{language || "code"}</span>
        <CopyButton text={code} />
      </div>
      <SyntaxHighlighter style={vscDarkPlus} language={language || "text"} PreTag="div"
        customStyle={{ margin: 0, borderRadius: 0, fontSize: "0.775rem", lineHeight: "1.6" }}>
        {code}
      </SyntaxHighlighter>
    </div>
  );
}

// ─── Smart Table ──────────────────────────────────────────────────────────────
// ReactMarkdown with remark-gfm calls table/thead/tbody/tr/th/td sequentially.
// We accumulate headers + rows via a ref shared through context-like approach.

function SmartTable({ children }: { children?: React.ReactNode }) {
  const [view, setView] = useState<"table" | "bar" | "pie">("table");
  // Extract text from children for chart data
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);

  // Detect numeric column for chart
  const chartData = (() => {
    if (rows.length < 1 || headers.length < 2) return null;
    for (let col = 1; col < headers.length; col++) {
      const vals = rows.map(r => parseFloat((r[col] ?? "").replace(/[^0-9.-]/g, "")));
      if (vals.length > 0 && vals.every(v => !isNaN(v) && isFinite(v))) {
        return { labels: rows.map(r => r[0] ?? ""), values: vals };
      }
    }
    return null;
  })();

  const barData = chartData ? chartData.labels.map((name, i) => ({ name, value: chartData.values[i] })) : [];

  return (
    <SmartTableCtx.Provider value={{ setHeaders, setRows }}>
      <div className="my-3 rounded-xl overflow-hidden border border-gray-200 dark:border-gray-700 shadow-sm">
        {/* View toggle — only show if numeric data found */}
        {chartData && (
          <div className="flex items-center gap-1 px-3 py-1.5 bg-gray-50 dark:bg-gray-800/80 border-b border-gray-200 dark:border-gray-700">
            <span className="text-[10px] text-gray-400 mr-2 uppercase tracking-wide font-bold">View as</span>
            {(["table", "bar", "pie"] as const).map(v => (
              <button key={v} onClick={() => setView(v)}
                className={`px-2.5 py-0.5 rounded-md text-[10px] font-semibold transition-all capitalize ${
                  view === v ? "bg-blue-600 text-white" : "text-gray-500 hover:text-gray-700 dark:hover:text-gray-200"
                }`}>
                {v === "table" ? "📋 Table" : v === "bar" ? "📊 Bar" : "🥧 Pie"}
              </button>
            ))}
          </div>
        )}

        {view === "table" && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">{children}</table>
          </div>
        )}

        {view === "bar" && chartData && (
          <div className="p-4 bg-gray-900">
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={barData} margin={{ top: 4, right: 8, left: -10, bottom: 40 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis dataKey="name" tick={{ fill: "#9ca3af", fontSize: 9 }} angle={-20} textAnchor="end" />
                <YAxis tick={{ fill: "#9ca3af", fontSize: 10 }} />
                <Tooltip contentStyle={{ background: "#1f2937", border: "1px solid #374151", borderRadius: 8, color: "#f9fafb", fontSize: 11 }} />
                <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                  {barData.map((_, idx) => <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {view === "pie" && chartData && (
          <div className="p-4 bg-gray-900">
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie data={barData} cx="50%" cy="50%" outerRadius={85} dataKey="value" nameKey="name"
                  label={(p: { name?: string; percent?: number }) => `${p.name ?? ""} ${((p.percent ?? 0) * 100).toFixed(0)}%`}
                  labelLine={false} fontSize={9}>
                  {barData.map((_, idx) => <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ background: "#1f2937", border: "1px solid #374151", borderRadius: 8, fontSize: 11 }} />
                <Legend iconSize={8} wrapperStyle={{ fontSize: 10, color: "#9ca3af" }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </SmartTableCtx.Provider>
  );
}

// Context to pass header/row data up from thead/tbody — unused for now since
// ReactMarkdown passes children as real DOM nodes. We style directly:
import { createContext } from "react";
const SmartTableCtx = createContext<{
  setHeaders: (h: string[]) => void;
  setRows: (r: string[][]) => void;
}>({ setHeaders: () => {}, setRows: () => {} });

// ─── [CHART:...] standalone tag ──────────────────────────────────────────────
function InlineChart({ raw }: { raw: string }) {
  const params: Record<string, string> = {};
  const inner = raw.match(/^\[CHART:([^\]]*)\]/)?.[1] ?? "";
  inner.split("|").forEach(kv => { const i = kv.indexOf("="); if (i > -1) params[kv.slice(0,i).trim()] = kv.slice(i+1).trim(); });

  const type = params.type ?? "bar";
  const labels = (params.labels ?? "").split(",").map(s => s.trim()).filter(Boolean);
  const values = (params.values ?? "").split(",").map(s => parseFloat(s.trim())).filter(v => !isNaN(v));
  const title = params.title ?? "";
  if (!labels.length || !values.length) return null;
  const data = labels.map((name, i) => ({ name, value: values[i] ?? 0 }));

  return (
    <div className="my-3 rounded-xl overflow-hidden border border-gray-700/60 bg-gray-900 shadow-lg">
      {title && <p className="px-4 py-2.5 text-[11px] font-bold text-gray-300 border-b border-gray-700/60 uppercase tracking-wide">{title}</p>}
      <div className="p-3">
        <ResponsiveContainer width="100%" height={200}>
          {type === "pie" ? (
            <PieChart>
              <Pie data={data} cx="50%" cy="50%" outerRadius={75} dataKey="value" nameKey="name"
                label={(p: { name?: string; percent?: number }) => `${p.name ?? ""} ${((p.percent ?? 0) * 100).toFixed(0)}%`}
                labelLine={false} fontSize={9}>
                {data.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
              </Pie>
              <Tooltip contentStyle={{ background: "#1f2937", border: "none", borderRadius: 8, fontSize: 11 }} />
              <Legend iconSize={8} wrapperStyle={{ fontSize: 10, color: "#9ca3af" }} />
            </PieChart>
          ) : (
            <BarChart data={data} margin={{ top: 4, right: 8, left: -10, bottom: 30 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="name" tick={{ fill: "#9ca3af", fontSize: 9 }} angle={-15} textAnchor="end" />
              <YAxis tick={{ fill: "#9ca3af", fontSize: 10 }} />
              <Tooltip contentStyle={{ background: "#1f2937", border: "none", borderRadius: 8, fontSize: 11 }} />
              <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                {data.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
              </Bar>
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ─── [STAT:...] tag ───────────────────────────────────────────────────────────
const STAT_COLORS: Record<string, string> = {
  blue: "#3b82f6", green: "#10b981", red: "#ef4444",
  amber: "#f59e0b", purple: "#8b5cf6", cyan: "#06b6d4",
};
function StatCard({ raw }: { raw: string }) {
  const params: Record<string, string> = {};
  const inner = raw.match(/^\[STAT:([^\]]*)\]/)?.[1] ?? "";
  inner.split("|").forEach(kv => { const i = kv.indexOf("="); if (i > -1) params[kv.slice(0,i).trim()] = kv.slice(i+1).trim(); });
  const color = STAT_COLORS[params.color ?? "blue"] ?? "#3b82f6";
  return (
    <div className="inline-flex flex-col gap-0.5 rounded-xl border px-4 py-3 min-w-[130px] shadow-sm my-1 mr-2"
      style={{ borderColor: `${color}40`, background: `${color}10` }}>
      <p className="text-[10px] text-gray-500 dark:text-gray-400 font-semibold uppercase tracking-wide">{params.label ?? "Value"}</p>
      <p className="text-2xl font-black leading-none" style={{ color }}>
        {params.value ?? "—"}
        <span className="text-xs font-normal ml-1 text-gray-400">{params.unit}</span>
      </p>
      {params.trend && (
        <p className="text-[10px] font-medium mt-0.5" style={{ color }}>
          {params.trend === "up" ? "↑" : params.trend === "down" ? "↓" : "→"} {params.change}
        </p>
      )}
    </div>
  );
}

// ─── [WEATHER:...] tag ────────────────────────────────────────────────────────
const WEATHER_ICONS: Record<string, string> = {
  sunny: "☀️", clear: "☀️", cloudy: "⛅", overcast: "☁️",
  rain: "🌧️", drizzle: "🌦️", storm: "⛈️", snow: "❄️",
  fog: "🌫️", haze: "🌫️", windy: "💨", hot: "🌡️",
};
function getWIcon(c: string): string {
  const l = c.toLowerCase();
  for (const [k, v] of Object.entries(WEATHER_ICONS)) if (l.includes(k)) return v;
  return "🌤️";
}
function WeatherCard({ raw }: { raw: string }) {
  const params: Record<string, string> = {};
  const inner = raw.match(/^\[WEATHER:([^\]]*)\]/)?.[1] ?? "";
  inner.split("|").forEach(kv => { const i = kv.indexOf("="); if (i > -1) params[kv.slice(0,i).trim()] = kv.slice(i+1).trim(); });
  return (
    <div className="my-3 rounded-2xl overflow-hidden border border-blue-800/40 shadow-lg max-w-xs"
      style={{ background: "linear-gradient(135deg,#1e3a5f 0%,#1d4ed8 60%,#7c3aed 100%)" }}>
      <div className="p-5 text-white">
        <div className="flex items-start justify-between mb-2">
          <div>
            <p className="text-[10px] font-bold opacity-60 uppercase tracking-widest">{params.date ?? "Today"}</p>
            <p className="text-lg font-bold">{params.city ?? "—"}</p>
          </div>
          <span className="text-5xl leading-none">{getWIcon(params.condition ?? "")}</span>
        </div>
        <p className="text-4xl font-black leading-none mb-1">{params.temp ?? "—"}°</p>
        <p className="text-sm opacity-80 capitalize mb-4">{params.condition ?? "—"}</p>
        <div className="grid grid-cols-3 gap-2 bg-white/10 rounded-xl p-3 text-center">
          {[["Humidity", params.humidity], ["Wind", params.wind], ["Feels like", `${params.feels ?? params.temp ?? "—"}°`]].map(([k, v]) => (
            <div key={k}>
              <p className="text-[9px] opacity-60 uppercase">{k}</p>
              <p className="text-sm font-bold">{v ?? "—"}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Custom tag detector ──────────────────────────────────────────────────────
function renderCustomBlock(line: string, i: number): React.ReactNode | null {
  if (/^\[CHART:/.test(line)) return <InlineChart key={i} raw={line} />;
  if (/^\[STAT:/.test(line)) return <StatCard key={i} raw={line} />;
  if (/^\[WEATHER:/.test(line)) return <WeatherCard key={i} raw={line} />;
  return null;
}

// ─── Pre-process: split content into md chunks and custom tag lines ───────────
function splitContent(content: string) {
  const lines = content.split("\n");
  const parts: Array<{ type: "md" | "custom"; content: string }> = [];
  let mdBuf: string[] = [];
  for (const line of lines) {
    if (/^\[(CHART|STAT|WEATHER):/.test(line.trim())) {
      if (mdBuf.length) { parts.push({ type: "md", content: mdBuf.join("\n") }); mdBuf = []; }
      parts.push({ type: "custom", content: line.trim() });
    } else {
      mdBuf.push(line);
    }
  }
  if (mdBuf.length) parts.push({ type: "md", content: mdBuf.join("\n") });
  return parts;
}

// ─── Main export ──────────────────────────────────────────────────────────────
interface RichMarkdownProps {
  content: string;
  dark?: boolean;
  streaming?: boolean;
}

export function RichMarkdown({ content, dark = false, streaming = false }: RichMarkdownProps) {
  const parts = splitContent(content);

  const mdComponents: Parameters<typeof ReactMarkdown>[0]["components"] = {
    // ── Code ──
    code({ className, children }) {
      const match = /language-(\w+)/.exec(className || "");
      const code = String(children).replace(/\n$/, "");
      if (match) return <CodeBlock language={match[1]} code={code} />;
      return (
        <code className={`px-1.5 py-0.5 rounded font-mono text-[11px] ${dark ? "bg-white/10 text-blue-200" : "bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-200"}`}>
          {children}
        </code>
      );
    },
    // ── Table — SmartTable wrapper ──
    table({ children }) {
      return <SmartTable>{children}</SmartTable>;
    },
    // ── thead / tbody — apply premium styles ──
    thead({ children }) {
      return <thead className="bg-gray-900 dark:bg-gray-950 text-white">{children}</thead>;
    },
    tbody({ children }) {
      return <tbody>{children}</tbody>;
    },
    tr({ children }) {
      return <tr className="border-b border-gray-100 dark:border-gray-700 hover:bg-blue-50/40 dark:hover:bg-blue-900/10 transition-colors">{children}</tr>;
    },
    th({ children }) {
      return <th className="px-3 py-2.5 text-left text-[10px] font-bold uppercase tracking-wide text-gray-100 whitespace-nowrap">{children}</th>;
    },
    td({ children }) {
      return <td className="px-3 py-2 text-[11px] text-gray-800 dark:text-gray-200 whitespace-pre-wrap">{children}</td>;
    },
    // ── Typography ──
    p({ children }) { return <p className="mb-2 last:mb-0 leading-relaxed text-[13px]">{children}</p>; },
    h1({ children }) { return <h1 className="text-lg font-extrabold mb-3 mt-4 first:mt-0 pb-1 border-b border-gray-200 dark:border-gray-700">{children}</h1>; },
    h2({ children }) { return <h2 className="text-base font-bold mb-2 mt-3 first:mt-0">{children}</h2>; },
    h3({ children }) { return <h3 className="text-sm font-bold mb-1.5 mt-2 first:mt-0 text-blue-600 dark:text-blue-400">{children}</h3>; },
    ul({ children }) { return <ul className="my-2 space-y-1 pl-0 list-none">{children}</ul>; },
    ol({ children }) { return <ol className="my-2 space-y-1 list-decimal pl-5">{children}</ol>; },
    li({ children }) {
      return (
        <li className="flex gap-2 items-start text-[13px]">
          <span className="mt-[6px] w-1.5 h-1.5 rounded-full bg-blue-500 flex-shrink-0" />
          <span>{children}</span>
        </li>
      );
    },
    blockquote({ children }) {
      return <blockquote className="border-l-4 border-blue-500 pl-4 py-1 my-2 bg-blue-50 dark:bg-blue-950/30 rounded-r-lg text-[12px] italic text-gray-700 dark:text-gray-300">{children}</blockquote>;
    },
    strong({ children }) { return <strong className="font-bold text-gray-900 dark:text-white">{children}</strong>; },
    a({ href, children }) {
      // Issue 15: Sanitize href against dangerous URI schemes (javascript:, data:, vbscript:).
      // AI-generated markdown can contain prompt-injected links; without this guard a
      // `javascript:alert(1)` href would execute in the user's browser when clicked.
      // Allowlist: https://, http://, relative paths, and hash fragments only.
      const safeHref =
        href && /^(https?:\/\/|\/|#)/.test(href) ? href : "#";
      const isExternal = safeHref.startsWith("http");
      return <a href={safeHref} target={isExternal ? "_blank" : undefined} rel="noopener noreferrer" className="text-blue-500 hover:text-blue-400 underline underline-offset-2">{children}</a>;
    },
    hr() { return <hr className="my-3 border-gray-200 dark:border-gray-700" />; },
  };

  return (
    <div className={`rich-markdown text-[13px] leading-relaxed ${dark ? "text-gray-100" : "text-gray-800 dark:text-gray-200"}`}>
      {parts.map((part, i) =>
        part.type === "custom"
          ? renderCustomBlock(part.content, i)
          : (
            <div key={i} className="overflow-x-auto">
              <ReactMarkdown remarkPlugins={[remarkGfm]} components={mdComponents}>
                {part.content}
              </ReactMarkdown>
            </div>
          )
      )}
      {streaming && <span className="inline-block w-2 h-4 bg-blue-500 animate-pulse ml-0.5 rounded-sm align-middle" />}
    </div>
  );
}
