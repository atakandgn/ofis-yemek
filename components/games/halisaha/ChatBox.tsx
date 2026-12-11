/**
 * Sohbet: lobide kalıcı panel, maçta Enter ile açılıp kapanan hafif katman.
 * Yazarken karakter hareket etmez (InputManager metin alanı odaktayken girdi üretmez).
 */
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import { LOBBY } from "../../../src/realtime/halisaha/config";
import type { ChatMessage } from "../../../src/realtime/halisaha/protocol";
import { getHaliSahaAudio } from "./audio/HaliSahaAudio";
import { TEAM_META } from "./ui";

function teamColor(message: ChatMessage): string {
  if (message.team === "red") return TEAM_META.red.color;
  if (message.team === "blue") return TEAM_META.blue.color;
  return "#cbd5e1";
}

/** Başkasından yeni mesaj gelince kısa bir "pop" sesi. */
function useChatPing(messages: ChatMessage[], selfId: number | null) {
  const lastId = useRef<number | null>(null);
  useEffect(() => {
    const newest = messages[messages.length - 1];
    if (!newest) return;
    if (lastId.current !== null && newest.id > lastId.current && newest.userId !== null && newest.userId !== selfId) {
      getHaliSahaAudio().play("chat", { throttleMs: 150 });
    }
    lastId.current = newest.id;
  }, [messages, selfId]);
}

const MessageLine: React.FC<{ message: ChatMessage }> = ({ message }) =>
  message.userId === null ? (
    <li className="text-[12px] font-semibold italic text-white/45">• {message.text}</li>
  ) : (
    <li className="break-words text-[13px] leading-snug text-white/90">
      <span className="font-black" style={{ color: teamColor(message) }}>{message.name}:</span> {message.text}
    </li>
  );

export const LobbyChat: React.FC<{
  messages: ChatMessage[];
  selfId: number | null;
  onSend: (text: string) => Promise<{ ok: boolean; error?: string }>;
}> = ({ messages, selfId, onSend }) => {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  useChatPing(messages, selfId);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const value = text.trim();
    if (!value) return;
    setText("");
    const result = await onSend(value);
    setError(result.ok ? null : result.error ?? null);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <ul ref={listRef} className="hs-scroll min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1" aria-live="polite" aria-label="Lobi sohbeti">
        {messages.map((message) => (
          <MessageLine key={message.id} message={message} />
        ))}
      </ul>
      {error && <p className="mt-1 text-[11px] font-bold text-amber-300">{error}</p>}
      <form onSubmit={submit} className="mt-2 flex gap-2">
        <input
          value={text}
          maxLength={LOBBY.chatMaxLength}
          onChange={(event) => setText(event.target.value)}
          placeholder="Mesaj yaz…"
          aria-label="Sohbet mesajı"
          className="h-10 min-w-0 flex-1 rounded-xl border border-white/10 bg-black/30 px-3 text-sm text-white outline-none placeholder:text-white/35 focus:border-[color:var(--hs-accent)]"
        />
        <button type="submit" aria-label="Gönder" className="hs-btn hs-btn-ghost h-10 w-10">
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
};

/** Maç içi sohbet: Enter ile aç, Enter ile gönder, Esc ile kapat. Mesajlar birkaç saniye görünür. */
export const MatchChat: React.FC<{
  messages: ChatMessage[];
  selfId: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSend: (text: string) => Promise<{ ok: boolean; error?: string }>;
}> = ({ messages, selfId, open, onOpenChange, onSend }) => {
  const [text, setText] = useState("");
  const [now, setNow] = useState(Date.now());
  const inputRef = useRef<HTMLInputElement>(null);
  useChatPing(messages, selfId);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const visible = (open ? messages.slice(-10) : messages.filter((message) => now - message.at < 8000).slice(-5));

  return (
    <div className="pointer-events-none absolute bottom-4 left-4 z-20 w-[min(420px,calc(100vw-2rem))]">
      <ul className="space-y-1">
        {visible.map((message) => (
          <li key={message.id} className="w-fit max-w-full rounded-lg bg-black/45 px-2.5 py-1 backdrop-blur-sm">
            <ul><MessageLine message={message} /></ul>
          </li>
        ))}
      </ul>
      {open ? (
        <form
          className="pointer-events-auto mt-2"
          onSubmit={async (event) => {
            event.preventDefault();
            const value = text.trim();
            setText("");
            onOpenChange(false);
            inputRef.current?.blur();
            if (value) await onSend(value);
          }}
        >
          <input
            ref={inputRef}
            value={text}
            maxLength={LOBBY.chatMaxLength}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                setText("");
                onOpenChange(false);
                inputRef.current?.blur();
              }
            }}
            onBlur={() => onOpenChange(false)}
            placeholder="Mesaj yaz, Enter ile gönder (Esc: vazgeç)"
            aria-label="Maç sohbeti"
            className="h-10 w-full rounded-xl border border-[color:var(--hs-accent)]/60 bg-black/70 px-3 text-sm text-white outline-none placeholder:text-white/40"
          />
        </form>
      ) : (
        <p className="mt-1.5 inline-block rounded-md bg-black/55 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white/55">Enter: sohbet</p>
      )}
    </div>
  );
};
