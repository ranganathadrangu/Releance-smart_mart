import { useEffect, useRef, useState } from "react";
import { X, Send, Loader2, Sparkles, User } from "lucide-react";
import { api } from "../../api";

interface ChatBotProps {
  phoneNumber?: string;
}

interface ChatMessage {
  id: number;
  role: "user" | "bot";
  text: string;
}

const QUICK_REPLIES = [
  "How do I scan items?",
  "Show me offers",
  "Payment options",
  "Suggest items for me",
];

const GREETING =
  "Hey there! I'm SmartMart AI. Ask me about scanning products, offers, payments, your receipt, or items based on your last purchase.";

export function ChatBot({ phoneNumber }: ChatBotProps) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: 0, role: "bot", text: GREETING },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const idRef = useRef(1);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, sending]);

  const sendMessage = async (raw: string) => {
    const text = raw.trim();
    if (!text || sending) return;

    const userMessage: ChatMessage = { id: idRef.current++, role: "user", text };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setSending(true);

    try {
      const res = await api.chat(text, phoneNumber);
      setMessages((prev) => [
        ...prev,
        { id: idRef.current++, role: "bot", text: res.reply },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: idRef.current++,
          role: "bot",
          text:
            err instanceof Error
              ? err.message
              : "Sorry, I couldn't reach the assistant. Please try again.",
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {open && (
        <div className="chat-panel fixed bottom-24 right-4 z-50 flex h-[min(540px,72vh)] w-[min(390px,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl border border-white/10 shadow-2xl shadow-indigo-900/40 sm:right-6">
          {/* Header */}
          <div className="relative flex items-center justify-between overflow-hidden bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 px-4 py-3.5 text-white">
            <div className="pointer-events-none absolute -right-6 -top-8 h-24 w-24 rounded-full bg-white/20 blur-2xl" />
            <div className="relative flex items-center gap-3">
              <div className="relative flex h-10 w-10 items-center justify-center rounded-full p-[2px]">
                <div className="chat-avatar-orb absolute inset-0 rounded-full" />
                <div className="relative flex h-full w-full items-center justify-center rounded-full bg-slate-950/85">
                  <Sparkles className="h-5 w-5 text-fuchsia-300" />
                </div>
              </div>
              <div>
                <p className="text-sm font-semibold leading-tight tracking-tight">SmartMart AI</p>
                <p className="flex items-center gap-1.5 text-[11px] text-white/80">
                  <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300" />
                  Online · ask me anything
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="relative rounded-lg p-1.5 text-white/80 transition-colors hover:bg-white/15 hover:text-white"
              aria-label="Close chat"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="chat-shell chat-scroll flex-1 space-y-3 overflow-y-auto p-3.5">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex items-start gap-2 ${message.role === "user" ? "justify-end" : "justify-start"}`}
              >
                {message.role === "bot" && (
                  <div className="chat-bubble mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-fuchsia-500 text-white shadow-lg shadow-fuchsia-900/40">
                    <Sparkles className="h-4 w-4" />
                  </div>
                )}
                <div
                  className={`chat-bubble max-w-[78%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                    message.role === "user"
                      ? "rounded-br-md bg-gradient-to-br from-indigo-500 to-fuchsia-600 text-white shadow-lg shadow-indigo-900/30"
                      : "rounded-bl-md border border-white/10 bg-white/10 text-slate-100 backdrop-blur"
                  }`}
                >
                  {message.text}
                </div>
                {message.role === "user" && (
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/10 text-slate-200">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-fuchsia-500 text-white shadow-lg shadow-fuchsia-900/40">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div className="flex items-center gap-1 rounded-2xl rounded-bl-md border border-white/10 bg-white/10 px-3.5 py-3 backdrop-blur">
                  <span className="chat-dot h-1.5 w-1.5 rounded-full bg-fuchsia-300" />
                  <span className="chat-dot h-1.5 w-1.5 rounded-full bg-indigo-300" style={{ animationDelay: "0.15s" }} />
                  <span className="chat-dot h-1.5 w-1.5 rounded-full bg-fuchsia-300" style={{ animationDelay: "0.3s" }} />
                </div>
              </div>
            )}

            {messages.length <= 1 && !sending && (
              <div className="flex flex-wrap gap-2 pt-1">
                {QUICK_REPLIES.map((reply) => (
                  <button
                    key={reply}
                    type="button"
                    onClick={() => sendMessage(reply)}
                    className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-fuchsia-400/50 hover:bg-white/10 hover:text-white"
                  >
                    {reply}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex items-center gap-2 border-t border-white/10 bg-slate-950/60 p-3"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask SmartMart AI..."
              className="h-10 flex-1 rounded-xl border border-white/10 bg-white/5 px-3.5 text-sm text-slate-100 placeholder-slate-400 outline-none transition focus:border-fuchsia-400/60 focus:ring-2 focus:ring-fuchsia-500/30"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-fuchsia-600 text-white shadow-lg shadow-fuchsia-900/40 transition-transform hover:scale-105 disabled:opacity-40 disabled:hover:scale-100"
              aria-label="Send message"
            >
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="chat-launcher fixed bottom-6 right-4 z-50 flex h-14 w-14 items-center justify-center rounded-full text-white transition-transform hover:scale-105 sm:right-6"
        aria-label={open ? "Close SmartMart AI" : "Open SmartMart AI"}
      >
        {open ? <X className="h-6 w-6" /> : <Sparkles className="h-6 w-6" />}
      </button>
    </>
  );
}
