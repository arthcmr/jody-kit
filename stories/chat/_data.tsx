import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createSeed, chatMessages, chatThreads, FIXED_NOW, MINUTE } from 'jody-kit/fixtures';
import { ChatPanel, type ChatMessage, type ChatPanelProps, type ChatThread } from 'jody-kit/chat';

/** Seeded threads from the shared fixtures, with the first one carrying a short conversation. */
export function makeThreads(msgCount = 4): ChatThread[] {
  const msgs = (n: number): ChatMessage[] =>
    chatMessages(n).map((m) => ({ id: m.id, role: m.role === 'user' ? 'you' : 'jody', text: m.text, at: m.at }));
  return chatThreads(6).map((t, i) => ({
    id: t.id,
    title: t.title,
    created: t.updated,
    updated: t.updated,
    msgs: i === 0 ? msgs(msgCount) : [],
  }));
}

export const shortThread = (): ChatThread => makeThreads(4)[0]!;
export const longThread = (): ChatThread => {
  const base = makeThreads(2)[0]!;
  const msgs: ChatMessage[] = [];
  for (let k = 0; k < 4; k++)
    createSeed(20 + k).chatMessages(6).forEach((m, i) =>
      msgs.push({ id: `l${k}-${i}`, role: m.role === 'user' ? 'you' : 'jody', text: m.text, at: FIXED_NOW - (24 - k * 6 - i) * MINUTE }),
    );
  return { ...base, msgs };
};
export const streamingThread = (): ChatThread => {
  const t = shortThread();
  const msgs = [
    ...t.msgs.slice(0, 2),
    { id: 'q', role: 'you' as const, text: 'Can you draft the launch announcement?', at: FIXED_NOW - MINUTE },
    { id: 'a', role: 'jody' as const, text: 'Here is a first pass. The **headline** leads with the benefit, then a short paragraph on', at: FIXED_NOW, streaming: true },
  ];
  return { ...t, msgs };
};
export const errorThread = (): ChatThread => {
  const t = shortThread();
  return {
    ...t,
    msgs: [
      ...t.msgs.slice(0, 2),
      { id: 'q', role: 'you', text: 'Can you draft the launch announcement?', at: FIXED_NOW - MINUTE },
      { id: 'e', role: 'jody', text: 'I could not reach the model. Check your connection and try again.', at: FIXED_NOW, error: true },
    ],
  };
};

/** The frame every panel story sits in: a fixed-height surface so the panel can fill it. */
export function Frame({ children, w = 760, h = 640 }: { children: ReactNode; w?: number | string; h?: number | string }) {
  return (
    <div style={{ width: w, height: h, maxWidth: '100%' }} className="relative bg-[color:var(--panel2)] p-3">
      {children}
    </div>
  );
}

const REPLY = 'Sure. Here is a **short** answer:\n\n- First point\n- Second point\n\nTell me if you want more detail.';

/** A stateful host with a fake streaming reply (about 0.4 s). */
export function ChatDemo(props: Partial<ChatPanelProps> & { initial?: ChatThread[]; startId?: string | null; replyMs?: number; historyOpen?: boolean }) {
  const { initial, startId = null, replyMs = 30, historyOpen, ...rest } = props;
  const [threads, setThreads] = useState<ChatThread[]>(() => initial ?? makeThreads());
  const [currentId, setCurrentId] = useState<string | null>(startId);
  const [showHistory, setShowHistory] = useState(historyOpen ?? !(typeof window !== 'undefined' && window.innerWidth < 640));
  const [showChat, setShowChat] = useState(true);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  useEffect(() => () => clearInterval(timer.current), []);
  const patch = (id: string, fn: (t: ChatThread) => ChatThread) => setThreads((ts) => ts.map((t) => (t.id === id ? fn(t) : t)));

  const send = (text: string) => {
    const now = Date.now();
    let id = currentId;
    if (!id) {
      id = `new-${now}`;
      setThreads((ts) => [{ id: id!, title: text.slice(0, 40), created: now, updated: now, msgs: [] }, ...ts]);
      setCurrentId(id);
    }
    const tid = id;
    const reply: ChatMessage = { id: `r${now}`, role: 'jody', text: '', at: now, streaming: true };
    patch(tid, (t) => ({ ...t, updated: now, msgs: [...t.msgs, { id: `u${now}`, role: 'you', text, at: now }, reply] }));
    let i = 0;
    clearInterval(timer.current);
    timer.current = setInterval(() => {
      i += 6;
      const done = i >= REPLY.length;
      patch(tid, (t) => ({
        ...t,
        msgs: t.msgs.map((m) => (m.id === reply.id ? { ...m, text: REPLY.slice(0, i), streaming: !done } : m)),
      }));
      if (done) clearInterval(timer.current);
    }, replyMs);
  };
  const stop = () => {
    clearInterval(timer.current);
    patch(currentId!, (t) => ({ ...t, msgs: t.msgs.map((m) => (m.streaming ? { ...m, streaming: false } : m)) }));
  };

  return (
    <ChatPanel
      floating={false}
      threads={threads}
      currentId={currentId}
      showHistory={showHistory}
      onShowHistoryChange={setShowHistory}
      showChat={showChat}
      onShowChatChange={setShowChat}
      onSelect={setCurrentId}
      onNewChat={() => setCurrentId(null)}
      onRename={(id, title) => patch(id, (t) => ({ ...t, title }))}
      onDelete={(id) => {
        setThreads((ts) => ts.filter((t) => t.id !== id));
        if (id === currentId) setCurrentId(null);
      }}
      onSend={send}
      onStop={stop}
      onCopy={() => {}}
      onRetry={(_, i) => {
        const t = threads.find((x) => x.id === currentId);
        const you = t && [...t.msgs.slice(0, i)].reverse().find((m) => m.role === 'you');
        if (you) send(you.text);
      }}
      account={{ name: 'Maya Example' }}
      history={{ now: FIXED_NOW, groupOptions: { startOfToday: FIXED_NOW - 9 * 60 * MINUTE } }}
      {...rest}
    />
  );
}
