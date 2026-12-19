import { useState } from 'react';
import { PassphraseField } from '../forms/PassphraseField';
import { scorePassphrase } from '../forms/passphrase';
import { ErrorLine } from '../feedback/ErrorLine';
import { Notice } from '../feedback/Notice';
import { Button } from '../primitives/Button';

export interface OrgPassphraseFormProps {
  /** `setup` asks for a new passphrase twice; `unlock` asks for the existing one. */
  mode?: 'setup' | 'unlock';
  /** Called with the passphrase. May return a promise; the button waits for it. A throw shows `errorText`. */
  onSubmit: (passphrase: string) => void | Promise<unknown>;
  /** Message shown when `onSubmit` throws. */
  errorText?: string;
  /** Visible strings. */
  labels?: {
    warning?: string;
    passphrase?: string;
    confirm?: string;
    save?: string;
    unlock?: string;
  };
}

/** Recovery passphrase form with a strength bar (jody-app `PassphraseForm`). The value never leaves this component except through `onSubmit`. */
export function OrgPassphraseForm({
  mode = 'setup',
  onSubmit,
  errorText = 'That did not work. Try again.',
  labels,
}: OrgPassphraseFormProps) {
  const [p, setP] = useState('');
  const [p2, setP2] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const s = scorePassphrase(p);
  const setup = mode === 'setup';
  const ok = setup ? s.ok && p === p2 : p.length > 0;
  const go = async () => {
    if (!ok || busy) return;
    setBusy(true);
    setErr('');
    try {
      await onSubmit(p);
    } catch {
      setErr(errorText);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div data-jk="org-passphrase-form" className="space-y-3">
      {setup ? (
        <Notice tone="warn">
          {labels?.warning ??
            "This passphrase protects your encryption keys. It can't be recovered, so keep it in a password manager."}
        </Notice>
      ) : null}
      <PassphraseField
        mode={setup ? 'new' : 'unlock'}
        label={labels?.passphrase ?? 'Recovery passphrase'}
        placeholder={labels?.passphrase ?? 'Recovery passphrase'}
        value={p}
        onChange={setP}
        onSubmit={setup ? undefined : go}
      />
      {setup ? (
        <PassphraseField
          mode="unlock"
          label={labels?.confirm ?? 'Confirm passphrase'}
          placeholder="Type it again"
          value={p2}
          onChange={setP2}
        />
      ) : null}
      <Button variant="primary" disabled={!ok || busy} onClick={go}>
        {setup ? (labels?.save ?? 'Save passphrase') : (labels?.unlock ?? 'Unlock')}
      </Button>
      <ErrorLine>{err}</ErrorLine>
    </div>
  );
}
