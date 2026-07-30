import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Bot, Send, X, Loader2, Sparkle } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type Msg = { role: "user" | "assistant"; content: string };

const SUGGESTIONS = [
  "What services do you offer?",
  "How do the calculators work?",
  "How can I submit a review?",
  "How do I contact the consultant?",
];

const ENDPOINT = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/help-bot`;

export default function HelpBot({ variant = "public" }: { variant?: "public" | "admin" }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: "assistant",
      content:
        "Hello! I'm **Help AI** for this portal.\n\nAsk me anything about the sections, calculators, services or the admin panel.",
    },
  ]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const atBottomRef = useRef(true);
  const targetRef = useRef("");
  const shownRef = useRef("");
  const rafRef = useRef<number | null>(null);
  const [streaming, setStreaming] = useState(false);

  useEffect(() => {
    if (!atBottomRef.current) return;
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); }, []);

  // Reveal buffered tokens a few characters per frame -> smooth ChatGPT-style typing.
  const startTypewriter = () => {
    if (rafRef.current) return;
    const tick = () => {
      const target = targetRef.current;
      const shown = shownRef.current;
      if (shown.length < target.length) {
        const remaining = target.length - shown.length;
        const step = Math.max(2, Math.ceil(remaining / 12));
        shownRef.current = target.slice(0, shown.length + step);
        setMessages((prev) => {
          const next = [...prev];
          next[next.length - 1] = { role: "assistant", content: shownRef.current };
          return next;
        });
        rafRef.current = requestAnimationFrame(tick);
        return;
      }
      rafRef.current = null;
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const send = async (text: string) => {
    const question = text.trim();
    if (!question || loading) return;
    setInput("");
    atBottomRef.current = true;
    targetRef.current = "";
    shownRef.current = "";
    const history: Msg[] = [...messages, { role: "user", content: question }];
    setMessages([...history, { role: "assistant", content: "" }]);
    setLoading(true);
    setStreaming(false);

    try {
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({ messages: history }),
      });

      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? "The assistant is unavailable right now.");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        targetRef.current = acc;
        if (!streaming && acc.trim()) setStreaming(true);
        startTypewriter();
      }
      // flush any remaining buffered text
      targetRef.current = acc;
      shownRef.current = acc;
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (acc.trim()) {
        setMessages((prev) => {
          const next = [...prev];
          next[next.length - 1] = { role: "assistant", content: acc };
          return next;
        });
      }
      if (!acc.trim()) {
        setMessages((prev) => {
          const next = [...prev];
          next[next.length - 1] = {
            role: "assistant",
            content: "I couldn't generate an answer. Please try rephrasing your question.",
          };
          return next;
        });
      }
    } catch (e) {
      setMessages((prev) => {
        const next = [...prev];
        next[next.length - 1] = {
          role: "assistant",
          content: `⚠️ ${e instanceof Error ? e.message : "Something went wrong."}`,
        };
        return next;
      });
    } finally {
      setLoading(false);
      setStreaming(false);
      inputRef.current?.focus();
    }
  };

  return (
    <>
      {/* Launcher */}
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label="Help AI"
        className={`fixed right-4 z-[60] flex items-center gap-2 rounded-full px-4 py-3 text-[13px] font-semibold text-white shadow-xl transition-transform hover:scale-105 ${
          variant === "admin" ? "bottom-5" : "bottom-20 md:bottom-6"
        }`}
        style={{ background: "linear-gradient(135deg, hsl(222,68%,17%), hsl(38,71%,47%))" }}
      >
        {open ? <X size={17} /> : <Bot size={17} />}
        <span className="hidden sm:inline">{open ? "Close" : "Help AI"}</span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.97 }}
            transition={{ duration: 0.2 }}
            className={`fixed right-3 z-[60] flex w-[calc(100vw-1.5rem)] max-w-[400px] flex-col overflow-hidden rounded-2xl border border-[#e8eaf0] bg-white shadow-2xl sm:right-4 ${
              variant === "admin" ? "bottom-20" : "bottom-36 md:bottom-20"
            }`}
            style={{ height: "min(560px, calc(100vh - 8rem))" }}
          >
            {/* Header */}
            <div
              className="flex items-center gap-3 px-4 py-3 text-white"
              style={{ background: "linear-gradient(135deg, hsl(222,68%,17%), hsl(222,58%,26%))" }}
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10">
                <Sparkle size={15} style={{ color: "hsl(38,80%,62%)" }} />
              </div>
              <div className="leading-tight">
                <p className="text-[13px] font-bold">Portal Help AI</p>
                <p className="text-[10px] text-white/60">Answers about this portal only</p>
              </div>
            </div>

            {/* Messages */}
            <div
              ref={scrollRef}
              onScroll={(e) => {
                const el = e.currentTarget;
                atBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
              }}
              className="flex-1 space-y-3 overflow-y-auto bg-[#fafbff] px-3 py-4"
            >
              {messages.map((m, i) => {
                const isLast = i === messages.length - 1;
                return (
                <motion.div
                  key={i}
                  initial={m.role === "user" ? { opacity: 0, y: 6 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.15 }}
                  className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  {m.role === "user" ? (
                    <div
                      className="max-w-[85%] rounded-2xl rounded-br-sm px-3.5 py-2 text-[13px] text-white shadow-sm"
                      style={{ background: "hsl(222,68%,17%)" }}
                    >
                      {m.content}
                    </div>
                  ) : (
                    <div className="max-w-[92%] text-[13px] leading-relaxed text-neutral-800">
                      {m.content ? (
                        <div className="prose prose-sm max-w-none prose-headings:font-semibold prose-headings:text-[hsl(222,68%,17%)] prose-p:my-1.5 prose-li:my-0.5 prose-strong:text-[hsl(222,68%,17%)] prose-a:text-[hsl(38,71%,40%)] prose-table:text-[12px]">
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
                          {isLast && loading && (
                            <span className="ml-0.5 inline-block h-[14px] w-[7px] translate-y-[2px] animate-pulse rounded-sm bg-[hsl(222,68%,17%)]" />
                          )}
                        </div>
                      ) : (
                        <span className="flex items-center gap-1.5 text-neutral-500">
                          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-neutral-400 [animation-delay:-0.2s]" />
                          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-neutral-400 [animation-delay:-0.1s]" />
                          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-neutral-400" />
                        </span>
                      )}
                    </div>
                  )}
                </motion.div>
                );
              })}

              {messages.length === 1 && (
                <div className="flex flex-wrap gap-2 pt-2">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      onClick={() => send(s)}
                      className="rounded-full border border-[#e2e6f2] bg-white px-3 py-1.5 text-[11px] font-medium text-[hsl(222,55%,32%)] transition hover:border-[hsl(38,71%,55%)] hover:text-[hsl(38,71%,40%)]"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(input);
              }}
              className="flex items-end gap-2 border-t border-[#eef0f6] bg-white p-2.5"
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
                placeholder="Ask about this portal…"
                className="max-h-24 flex-1 resize-none rounded-xl border border-[#e2e6f2] px-3 py-2 text-[13px] outline-none focus:border-[hsl(38,71%,55%)]"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Send"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white transition disabled:opacity-40"
                style={{ background: "linear-gradient(135deg, hsl(222,68%,17%), hsl(38,71%,47%))" }}
              >
                {loading ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}