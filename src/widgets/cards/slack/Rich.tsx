/** @mentions and links as Slack shows them: the link blue, the mention blue on a light wash. Plain text becomes spans, never HTML. */
export function Rich({ text }: { text?: string }) {
  const parts = String(text || '').split(/(@[\w.-]+|https?:\/\/\S+)/g);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 0 ? (
          part
        ) : (
          <span key={i} className={part.startsWith('@') ? 'jk-sk-at' : 'jk-sk-link'}>
            {part}
          </span>
        ),
      )}
    </>
  );
}
