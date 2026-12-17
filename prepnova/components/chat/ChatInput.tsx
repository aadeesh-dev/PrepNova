"use client";

import { useState, useRef, ChangeEvent, useEffect } from "react";
import { Send, Paperclip, Square, ChevronDown, Sparkles, Cpu, Mic, MicOff, Hand, VideoOff } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { cn, generateId } from "@/lib/utils";
import { FileAttachment } from "./FileAttachment";
import type { ModelInfo } from "@/app/api/models/route";
import { motion, AnimatePresence } from "framer-motion";

interface FilePreview {
  id: string;
  fileName: string;
  fileType: string;
  mimeType: string;
  fileSize: number;
  fileUrl: string;
}

/** Voice/sign controls passed in from UniversalInput */
export interface InputAccessibilityControls {
  voice?: {
    isSupported: boolean;
    isActive: boolean;
    isDisabled: boolean;
    toggle: () => void;
  };
  sign?: {
    isSupported: boolean;
    isActive: boolean;
    isError: boolean;
    isDisabled: boolean;
    toggle: () => void;
  };
}

interface ChatInputProps {
  onSend: (message: string, attachments: FilePreview[], model?: string, provider?: string) => void;
  onStop?: () => void;
  isLoading: boolean;
  disabled?: boolean;
  injectText?: { key: number; text: string } | null;
  /** Inline mic / sign controls to render inside the input row */
  a11y?: InputAccessibilityControls;
}

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"];
const ALLOWED_DOC_TYPES = ["application/pdf", "text/plain", "text/markdown"];

export function ChatInput({ onSend, onStop, isLoading, disabled, injectText, a11y }: ChatInputProps) {
  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState<FilePreview[]>([]);
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [selectedModel, setSelectedModel] = useState<ModelInfo | null>(null);
  const [showModelDropdown, setShowModelDropdown] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const prevInjectKeyRef = useRef(-1);

  useEffect(() => {
    if (!injectText || injectText.key === prevInjectKeyRef.current) return;
    prevInjectKeyRef.current = injectText.key;
    requestAnimationFrame(() => {
      setInput(prev => (prev ? `${prev} ${injectText.text}` : injectText.text));
      if (!textareaRef.current) return;
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
      textareaRef.current.focus();
    });
  }, [injectText]);

  useEffect(() => {
    const fetchModels = async () => {
      try {
        const response = await fetch('/api/models');
        if (response.ok) {
          const data = await response.json();
          const available = data.models.filter((m: ModelInfo) => m.available);
          setModels(available);
          if (available[0]) setSelectedModel(available[0]);
        }
      } catch (e) { console.error(e); }
    };
    fetchModels();
  }, []);

  const handleFileSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    for (const file of files) {
      if (file.size > MAX_FILE_SIZE) { alert(`${file.name} exceeds 10 MB.`); continue; }
      const isImage = ALLOWED_IMAGE_TYPES.includes(file.type);
      const isDoc = ALLOWED_DOC_TYPES.includes(file.type);
      if (!isImage && !isDoc) { alert(`${file.type} is not supported.`); continue; }
      const reader = new FileReader();
      reader.onload = (ev) => {
        setAttachments(prev => [...prev, {
          id: generateId(), fileName: file.name,
          fileType: isImage ? "image" : "document",
          mimeType: file.type, fileSize: file.size, fileUrl: ev.target?.result as string,
        }]);
      };
      reader.readAsDataURL(file);
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if ((!input.trim() && attachments.length === 0) || isLoading || disabled) return;
    onSend(input, attachments, selectedModel?.id, selectedModel?.provider);
    setInput("");
    setAttachments([]);
    if (textareaRef.current) textareaRef.current.style.height = "auto";
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSubmit(e); }
  };

  const handleInputChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  };

  const hasContent = input.trim() || attachments.length > 0;

  return (
    <div className="border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-4 py-3">
      <form onSubmit={handleSubmit} className="max-w-3xl mx-auto">

        {/* Attachment previews */}
        <AnimatePresence>
          {attachments.length > 0 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="mb-2 flex flex-wrap gap-2 overflow-hidden"
            >
              {attachments.map((a) => (
                <FileAttachment
                  key={a.id}
                  attachment={a}
                  onRemove={() => setAttachments(p => p.filter(x => x.id !== a.id))}
                  isPreview
                />
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Main input container ── */}
        <div className="flex flex-col rounded-2xl border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-900/60 focus-within:bg-white dark:focus-within:bg-gray-900 focus-within:border-[rgb(var(--accent-rgb))]/60 focus-within:ring-2 focus-within:ring-[rgb(var(--accent-rgb))]/20 transition-all shadow-sm">

          {/* Single row: attach | textarea | [mic] [hand] | [stop/send] */}
          <div className="flex items-end gap-1.5 px-2 py-2">

            {/* Hidden file input */}
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={[...ALLOWED_IMAGE_TYPES, ...ALLOWED_DOC_TYPES].join(",")}
              onChange={handleFileSelect}
              className="hidden"
            />

            {/* Attach */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isLoading || disabled}
              aria-label="Attach file"
              className="flex-shrink-0 h-9 w-9 flex items-center justify-center rounded-xl text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"
            >
              <Paperclip className="h-[17px] w-[17px]" />
            </button>

            {/* Textarea */}
            <Textarea
              ref={textareaRef}
              value={input}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              placeholder="Message…"
              className="flex-1 min-h-[36px] max-h-[200px] border-none focus-visible:ring-0 focus-visible:ring-offset-0 resize-none py-1.5 px-1 text-sm bg-transparent text-gray-800 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-600 shadow-none leading-relaxed"
              rows={1}
              disabled={disabled}
            />

            {/* ── Right-side inline controls (Gemini-style) ── */}
            <div className="flex items-center gap-1 flex-shrink-0">

              {/* Mic button — only if supported */}
              {a11y?.voice?.isSupported && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={a11y.voice.toggle}
                    disabled={disabled || a11y.voice.isDisabled}
                    aria-label={a11y.voice.isActive ? "Stop voice input" : "Start voice input"}
                    aria-pressed={a11y.voice.isActive}
                    className={cn(
                      "h-9 w-9 flex items-center justify-center rounded-xl transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300 disabled:opacity-40",
                      a11y.voice.isActive
                        ? "text-indigo-500 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/15"
                        : "text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                    )}
                  >
                    {a11y.voice.isActive
                      ? <MicOff className="h-[17px] w-[17px]" aria-hidden />
                      : <Mic    className="h-[17px] w-[17px]" aria-hidden />
                    }
                  </button>
                  {/* Active pulse ring */}
                  {a11y.voice.isActive && (
                    <span className="absolute inset-0 rounded-xl border border-indigo-400 animate-ping opacity-40 pointer-events-none" aria-hidden />
                  )}
                </div>
              )}

              {/* Sign / hand button — only if supported */}
              {a11y?.sign?.isSupported && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={a11y.sign.toggle}
                    disabled={disabled || a11y.sign.isDisabled}
                    aria-label={a11y.sign.isActive ? "Stop sign input" : "Start sign language input"}
                    aria-pressed={a11y.sign.isActive}
                    className={cn(
                      "h-9 w-9 flex items-center justify-center rounded-xl transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300 disabled:opacity-40",
                      a11y.sign.isActive
                        ? "text-indigo-500 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/15"
                        : a11y.sign.isError
                        ? "text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10"
                        : "text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                    )}
                  >
                    {a11y.sign.isActive
                      ? <VideoOff className="h-[17px] w-[17px]" aria-hidden />
                      : <Hand     className="h-[17px] w-[17px]" aria-hidden />
                    }
                  </button>
                  {a11y.sign.isActive && (
                    <span className="absolute inset-0 rounded-xl border border-indigo-400 animate-ping opacity-40 pointer-events-none" aria-hidden />
                  )}
                </div>
              )}

              {/* Divider when voice/sign are present */}
              {(a11y?.voice?.isSupported || a11y?.sign?.isSupported) && (
                <div className="h-5 w-px bg-gray-200 dark:bg-gray-700 mx-0.5" />
              )}

              {/* Stop / Send */}
              {isLoading ? (
                <button
                  type="button"
                  onClick={(e) => { e.preventDefault(); onStop?.(); }}
                  aria-label="Stop generating"
                  className="h-9 w-9 flex items-center justify-center rounded-xl bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"
                >
                  <Square className="h-4 w-4 fill-current" />
                </button>
              ) : (
                <motion.button
                  type="submit"
                  disabled={!hasContent || !!disabled}
                  aria-label="Send message"
                  whileTap={hasContent ? { scale: 0.88 } : {}}
                  className={cn(
                    "h-9 w-9 flex items-center justify-center rounded-xl transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[rgb(var(--accent-rgb))]/40",
                    hasContent
                      ? "text-white shadow-sm hover:opacity-95"
                      : "bg-gray-100 dark:bg-gray-700/60 text-gray-300 dark:text-gray-600 cursor-not-allowed"
                  )}
                  style={hasContent ? { background: "linear-gradient(to right, rgb(var(--accent-rgb)), rgb(var(--accent-lighter-rgb)))" } : undefined}
                >
                  <Send className="h-4 w-4" />
                </motion.button>
              )}
            </div>
          </div>

          {/* Bottom bar: model selector + hint */}
          <div className="px-3 pb-2 flex items-center">
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowModelDropdown(!showModelDropdown)}
                disabled={disabled}
                  className="flex items-center gap-1.5 h-[28px] px-2 rounded-lg text-xs text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors focus-visible:outline-none"
              >
                {selectedModel?.provider === 'gemini'
                  ? <Sparkles className="h-3 w-3 text-indigo-400" />
                  : <Cpu className="h-3 w-3 text-gray-400" />
                }
                <span className="font-medium text-gray-500 dark:text-gray-400">{selectedModel?.name || 'Select model'}</span>
                <ChevronDown className={cn("h-3 w-3 text-gray-400 transition-transform", showModelDropdown && "rotate-180")} />
              </button>

              <AnimatePresence>
                {showModelDropdown && (
                  <motion.div
                    initial={{ opacity: 0, y: 4, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.97 }}
                    transition={{ duration: 0.12 }}
                    className="absolute bottom-full left-0 mb-2 w-68 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg z-50 max-h-64 overflow-y-auto"
                  >
                    <div className="p-1.5">
                      {models.length === 0 ? (
                        <div className="px-3 py-2 text-xs text-gray-400">Loading models…</div>
                      ) : (
                        <>
                          {models.filter(m => m.provider === 'gemini').length > 0 && (
                            <div className="mb-1">
                              <div className="px-3 py-1.5 text-[10px] font-semibold text-gray-400 dark:text-gray-600 uppercase tracking-widest">Cloud</div>
                              {models.filter(m => m.provider === 'gemini').map((model) => (
                                <button key={model.id}
                                  onClick={() => { setSelectedModel(model); setShowModelDropdown(false); }}
                                  className={cn(
                                    "w-full flex items-start gap-2.5 px-3 py-2 text-left rounded-lg transition-colors min-h-[44px]",
                                    selectedModel?.id === model.id
                                      ? "bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300"
                                      : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700/60"
                                  )}
                                >
                                  <Sparkles className="h-3.5 w-3.5 mt-0.5 text-indigo-400 flex-shrink-0" />
                                  <div className="min-w-0">
                                    <div className="text-sm font-medium truncate">{model.name}</div>
                                    <div className="text-xs text-gray-400 truncate mt-0.5">{model.description}</div>
                                  </div>
                                </button>
                              ))}
                            </div>
                          )}
                          {models.filter(m => m.provider === 'ollama').length > 0 && (
                            <div>
                              <div className="px-3 py-1.5 text-[10px] font-semibold text-gray-400 dark:text-gray-600 uppercase tracking-widest">Local</div>
                              {models.filter(m => m.provider === 'ollama').map((model) => (
                                <button key={model.id}
                                  onClick={() => { setSelectedModel(model); setShowModelDropdown(false); }}
                                  className={cn(
                                    "w-full flex items-start gap-2.5 px-3 py-2 text-left rounded-lg transition-colors min-h-[44px]",
                                    selectedModel?.id === model.id
                                      ? "bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300"
                                      : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700/60"
                                  )}
                                >
                                  <Cpu className="h-3.5 w-3.5 mt-0.5 text-gray-400 flex-shrink-0" />
                                  <div className="min-w-0">
                                    <div className="text-sm font-medium truncate">{model.name}</div>
                                    <div className="text-xs text-gray-400 truncate mt-0.5">{model.description}</div>
                                  </div>
                                </button>
                              ))}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <span className="ml-auto text-[11px] text-gray-300 dark:text-gray-600 hidden sm:block">Shift+Enter for new line</span>
          </div>
        </div>
      </form>
    </div>
  );
}
