import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Link, useLocation } from "react-router-dom";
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
import { usePetition } from "../state/store";
import { Button } from "./ui/button";

// Phones, and short landscape screens, get a full-screen sheet instead of a floating box.
const SHEET_QUERY =
  "(max-width: 639px), (max-height: 500px) and (max-width: 1100px)";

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
            // replace, not push: Back after Quick exit must not reopen the page the person was on
            <Link className="font-semibold text-pine underline" to={link.url} replace>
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
      <li className="chat-bubble ml-8 self-end border border-pine bg-pine px-3 py-2 text-sm text-white">
        <span className="sr-only">You: </span>
        {entry.content}
      </li>
    );
  }
  const reply = entry.reply;
  return (
    <li
      className={cn(
        "chat-bubble mr-6 border bg-white px-3 py-2 text-sm leading-relaxed",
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
  const { pathname } = useLocation();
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
  const launchRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const { quickExit } = usePetition();

  const [isSheet, setIsSheet] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia(SHEET_QUERY).matches : false,
  );

  useEffect(() => {
    const mql = window.matchMedia(SHEET_QUERY);
    const sync = () => setIsSheet(mql.matches);
    sync();
    mql.addEventListener("change", sync);
    return () => mql.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [entries, busy, open]);

  // A route change dismisses the sheet so its modal state cannot carry onto the next page.
  useEffect(() => setOpen(false), [pathname]);

  // Do not pop the phone keyboard open on its own. It would hide the starter questions.
  // On a touch screen, focus the sheet itself so a screen reader starts inside it.
  useEffect(() => {
    if (!open) return;
    if (window.matchMedia("(pointer: coarse)").matches || isSheet) panelRef.current?.focus();
    else inputRef.current?.focus();
  }, [open, isSheet]);

  // When the full-screen sheet is open on a phone, make the page behind it inert and aria-hidden,
  // preventing screen reader swipe or keyboard focus from escaping into the background.
  // Restores all background roots when the sheet closes.
  useEffect(() => {
    if (!open || !isSheet) return;
    const launch = launchRef.current;
    const parent = launch?.parentElement;
    if (!parent) return;

    const siblings = Array.from(parent.children).filter(
      (el) => el !== launch && el instanceof HTMLElement,
    ) as HTMLElement[];

    const saved = siblings.map((el) => ({
      el,
      inert: el.hasAttribute("inert"),
      ariaHidden: el.getAttribute("aria-hidden"),
    }));

    for (const el of siblings) {
      el.setAttribute("inert", "");
      el.inert = true;
      el.setAttribute("aria-hidden", "true");
    }

    return () => {
      for (const { el, inert, ariaHidden } of saved) {
        if (inert) {
          el.setAttribute("inert", "");
          el.inert = true;
        } else {
          el.removeAttribute("inert");
          el.inert = false;
        }
        if (ariaHidden !== null) {
          el.setAttribute("aria-hidden", ariaHidden);
        } else {
          el.removeAttribute("aria-hidden");
        }
      }
    };
  }, [open, isSheet]);

  // On a phone: lock the page behind the sheet, and keep the sheet inside the visible area
  // when the on-screen keyboard is up.
  useEffect(() => {
    if (!open) return;
    const sheet = window.matchMedia(SHEET_QUERY);
    const root = document.documentElement;
    const vv = window.visualViewport;
    const panel = panelRef.current;
    function sync() {
      if (!panel) return;
      if (sheet.matches) {
        root.style.overflow = "hidden";
        if (vv) {
          panel.style.setProperty("--chat-top", `${Math.round(vv.offsetTop)}px`);
          panel.style.setProperty("--chat-height", `${Math.round(vv.height)}px`);
        }
      } else {
        root.style.overflow = "";
        panel.style.removeProperty("--chat-top");
        panel.style.removeProperty("--chat-height");
      }
    }
    sync();
    vv?.addEventListener("resize", sync);
    vv?.addEventListener("scroll", sync);
    sheet.addEventListener("change", sync);
    return () => {
      vv?.removeEventListener("resize", sync);
      vv?.removeEventListener("scroll", sync);
      sheet.removeEventListener("change", sync);
      root.style.overflow = "";
    };
  }, [open]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const tooPersonal = looksLikePersonalDetails(input);
  const canSend = !busy && input.trim().length > 0 && !tooPersonal;

  function close() {
    setOpen(false);
    window.setTimeout(() => toggleRef.current?.focus(), 0);
  }

  // Escape closes the sheet wherever focus is. Focus can fall to the page body (a starter question
  // or Clear chat removes the button that had it), and Quick exit on Escape stands down while a
  // dialog is open, so a panel-only handler would leave Escape doing nothing.
  useEffect(() => {
    if (!open || !isSheet) return;
    function onKey(event: globalThis.KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setOpen(false);
      window.setTimeout(() => toggleRef.current?.focus(), 0);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, isSheet]);

  function keepFocusInSheet() {
    if (isSheet) window.setTimeout(() => panelRef.current?.focus(), 0);
  }

  async function send(text: string, focusInput = true) {
    const question = text.trim().slice(0, CHAT_MAX_MESSAGE_CHARS);
    if (!question || busy || looksLikePersonalDetails(question)) return;
    const user: Entry = { id: nextId.current++, role: "user", content: question };
    const history: ChatTurn[] = [...entries, user].map((e) => ({ role: e.role, content: e.content }));
    setEntries((prev) => [...prev, user]);
    setInput("");
    setBusy(true);
    if (!focusInput) keepFocusInSheet();
    const controller = new AbortController();
    abortRef.current = controller;
    const reply = await askAssistant(history, { signal: controller.signal });
    if (controller.signal.aborted) return;
    setEntries((prev) => [
      ...prev,
      { id: nextId.current++, role: "assistant", content: reply.answer, reply },
    ]);
    setBusy(false);
    if (focusInput || !isSheet) inputRef.current?.focus();
    else keepFocusInSheet();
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
    keepFocusInSheet();
  }

  return (
    <div
      ref={launchRef}
      data-open={open}
      className={cn(
        "chat-launch no-print fixed bottom-3 right-3 z-40 sm:bottom-4 sm:right-4 flex max-w-[calc(100vw-1.5rem)] flex-col items-end gap-2",
        pathname === "/map" && "map-chat-launch",
        // Below 1168px there is no page margin wide enough to hold the button. Closed, it sits in
        // flow under the footer so it never covers content. Open, it floats as before.
        !open &&
          pathname !== "/map" &&
          "max-[1167px]:static max-[1167px]:z-auto max-[1167px]:mx-auto max-[1167px]:w-full max-[1167px]:max-w-5xl max-[1167px]:px-4 max-[1167px]:pb-4 max-[1167px]:pt-3",
      )}
    >
      {open ? (
        <section
          id={panelId}
          ref={panelRef}
          role={isSheet ? "dialog" : undefined}
          aria-modal={isSheet ? "true" : undefined}
          aria-label="Virtual assistant"
          tabIndex={-1}
          className="chat-sheet outline-none flex h-[min(34rem,calc(100vh-6rem))] w-[min(24rem,calc(100vw-2rem))] flex-col border-2 border-navy bg-paper shadow-lg"
        >
          <header className="flex items-center justify-between gap-2 bg-navy px-3 py-2 text-white">
            <div className="min-w-0">
              <h2 className="text-base font-semibold">Ask a question</h2>
              <p className="text-xs">
                Danger now? Call{" "}
                <a className="font-semibold underline max-sm:-my-3.5 max-sm:inline-block max-sm:px-1 max-sm:py-3.5" href="tel:911">
                  911
                </a>
                .
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {entries.length > 0 ? (
                <button
                  type="button"
                  onClick={reset}
                  className="hidden min-h-9 border border-white px-2 text-xs font-semibold hover:bg-white hover:text-navy sm:block"
                >
                  Clear chat
                </button>
              ) : null}
              <Button
                type="button"
                variant="exit"
                onClick={quickExit}
                className="chat-sheet-exit min-h-11 px-3 text-sm"
              >
                Quick exit
              </Button>
              <button
                type="button"
                onClick={close}
                className="min-h-11 border border-white px-3 text-sm font-semibold hover:bg-white hover:text-navy sm:min-h-9 sm:px-2 sm:text-xs"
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
                      onClick={() => void send(q, false)}
                      className="min-h-11 border border-pine bg-white px-3 py-1 text-left text-sm font-semibold text-pine hover:bg-sand disabled:opacity-50 sm:min-h-0 sm:px-2 sm:text-xs"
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
              className="w-full resize-none border border-ink/40 p-2 text-base sm:text-sm"
            />
            <p
              id={hintId}
              aria-live="polite"
              className={cn("mt-1 text-xs", tooPersonal ? "font-semibold text-clay" : "text-[#3d4551]")}
            >
              {tooPersonal
                ? "That looks like a name, address, phone number, or case number. Please remove it before you send."
                : "Please do not type your name, address, phone number, or case number."}
            </p>
            <div className="mt-1 flex items-center justify-between">
              <span className="text-xs text-[#3d4551]">
                {input.length}/{CHAT_MAX_MESSAGE_CHARS}
              </span>
              <div className="flex items-center gap-2">
                {entries.length > 0 ? (
                  <button
                    type="button"
                    onClick={reset}
                    className="min-h-11 border border-navy px-3 text-sm font-semibold text-navy hover:bg-sand sm:hidden"
                  >
                    Clear chat
                  </button>
                ) : null}
                <button
                  type="submit"
                  disabled={!canSend}
                  className="min-h-11 bg-pine px-5 text-sm font-semibold text-white hover:bg-navy disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-10 sm:px-4"
                >
                  Send
                </button>
              </div>
            </div>
          </form>
        </section>
      ) : null}
      <button
        ref={toggleRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={open ? "Hide assistant" : "Ask a question"}
        className="chat-toggle inline-flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-[1.5rem] border-2 border-navy bg-pine px-3 text-base font-semibold text-white shadow-lg hover:bg-navy min-[1500px]:px-4"
      >
        {open ? (
          <span aria-hidden="true">Hide assistant</span>
        ) : (
          <>
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false" className="size-6">
              <path
                d="M4 5.5h16v10H9l-4 3.5v-3.5H4z"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </svg>
            {/* The button is a small round icon until the page margin is wide enough to hold the label. */}
            <span aria-hidden="true" className="hidden min-[1500px]:inline">
              Ask a question
            </span>
          </>
        )}
      </button>
    </div>
  );
}
