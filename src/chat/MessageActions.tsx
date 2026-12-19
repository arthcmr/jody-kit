import { useEffect, useRef, useState, type HTMLAttributes } from 'react';
import { Check, Copy, RotateCcw } from 'lucide-react';
import { cx } from '../internal/cx';
import { JodyIcon } from '../icons';
import { ChatIconButton } from './ChatIconButton';
import { mergeLabels, type ChatLabels } from './labels';

export interface MessageActionsProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onCopy'> {
  /** Text copied by the copy button. */
  text: string;
  /** Called with the text when copy is pressed. The host writes to the clipboard. */
  onCopy?: (text: string) => void;
  /** Called when retry is pressed. Hides the button when missing. */
  onRetry?: () => void;
  /** How long the copy button shows its check mark, in ms. Defaults to 1400. */
  copiedMs?: number;
  /** URL of the Jody app icon; a drawn mark is used without it. */
  iconSrc?: string;
  /** Text overrides. */
  labels?: Partial<ChatLabels>;
}

/** Row under a Jody message: the Jody mark, copy and retry. Dimmed until the message is hovered or focused. */
export function MessageActions({
  text,
  onCopy,
  onRetry,
  copiedMs = 1400,
  iconSrc,
  labels,
  className,
  ...rest
}: MessageActionsProps) {
  const L = mergeLabels(labels);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const doCopy = () => {
    onCopy?.(text);
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), copiedMs);
  };
  return (
    <div
      role="group"
      aria-label={L.messageActions}
      data-jk="message-actions"
      className={cx('jk-msg-actions mt-1.5 flex items-center gap-0.5', className)}
      {...rest}
    >
      <span aria-hidden="true" className="inline-flex">
        <JodyIcon size={16} src={iconSrc} />
      </span>
      <span className="mr-1" />
      {onCopy && (
        <ChatIconButton label={copied ? L.copied : L.copy} onClick={doCopy}>
          {copied ? <Check size={14} /> : <Copy size={14} />}
        </ChatIconButton>
      )}
      {onRetry && (
        <ChatIconButton label={L.retry} onClick={onRetry}>
          <RotateCcw size={14} />
        </ChatIconButton>
      )}
      <span role="status" aria-live="polite" className="sr-only">
        {copied ? L.copied : ''}
      </span>
    </div>
  );
}
