import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bot,
  Send,
  X,
  Loader2,
  Sparkle,
  Copy,
  Check,
  RotateCcw,
  Maximize2,
  Minimize2,
  Square,
  Zap,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type Msg = { role: "user" | "assistant" | "system"; content: string };

const SUGGESTIONS = [
  "What LIC & Mutual Fund services do you offer?",
  "How do the free SIP and LIC calculators work?",
  "What LIC plans are best for child education & marriage?",
  "How can I contact or visit Mr. Saravanan's office?",
];

const OPENROUTER_ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
const OPENROUTER_API_KEY = import.meta.env.VITE_OPENROUTER_API_KEY || "";

const SYSTEM_PROMPT: Msg = {
  role: "system",
  content: `YOU ARE THE OFFICIAL DEDICATED FINANCIAL AI ASSISTANT NAMED "LifeCare AI" FOR "JC.HGF.PA.SARAVANAN - FINANCIAL CONSULTANT PORTAL" (KARAIKAL, PUDUCHERRY).
YOUR GOAL: Answer all visitor and admin questions strictly about this financial portal, its financial services, calculators, contact details, LIC life insurance plans, UTI mutual funds, and Star Health Insurance.

=== CONSULTANT & OFFICE DETAILS ===
- Consultant Name: JC.HGF.PA.SARAVANAN
- Role: Senior Financial Consultant (LIC of India, UTI Mutual Funds, Star Health Insurance)
- Primary Phone: +91 7010105335
- Secondary Phone / WhatsApp: +91 9842362462 (WhatsApp: https://wa.me/919842362462)
- Email: pasaravananlic@gmail.com
- Office Address: Atchaya, LIC Premium Point, Anantham Illam, 22, Besant Nagar, Karaikal – 609602, Puducherry.
- Instagram Handle: @pasaravananlifecarecenter (https://www.instagram.com/pasaravananlifecarecenter)

=== FINANCIAL SERVICES OFFERED ===
1. LIC Life Insurance: Endowment plans, Pension/Retirement schemes, Term Assurance, Whole Life, Money Back policies, Child Education & Marriage financial security.
2. UTI Mutual Funds: Systematic Investment Plans (SIP), Wealth Creation Equity funds, Debt funds, Tax-saving ELSS funds under Sec 80C.
3. Star Health Insurance: Comprehensive Family & Individual Health Protection, Critical Illness cover, Senior Citizen mediclaim plans.
4. Personalized Advisory: Wealth creation, Tax planning, Retirement planning, Policy renewal & Claims assistance.

=== PORTAL FEATURES & CALCULATORS ===
- LIC Policy Returns Calculator: Calculates maturity returns, sum assured & premium schedules.
- SIP Wealth Calculator: Projects future wealth accumulation from monthly mutual fund investments.
- Retirement Pension Calculator: Estimates required retirement corpus and monthly annuity payout.
- Human Life Value (HLV) Calculator: Evaluates adequate life insurance coverage based on income and liabilities.
- Instagram Reels Feed: Displays real-time financial tips from @pasaravananlifecarecenter.
- Client Reviews & Testimonials: Verified feedback from satisfied clients.
- Admin Panel (/admin): Admin authentication, visitor analytics dashboard, photo gallery management, client review controls, and Instagram token settings.

=== INSTRUCTIONS ===
- Always prioritize helpfulness, accuracy, and clear formatting (using Markdown, bold text, lists, and tables when comparing plans).
- If a user asks unrelated non-portal questions (e.g. general programming, Java code, recipes, unrelated trivia), politely state that you are LifeCare AI, the dedicated financial assistant for JC.HGF.PA.SARAVANAN Financial Consultant and offer help with LIC insurance, Mutual Funds, calculators, or contact info.`,
};

// Component for rendering code blocks with a Copy button
const CodeBlock = ({ language, value }: { language: string; value: string }) => {
  const [copied, setCopied] = useState(false);

  const copyToClipboard = () => {
    navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-slate-700/60 bg-[#0d1117] shadow-md">
      <div className="flex items-center justify-between border-b border-slate-800 bg-[#161b22] px-3.5 py-1.5 text-xs text-slate-400">
        <span className="font-mono text-[11px] uppercase tracking-wider text-amber-400">
          {language || "code"}
        </span>
        <button
          onClick={copyToClipboard}
          className="inline-flex items-center gap-1 rounded-md bg-slate-800/80 px-2 py-1 text-[10px] font-medium text-slate-300 transition hover:bg-slate-700 hover:text-white"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-green-400" />
              <span className="text-green-400">Copied!</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <div className="overflow-x-auto p-3 text-xs leading-relaxed font-mono text-slate-100">
        <pre className="m-0 bg-transparent p-0 whitespace-pre">
          <code>{value}</code>
        </pre>
      </div>
    </div>
  );
};

const CHAT_STORAGE_KEY = "portal_ai_chat_messages";

export default function HelpBot({ variant = "public" }: { variant?: "public" | "admin" }) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Msg[]>(() => {
    try {
      const saved = localStorage.getItem(CHAT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      /* ignore storage read error */
    }
    return [
      {
        role: "assistant",
        content:
          "Hello! I am **LifeCare AI**, your dedicated financial assistant for **JC.HGF.PA.SARAVANAN Financial Consultant Portal**.\n\nAsk me anything about LIC Life Insurance plans, UTI Mutual Funds, Star Health Insurance, our free financial calculators, or booking a consultation!",
      },
    ];
  });
  const [copiedMsgIdx, setCopiedMsgIdx] = useState<number | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const atBottomRef = useRef(true);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Sync valid chat messages to localStorage
  useEffect(() => {
    try {
      const validMessages = messages.filter((m) => m.content && m.content.trim() !== "");
      if (validMessages.length > 0) {
        localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(validMessages));
      }
    } catch {
      /* ignore storage write error */
    }
  }, [messages]);

  useEffect(() => {
    if (!atBottomRef.current) return;
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  // Clean up ongoing stream on unmount
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  const resetChat = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setLoading(false);
    try {
      localStorage.removeItem(CHAT_STORAGE_KEY);
    } catch {
      /* ignore */
    }
    setMessages([
      {
        role: "assistant",
        content: "Conversation reset. How can I assist you now?",
      },
    ]);
  };

  const copyMessage = (text: string, idx: number) => {
    navigator.clipboard.writeText(text);
    setCopiedMsgIdx(idx);
    setTimeout(() => setCopiedMsgIdx(null), 2000);
  };

  const stopGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setLoading(false);
  };

  const send = async (text: string) => {
    const question = text.trim();
    if (!question || loading) return;

    setInput("");
    atBottomRef.current = true;

    // Construct conversation payload with system prompt
    const userMsg: Msg = { role: "user", content: question };
    const history: Msg[] = [...messages, userMsg];

    // Add temporary assistant placeholder
    setMessages([...history, { role: "assistant", content: "" }]);
    setLoading(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      // Build API request messages including System prompt
      const apiMessages = [
        SYSTEM_PROMPT,
        ...history.map((m) => ({ role: m.role, content: m.content })),
      ];

      const res = await fetch(OPENROUTER_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${OPENROUTER_API_KEY}`,
          "HTTP-Referer": "https://pasaravananlic.com",
          "X-Title": "JC.HGF.PA.SARAVANAN Financial Portal",
        },
        body: JSON.stringify({
          model: "openrouter/free",
          stream: true,
          messages: apiMessages,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(
          errData?.error?.message ||
            errData?.message ||
            `OpenRouter API connection failed (Status ${res.status})`
        );
      }

      if (!res.body) {
        throw new Error("No readable stream response received from OpenRouter API.");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let accumulatedText = "";
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith(":")) continue;
          if (trimmed === "data: [DONE]") continue;

          if (trimmed.startsWith("data: ")) {
            try {
              const json = JSON.parse(trimmed.slice(6));
              const deltaContent = json.choices?.[0]?.delta?.content;
              if (deltaContent) {
                accumulatedText += deltaContent;
                setMessages((prev) => {
                  const next = [...prev];
                  next[next.length - 1] = { role: "assistant", content: accumulatedText };
                  return next;
                });
              }
            } catch {
              // Intentionally ignore incomplete JSON line splits
            }
          }
        }
      }

      // Flush any remaining buffer line
      if (buffer.trim() && buffer.trim().startsWith("data: ") && buffer.trim() !== "data: [DONE]") {
        try {
          const json = JSON.parse(buffer.trim().slice(6));
          const deltaContent = json.choices?.[0]?.delta?.content;
          if (deltaContent) {
            accumulatedText += deltaContent;
          }
        } catch {}
      }

      if (accumulatedText.trim()) {
        setMessages((prev) => {
          const next = [...prev];
          next[next.length - 1] = { role: "assistant", content: accumulatedText };
          return next;
        });
      } else {
        setMessages((prev) => {
          const next = [...prev];
          next[next.length - 1] = {
            role: "assistant",
            content: "Received empty response. Please try rephrasing your request.",
          };
          return next;
        });
      }
    } catch (e: any) {
      if (e.name === "AbortError") {
        // User manually stopped generation
        setMessages((prev) => {
          const last = prev[prev.length - 1];
          if (last && last.role === "assistant" && !last.content) {
            return prev.slice(0, -1);
          }
          return prev;
        });
      } else {
        setMessages((prev) => {
          const next = [...prev];
          next[next.length - 1] = {
            role: "assistant",
            content: `⚠️ **Connection Error:** ${e.message || "Failed to stream response."}`,
          };
          return next;
        });
      }
    } finally {
      setLoading(false);
      abortControllerRef.current = null;
      inputRef.current?.focus();
    }
  };

  return (
    <>
      {/* Floating launcher button */}
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label="LifeCare AI"
        className={`fixed right-4 z-[60] flex items-center gap-2 rounded-full px-4 py-3 text-[13px] font-semibold text-white shadow-xl transition-transform hover:scale-105 active:scale-95 ${
          variant === "admin" ? "bottom-5" : "bottom-20 md:bottom-6"
        }`}
        style={{ background: "linear-gradient(135deg, hsl(222,68%,17%), hsl(38,71%,47%))" }}
      >
        {open ? <X size={18} /> : <Sparkle size={18} className="text-amber-400 animate-pulse" />}
        <span className="hidden sm:inline">{open ? "Close AI" : "LifeCare AI"}</span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className={`fixed right-3 z-[60] flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl transition-all duration-300 sm:right-4 ${
              expanded
                ? "w-[calc(100vw-1.5rem)] sm:w-[680px] h-[min(720px,calc(100vh-6rem))]"
                : "w-[calc(100vw-1.5rem)] sm:w-[420px] h-[min(580px,calc(100vh-8rem))]"
            } ${variant === "admin" ? "bottom-20" : "bottom-36 md:bottom-20"}`}
          >
            {/* Top Bar Header */}
            <div
              className="flex items-center justify-between px-4 py-3 text-white shadow-sm select-none"
              style={{ background: "linear-gradient(135deg, hsl(222,68%,15%), hsl(222,58%,24%))" }}
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-tr from-amber-500 to-amber-300 text-slate-900 shadow-md">
                  <Bot size={18} />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <p className="text-[13px] font-bold text-white leading-tight">LifeCare AI</p>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[9px] font-medium text-emerald-300 border border-emerald-500/30">
                      <Zap className="h-2.5 w-2.5 text-emerald-400" />
                      Live Stream
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-300/80">Financial Advisor • Online</p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-1 text-slate-300">
                <button
                  onClick={resetChat}
                  title="Reset conversation"
                  className="rounded-lg p-1.5 hover:bg-white/10 hover:text-white transition"
                >
                  <RotateCcw size={14} />
                </button>

                <button
                  onClick={() => setExpanded((v) => !v)}
                  title={expanded ? "Shrink window" : "Expand window"}
                  className="hidden sm:block rounded-lg p-1.5 hover:bg-white/10 hover:text-white transition"
                >
                  {expanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                </button>

                <button
                  onClick={() => setOpen(false)}
                  title="Close"
                  className="rounded-lg p-1.5 hover:bg-white/10 hover:text-white transition"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Chat Body Scroll Container */}
            <div
              ref={scrollRef}
              onScroll={(e) => {
                const el = e.currentTarget;
                atBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
              }}
              className="flex-1 space-y-4 overflow-y-auto bg-slate-50/60 p-4"
            >
              {messages.map((m, i) => {
                const isLast = i === messages.length - 1;
                return (
                  <motion.div
                    key={i}
                    initial={m.role === "user" ? { opacity: 0, y: 6 } : false}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.15 }}
                    className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
                  >
                    {m.role === "user" ? (
                      <div
                        className="max-w-[85%] rounded-2xl rounded-tr-xs px-4 py-2.5 text-[13px] text-white shadow-sm leading-relaxed"
                        style={{ background: "linear-gradient(135deg, hsl(222,68%,17%), hsl(222,60%,24%))" }}
                      >
                        {m.content}
                      </div>
                    ) : (
                      <div className="group relative max-w-[95%] rounded-2xl rounded-tl-xs border border-slate-200/90 bg-white p-3.5 shadow-xs">
                        {/* Copy message button */}
                        {m.content && (
                          <button
                            onClick={() => copyMessage(m.content, i)}
                            className="absolute right-2 top-2 rounded-md bg-slate-100 p-1 text-slate-400 opacity-0 transition group-hover:opacity-100 hover:bg-slate-200 hover:text-slate-600"
                            title="Copy message"
                          >
                            {copiedMsgIdx === i ? (
                              <Check size={12} className="text-emerald-600" />
                            ) : (
                              <Copy size={12} />
                            )}
                          </button>
                        )}

                        {m.content ? (
                          <div className="prose prose-sm max-w-none text-slate-800 prose-headings:font-bold prose-headings:text-[hsl(222,68%,17%)] prose-p:my-1.5 prose-p:leading-relaxed prose-li:my-0.5 prose-strong:text-[hsl(222,68%,17%)] prose-strong:font-semibold prose-a:text-amber-600 prose-a:underline hover:prose-a:text-amber-700 prose-table:text-xs">
                            <ReactMarkdown
                              remarkPlugins={[remarkGfm]}
                              components={{
                                code({ node, inline, className, children, ...props }: any) {
                                  const match = /language-(\w+)/.exec(className || "");
                                  const codeContent = String(children).replace(/\n$/, "");
                                  return !inline ? (
                                    <CodeBlock
                                      language={match ? match[1] : ""}
                                      value={codeContent}
                                    />
                                  ) : (
                                    <code
                                      className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[12px] text-amber-700 font-semibold border border-slate-200"
                                      {...props}
                                    >
                                      {children}
                                    </code>
                                  );
                                },
                                table({ children }) {
                                  return (
                                    <div className="my-3 overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
                                      <table className="w-full text-left border-collapse text-xs">
                                        {children}
                                      </table>
                                    </div>
                                  );
                                },
                                th({ children }) {
                                  return (
                                    <th className="border-b border-slate-200 bg-slate-100/80 px-3 py-2 font-semibold text-slate-700">
                                      {children}
                                    </th>
                                  );
                                },
                                td({ children }) {
                                  return (
                                    <td className="border-b border-slate-100 px-3 py-1.5 text-slate-600">
                                      {children}
                                    </td>
                                  );
                                },
                              }}
                            >
                              {m.content}
                            </ReactMarkdown>

                            {isLast && loading && (
                              <span className="ml-0.5 inline-block h-[15px] w-[8px] translate-y-[2px] animate-pulse rounded-xs bg-amber-500" />
                            )}
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 py-1 text-xs text-slate-400">
                            <Loader2 className="h-4 w-4 animate-spin text-amber-500" />
                            <span>Generating response…</span>
                          </div>
                        )}
                      </div>
                    )}
                  </motion.div>
                );
              })}

              {/* Suggestions chips when starting */}
              {messages.length === 1 && (
                <div className="pt-2">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Suggested prompts
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {SUGGESTIONS.map((s) => (
                      <button
                        key={s}
                        onClick={() => send(s)}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-medium text-[hsl(222,55%,32%)] shadow-2xs transition hover:border-amber-500 hover:bg-amber-50/50 hover:text-amber-700"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Stop Generation Button when streaming */}
            {loading && (
              <div className="flex justify-center bg-slate-50/90 py-1 border-t border-slate-100">
                <button
                  onClick={stopGeneration}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1 text-[11px] font-medium text-slate-600 shadow-xs hover:bg-slate-100 transition"
                >
                  <Square size={10} className="fill-slate-600" />
                  Stop generating
                </button>
              </div>
            )}

            {/* Form Input Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(input);
              }}
              className="flex items-end gap-2 border-t border-slate-200/80 bg-white p-3"
            >
              <textarea
                ref={inputRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send(input);
                  }
                }}
                placeholder="Ask LifeCare AI about LIC plans, SIP calculators…"
                className="max-h-28 flex-1 resize-none rounded-xl border border-slate-200 px-3.5 py-2.5 text-[13px] text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Send"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-md transition disabled:opacity-40 hover:scale-105 active:scale-95"
                style={{ background: "linear-gradient(135deg, hsl(222,68%,17%), hsl(38,71%,47%))" }}
              >
                {loading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}