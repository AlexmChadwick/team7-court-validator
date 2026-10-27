import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Link } from "react-router-dom";
import {
  askAssistant,
  CHAT_MAX_MESSAGE_CHARS,
  CHAT_NOTICE,
  looksLikePersonalDetails,
  type ChatReply,
  type ChatTurn,
} from "../chat/chat";
import type { ChatLink } from "../chat/faq";
import { STARTER_QUESTIONS } from "../chat/faq";
import { cn } from "../lib/cn";

interface Entry extends ChatTurn {
  id: number;
  reply?: ChatReply;
}

const GREETING =
  "Hi, I can answer general questions about Indiana protection orders, the PO-0100 steps, this checker, and where to find help. I cannot give legal advice.";

function LinkList({ links }: { links: ChatLink[] }) {
  if (links.length === 0) return null;
  return (
    <ul className="mt-2 grid gap-1 text-sm">
      {links.map((link) => (
        <li key={link.url}>
          {link.url.startsWith("/") ? (
            <Link className="font-semibold text-pine underline" to={link.url}>
              {link.title}
            </Link>
          ) : (
            <a
              className="font-semibold text-pine underline"
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {link.title}
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          )}
        </li>
      ))}
    </ul>
  );
}

function Bubble({ entry }: { entry: Entry }) {
  if (entry.role === "user") {
    return (
      <li className="ml-8 self-end border border-pine bg-pine px-3 py-2 text-sm text-white">
        <span className="sr-only">You: </span>
        {entry.content}
      </li>
    );
  }
  const reply = entry.reply;
  return (
    <li
      className={cn(
        "mr-6 border bg-white px-3 py-2 text-sm leading-relaxed",
        reply?.urgent ? "border-2 border-clay" : "border-ink/20",
      )}
    >
      <span className="sr-only">Assistant: </span>
      {reply?.urgent ? (
        <p className="mb-2 font-semibold text-clay">
          In danger right now? Call{" "}
          <a className="underline" href="tel:911">
            911
          </a>
          . National hotline:{" "}
          <a className="underline" href="tel:+18007997233">
            1-800-799-7233
          </a>
          .
        </p>
      ) : null}
      <p className="whitespace-pre-line">{entry.content}</p>
      {reply?.note ? <p className="mt-2 text-xs text-[#3d4551]">{reply.note}</p> : null}
      {reply ? <LinkList links={reply.links} /> : null}
    </li>
  );
}

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const nextId = useRef(1);
  const listRef = useRef<HTMLUListElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const panelId = useId();
  const hintId = useId();

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [entries, busy, open]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const tooPersonal = looksLikePersonalDetails(input);
  const canSend = !busy && input.trim().length > 0 && !tooPersonal;

  async function send(text: string) {
    const question = text.trim().slice(0, CHAT_MAX_MESSAGE_CHARS);
    if (!question || busy || looksLikePersonalDetails(question)) return;
    const user: Entry = { id: nextId.current++, role: "user", content: question };
    const history: ChatTurn[] = [...entries, user].map((e) => ({ role: e.role, content: e.content }));
    setEntries((prev) => [...prev, user]);
    setInput("");
    setBusy(true);
    const controller = new AbortController();
    abortRef.current = controller;
    const reply = await askAssistant(history, { signal: controller.signal });
    if (controller.signal.aborted) return;
    setEntries((prev) => [
      ...prev,
      { id: nextId.current++, role: "assistant", content: reply.answer, reply },
    ]);
    setBusy(false);
    inputRef.current?.focus();
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void send(input);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (canSend) void send(input);
    }
  }

  function reset() {
    abortRef.current?.abort();
    setEntries([]);
    setInput("");
    setBusy(false);
  }

  return (
    <div className="no-print fixed bottom-4 right-4 z-40 flex max-w-[calc(100vw-2rem)] flex-col items-end gap-2">
      {open ? (
        <section
          id={panelId}
          aria-label="Virtual assistant"
          className="flex h-[min(34rem,calc(100vh-6rem))] w-[min(24rem,calc(100vw-2rem))] flex-col border-2 border-navy bg-paper shadow-lg"
        >
          <header className="flex items-start justify-between gap-2 bg-navy px-3 py-2 text-white">
            <div>
              <h2 className="text-base font-semibold">Ask a question</h2>
              <p className="text-xs">
                Danger now? Call{" "}
                <a className="font-semibold underline" href="tel:911">
                  911
                </a>
                .
              </p>
            </div>
            <div className="flex gap-1">
              {entries.length > 0 ? (
                <button
                  type="button"
                  onClick={reset}
                  className="min-h-9 border border-white px-2 text-xs font-semibold hover:bg-white hover:text-navy"
                >
                  Clear chat
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="min-h-9 border border-white px-2 text-xs font-semibold hover:bg-white hover:text-navy"
              >
                Close
              </button>
            </div>
          </header>
          <ul
            ref={listRef}
            role="log"
            aria-live="polite"
            aria-label="Conversation"
            className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-3"
          >
            <li className="mr-6 border border-ink/20 bg-white px-3 py-2 text-sm leading-relaxed">
              <span className="sr-only">Assistant: </span>
              <p>{GREETING}</p>
              <p className="mt-2 text-xs text-[#3d4551]">{CHAT_NOTICE}</p>
            </li>
            {entries.length === 0 ? (
              <li>
                <p className="mb-1 text-xs font-semibold text-navy">Try one of these:</p>
                <div className="flex flex-wrap gap-1">
                  {STARTER_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      disabled={busy}
                      onClick={() => void send(q)}
                      className="border border-pine bg-white px-2 py-1 text-left text-xs font-semibold text-pine hover:bg-sand disabled:opacity-50"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </li>
            ) : null}
            {entries.map((e) => (
              <Bubble key={e.id} entry={e} />
            ))}
            {busy ? (
              <li className="mr-6 border border-ink/20 bg-white px-3 py-2 text-sm text-[#3d4551]" role="status">
                Thinking...
              </li>
            ) : null}
          </ul>
          <form onSubmit={onSubmit} className="border-t border-ink/20 bg-white p-2">
            <label htmlFor={`${panelId}-in`} className="sr-only">
              Your question
            </label>
            <textarea
              id={`${panelId}-in`}
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value.slice(0, CHAT_MAX_MESSAGE_CHARS))}
              onKeyDown={onKeyDown}
              rows={2}
              maxLength={CHAT_MAX_MESSAGE_CHARS}
              placeholder="Type a general question"
              aria-describedby={hintId}
              className="w-full resize-none border border-ink/40 p-2 text-sm"
            />
            <p id={hintId} className={cn("mt-1 text-xs", tooPersonal ? "font-semibold text-clay" : "text-[#3d4551]")}>
              {tooPersonal
                ? "That looks like a name, address, phone number, or case number. Please remove it before you send."
                : "Please do not type your name, address, phone number, or case number."}
            </p>
            <div className="mt-1 flex items-center justify-between">
              <span className="text-xs text-[#3d4551]">
                {input.length}/{CHAT_MAX_MESSAGE_CHARS}
              </span>
              <button
                type="submit"
                disabled={!canSend}
                className="min-h-10 bg-pine px-4 text-sm font-semibold text-white hover:bg-navy disabled:cursor-not-allowed disabled:opacity-50"
              >
                Send
              </button>
            </div>
          </form>
        </section>
      ) : null}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        className="min-h-12 border-2 border-navy bg-pine px-4 text-base font-semibold text-white shadow-lg hover:bg-navy"
      >
        {open ? "Hide assistant" : "Ask a question"}
      </button>
    </div>
  );
}
