// Chat: the chat panel with seeded history, a conversation, and a fake streaming reply to whatever is sent. On a phone
// (below 640 px) the conversation fills the screen and the history is a drawer.
import { useEffect, useRef, useState } from 'react';
import { ChatPanel, type ChatMessage, type ChatThread } from 'jody-kit/chat';
import { chatMessages, chatThreads, FIXED_NOW, MINUTE } from 'jody-kit/fixtures';

const REPLY = 'Sure. Here is a **short** answer:\n\n- First point\n- Second point\n\nTell me if you want more detail.';

function seedThreads(): ChatThread[] {
  const msgs = chatMessages(6).map((m, i): ChatMessage => ({
    id: m.id,
    role: m.role === 'user' ? 'you' : 'jody',
    text: m.text,
    at: FIXED_NOW - (60 - i * 8) * MINUTE,
  }));
  return chatThreads(6).map((t, i) => ({
    id: t.id,
    title: t.title,
    created: t.updated,
    updated: t.updated,
    msgs: i === 0 ? msgs : [],
  }));
}

export function ChatPage() {
  const [threads, setThreads] = useState<ChatThread[]>(seedThreads);
  const [currentId, setCurrentId] = useState<string | null>(() => seedThreads()[0]!.id);
  const [showHistory, setShowHistory] = useState(() => window.innerWidth >= 900);
  const [showChat, setShowChat] = useState(true);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const seq = useRef(0);
  useEffect(() => () => clearInterval(timer.current), []);
  const patch = (id: string, fn: (t: ChatThread) => ChatThread) =>
    setThreads((ts) => ts.map((t) => (t.id === id ? fn(t) : t)));

  const send = (text: string) => {
    // a fixed clock: the n-th message is n minutes after the fixed time
    const now = FIXED_NOW + ++seq.current * MINUTE;
    let id = currentId;
    if (!id) {
      id = `new-${seq.current}`;
      setThreads((ts) => [{ id: id!, title: text.slice(0, 40), created: now, updated: now, msgs: [] }, ...ts]);
      setCurrentId(id);
    }
    const tid = id;
    const reply: ChatMessage = { id: `r${seq.current}`, role: 'jody', text: '', at: now, streaming: true };
    patch(tid, (t) => ({
      ...t,
      updated: now,
      msgs: [...t.msgs, { id: `u${seq.current}`, role: 'you', text, at: now }, reply],
    }));
    let i = 0;
    clearInterval(timer.current);
    timer.current = setInterval(() => {
      i += 8;
      const done = i >= REPLY.length;
      patch(tid, (t) => ({
        ...t,
        msgs: t.msgs.map((m) => (m.id === reply.id ? { ...m, text: REPLY.slice(0, i), streaming: !done } : m)),
      }));
      if (done) clearInterval(timer.current);
    }, 40);
  };

  return (
    <main data-pg="chat" className="fixed inset-0 bg-paper-2 p-0 sm:p-3">
      <h1 className="sr-only">Chat</h1>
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
        onStop={() => {
          clearInterval(timer.current);
          if (currentId)
            patch(currentId, (t) => ({
              ...t,
              msgs: t.msgs.map((m) => (m.streaming ? { ...m, streaming: false } : m)),
            }));
        }}
        onCopy={() => {}}
        onRetry={() => {}}
        account={{ name: 'Maya Example' }}
        history={{ now: FIXED_NOW, groupOptions: { startOfToday: FIXED_NOW - 9 * 60 * MINUTE } }}
      />
    </main>
  );
}
