"use client";

import { useState } from "react";
import { updatePreferences, saveOllamaUrl } from "@/lib/settings/actions";
import {
  Sun,
  Moon,
  Monitor,
  Clock,
  Palette,
  Loader2,
  Cpu,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Trash2,
  AlertCircle,
} from "lucide-react";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";

interface PreferencesPageClientProps {
  user: {
    themePreference: string;
    autoDarkMode: boolean;
    accentColor: string;
    ollamaBaseUrl?: string | null;
  };
}

const PRESET_COLORS = [
  { name: "Blue", value: "#3b82f6" },
  { name: "Purple", value: "#a855f7" },
  { name: "Pink", value: "#ec4899" },
  { name: "Green", value: "#10b981" },
  { name: "Orange", value: "#f97316" },
  { name: "Red", value: "#ef4444" },
];

export function PreferencesPageClient({ user }: PreferencesPageClientProps) {
  const { setTheme } = useTheme();
  const router = useRouter();
  const [themePreference, setThemePreference] = useState(user.themePreference);
  const [autoDarkMode, setAutoDarkMode] = useState(user.autoDarkMode);
  const [accentColor, setAccentColor] = useState(user.accentColor);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // ── Ollama URL state ────────────────────────────────────────────────────────
  const [ollamaUrl, setOllamaUrl] = useState(user.ollamaBaseUrl ?? "");
  const [ollamaTestStatus, setOllamaTestStatus] = useState<"idle" | "testing" | "ok" | "fail">("idle");
  const [ollamaTestResult, setOllamaTestResult] = useState<string>("");
  const [isSavingOllama, setIsSavingOllama] = useState(false);

  // ── Helper functions ────────────────────────────────────────────────────────
  const hexToRgb = (hex: string): string => {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    if (!result) return "59, 130, 246";
    return `${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}`;
  };

  const getLighterRgb = (hex: string): string => {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    if (!result) return "96, 165, 250";
    const r = Math.min(255, parseInt(result[1], 16) + 40);
    const g = Math.min(255, parseInt(result[2], 16) + 40);
    const b = Math.min(255, parseInt(result[3], 16) + 40);
    return `${r}, ${g}, ${b}`;
  };

  const updateCssVariables = (color: string) => {
    document.documentElement.style.setProperty("--accent-rgb", hexToRgb(color));
    document.documentElement.style.setProperty("--accent-lighter-rgb", getLighterRgb(color));
  };

  // ── Theme/accent save ───────────────────────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setMessage(null);

    const result = await updatePreferences({ themePreference, autoDarkMode, accentColor });

    if (result.success) {
      setTheme(themePreference);
      updateCssVariables(accentColor);
      setMessage({ type: "success", text: "Preferences updated successfully!" });
      router.refresh();
      setTimeout(() => setMessage(null), 3000);
    } else {
      setMessage({ type: "error", text: result.error || "Failed to update preferences" });
    }
    setIsLoading(false);
  };

  // ── Ollama: Test Connection ─────────────────────────────────────────────────
  const handleTestOllama = async () => {
    if (!ollamaUrl.trim() && !user.ollamaBaseUrl) {
      setOllamaTestResult("Enter a URL first.");
      setOllamaTestStatus("fail");
      return;
    }
    setOllamaTestStatus("testing");
    setOllamaTestResult("");
    try {
      const res = await fetch("/api/user/ollama-test");
      const data = await res.json();
      if (data.available) {
        setOllamaTestStatus("ok");
        setOllamaTestResult(
          `Connected — ${data.modelCount} model${data.modelCount !== 1 ? "s" : ""} found: ${data.models.slice(0, 5).join(", ")}${data.modelCount > 5 ? ` +${data.modelCount - 5} more` : ""}`
        );
      } else {
        setOllamaTestStatus("fail");
        setOllamaTestResult(data.error ?? "Ollama not reachable at that URL.");
      }
    } catch {
      setOllamaTestStatus("fail");
      setOllamaTestResult("Network error while testing connection.");
    }
  };

  // ── Ollama: Save URL ────────────────────────────────────────────────────────
  const handleSaveOllamaUrl = async () => {
    setIsSavingOllama(true);
    const result = await saveOllamaUrl(ollamaUrl || null);
    if (result.success) {
      setMessage({
        type: "success",
        text: result.savedUrl
          ? `Ollama URL saved: ${result.savedUrl}`
          : "Ollama URL cleared — server default will be used.",
      });
      router.refresh();
      setTimeout(() => setMessage(null), 4000);
    } else {
      setMessage({ type: "error", text: result.error || "Failed to save Ollama URL" });
    }
    setIsSavingOllama(false);
  };

  return (
    <div className="space-y-6">
      {message && (
        <div
          role="status"
          className={`px-4 py-3 rounded-xl text-sm flex items-center gap-2.5 border ${
            message.type === "success"
              ? "bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800 text-green-700 dark:text-green-400"
              : "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 text-red-700 dark:text-red-400"
          }`}
        >
          {message.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 flex-shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {/* ── Theme & Accent card ─────────────────────────────────────────── */}
      <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-sm p-6">
        <div className="mb-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
            Appearance & Theme
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Choose your color mode and workspace accent color.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
              Theme Mode
            </label>
            <div className="grid grid-cols-3 gap-3">
              {(["light", "dark", "system"] as const).map((t) => {
                const isSelected = themePreference === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setThemePreference(t)}
                    className={`flex flex-col items-center gap-2.5 p-4 rounded-xl border transition-all ${
                      isSelected
                        ? "text-gray-900 dark:text-gray-100 shadow-sm"
                        : "border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-900/40 text-gray-600 dark:text-gray-400 hover:border-gray-300 dark:hover:border-gray-600"
                    }`}
                    style={
                      isSelected
                        ? {
                            borderColor: "rgb(var(--accent-rgb))",
                            backgroundColor: "rgba(var(--accent-rgb), 0.08)",
                          }
                        : undefined
                    }
                  >
                    {t === "light" ? (
                      <Sun
                        className="h-5 w-5"
                        style={isSelected ? { color: "rgb(var(--accent-rgb))" } : undefined}
                      />
                    ) : t === "dark" ? (
                      <Moon
                        className="h-5 w-5"
                        style={isSelected ? { color: "rgb(var(--accent-rgb))" } : undefined}
                      />
                    ) : (
                      <Monitor
                        className="h-5 w-5"
                        style={isSelected ? { color: "rgb(var(--accent-rgb))" } : undefined}
                      />
                    )}
                    <span className="text-sm font-medium capitalize">{t}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 p-4 bg-gray-50/70 dark:bg-gray-900/40 rounded-xl border border-gray-200 dark:border-gray-700">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="p-2.5 rounded-xl flex-shrink-0"
                style={{ backgroundColor: "rgba(var(--accent-rgb), 0.1)" }}
              >
                <Clock className="h-5 w-5" style={{ color: "rgb(var(--accent-rgb))" }} />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
                  Auto Dark Mode
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Automatically switch to dark mode from 6 PM to 6 AM
                </p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer flex-shrink-0">
              <input
                type="checkbox"
                checked={autoDarkMode}
                onChange={(e) => setAutoDarkMode(e.target.checked)}
                aria-label="Toggle Auto Dark Mode"
                className="sr-only peer"
              />
              <div
                className="w-11 h-6 bg-gray-300 dark:bg-gray-700 rounded-full peer peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-[rgb(var(--accent-rgb))]/30 peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:shadow-sm after:transition-all"
                style={autoDarkMode ? { backgroundColor: "rgb(var(--accent-rgb))" } : undefined}
              />
            </label>
          </div>

          <div>
            <label className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
              <Palette className="h-4 w-4" style={{ color: "rgb(var(--accent-rgb))" }} />
              <span>Accent Color</span>
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 mb-3">
              {PRESET_COLORS.map((color) => {
                const isSelected = accentColor.toLowerCase() === color.value.toLowerCase();
                return (
                  <button
                    key={color.value}
                    type="button"
                    onClick={() => setAccentColor(color.value)}
                    className={`h-10 rounded-xl border-2 transition-all ${
                      isSelected
                        ? "border-gray-900 dark:border-white ring-2 ring-offset-2 ring-gray-300 dark:ring-gray-600 dark:ring-offset-gray-800 scale-[1.03]"
                        : "border-transparent hover:scale-[1.02]"
                    }`}
                    style={{ backgroundColor: color.value }}
                    title={color.name}
                    aria-label={`Select ${color.name} accent color`}
                  />
                );
              })}
            </div>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value)}
                aria-label="Custom accent color picker"
                className="h-10 w-14 rounded-xl border border-gray-200 dark:border-gray-700 bg-transparent cursor-pointer p-0.5"
              />
              <input
                type="text"
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value)}
                aria-label="Accent color hex value"
                className="flex-1 px-3.5 py-2.5 text-sm font-mono border border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50/70 dark:bg-gray-900/60 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-[rgb(var(--accent-rgb))]/25 focus:border-[rgb(var(--accent-rgb))] transition-colors"
                placeholder="#3b82f6"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end border-t border-gray-100 dark:border-gray-700/70">
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-50 transition-all active:scale-[0.99]"
              style={{
                background:
                  "linear-gradient(to right, rgb(var(--accent-rgb)), rgb(var(--accent-lighter-rgb)))",
              }}
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>Save Preferences</span>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* ── AI & Local Models card ──────────────────────────────────────── */}
      <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-sm p-6 space-y-5">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-green-50 dark:bg-green-900/20 flex-shrink-0">
            <Cpu className="h-5 w-5 text-green-600 dark:text-green-400" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
              Local AI Models (Ollama)
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Use your own Ollama instance for chat and agent swarm.
            </p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800/70 text-xs text-blue-800 dark:text-blue-300 space-y-1.5">
          <p className="font-semibold text-blue-900 dark:text-blue-200">
            Running on Vercel or remote hosting?
          </p>
          <p>
            Cloud deployments can&apos;t reach <code className="bg-blue-100 dark:bg-blue-800/60 px-1.5 py-0.5 rounded">localhost:11434</code>. Expose your local Ollama instance with a tunnel:
          </p>
          <ul className="space-y-1 list-disc list-inside text-blue-700 dark:text-blue-300">
            <li>
              <strong>ngrok:</strong> <code className="bg-blue-100 dark:bg-blue-800/60 px-1.5 py-0.5 rounded">ngrok http 11434</code>
            </li>
            <li>
              <strong>Cloudflare Tunnel:</strong> <code className="bg-blue-100 dark:bg-blue-800/60 px-1.5 py-0.5 rounded">cloudflared tunnel --url http://localhost:11434</code>
            </li>
            <li>
              <strong>LAN / VPS:</strong> <code className="bg-blue-100 dark:bg-blue-800/60 px-1.5 py-0.5 rounded">http://192.168.1.x:11434</code>
            </li>
          </ul>
        </div>

        <div className="space-y-3">
          <label
            htmlFor="ollama-base-url"
            className="block text-sm font-medium text-gray-700 dark:text-gray-300"
          >
            Ollama Endpoint URL
          </label>
          <div className="flex gap-2">
            <input
              type="url"
              id="ollama-base-url"
              value={ollamaUrl}
              onChange={(e) => {
                setOllamaUrl(e.target.value);
                setOllamaTestStatus("idle");
              }}
              placeholder="https://xxxx.ngrok-free.app or http://192.168.1.x:11434"
              className="flex-1 px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-900/60 text-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-[rgb(var(--accent-rgb))]/25 focus:border-[rgb(var(--accent-rgb))] transition-colors"
            />
            {ollamaUrl && (
              <button
                type="button"
                onClick={() => {
                  setOllamaUrl("");
                  setOllamaTestStatus("idle");
                }}
                className="px-3 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-400 hover:text-red-500 hover:border-red-300 dark:hover:border-red-800 transition-colors"
                title="Clear URL"
                aria-label="Clear Ollama URL"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>

          {ollamaTestStatus !== "idle" && (
            <div
              className={`flex items-start gap-2.5 px-4 py-3 rounded-xl text-sm border ${
                ollamaTestStatus === "testing"
                  ? "bg-gray-50 dark:bg-gray-900/40 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400"
                  : ollamaTestStatus === "ok"
                  ? "bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800 text-green-700 dark:text-green-400"
                  : "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 text-red-700 dark:text-red-400"
              }`}
            >
              {ollamaTestStatus === "testing" && (
                <RefreshCw className="w-4 h-4 animate-spin flex-shrink-0 mt-0.5" />
              )}
              {ollamaTestStatus === "ok" && (
                <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
              )}
              {ollamaTestStatus === "fail" && (
                <XCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              )}
              <span>{ollamaTestStatus === "testing" ? "Testing connection…" : ollamaTestResult}</span>
            </div>
          )}

          {user.ollamaBaseUrl && (
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Current saved URL:{" "}
              <code className="bg-gray-100 dark:bg-gray-700 px-1.5 py-0.5 rounded">
                {user.ollamaBaseUrl}
              </code>
            </p>
          )}

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 dark:border-gray-700/70">
            <button
              type="button"
              onClick={handleTestOllama}
              disabled={ollamaTestStatus === "testing"}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/60 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <RefreshCw
                className={`w-4 h-4 ${ollamaTestStatus === "testing" ? "animate-spin" : ""}`}
              />
              <span>Test Connection</span>
            </button>
            <button
              type="button"
              onClick={handleSaveOllamaUrl}
              disabled={isSavingOllama}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-50 disabled:cursor-not-allowed transition-all active:scale-[0.99]"
              style={{
                background:
                  "linear-gradient(to right, rgb(var(--accent-rgb)), rgb(var(--accent-lighter-rgb)))",
              }}
            >
              {isSavingOllama ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              <span>{ollamaUrl ? "Save URL" : "Clear & Use Server Default"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
