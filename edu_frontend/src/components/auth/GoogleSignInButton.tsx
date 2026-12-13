import { useEffect, useRef, useState } from 'react';
import { apiService } from '../../services/api';

interface GoogleAccounts {
  initialize(options: { client_id: string; nonce: string; callback: (result: { credential: string }) => void }): void;
  renderButton(parent: HTMLElement, options: { type: 'standard'; size: 'large'; text: 'signin_with' | 'signup_with' | 'continue_with'; locale: string; width: number }): void;
}

const googleAccounts = () => (window as Window & { google?: { accounts: { id: GoogleAccounts } } }).google?.accounts.id;
let pendingScript: Promise<GoogleAccounts> | undefined;

function loadGoogle(): Promise<GoogleAccounts> {
  const loaded = googleAccounts();
  if (loaded) return Promise.resolve(loaded);
  pendingScript ??= new Promise<GoogleAccounts>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    const fail = () => {
      script.remove();
      pendingScript = undefined;
      reject(new Error('Không tải được đăng nhập Google. Hãy thử lại.'));
    };
    script.onerror = fail;
    script.onload = () => {
      const accounts = googleAccounts();
      if (accounts) resolve(accounts);
      else fail();
    };
    document.head.appendChild(script);
  });
  return pendingScript;
}

export default function GoogleSignInButton({ clientId, mode, onCredential }: {
  clientId: string;
  mode: 'login' | 'register' | 'link';
  onCredential: (credential: string) => Promise<void>;
}) {
  const container = useRef<HTMLDivElement>(null);
  const complete = useRef(onCredential);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { complete.current = onCredential; }, [onCredential]);

  useEffect(() => {
    const target = container.current;
    let active = true;
    let submitted = false;
    Promise.all([loadGoogle(), apiService.getGoogleChallenge(mode === 'link')]).then(([google, nonce]) => {
      if (!active || !target) return;
      google.initialize({
        client_id: clientId,
        nonce,
        callback: async ({ credential }) => {
          if (!active || submitted) return;
          submitted = true;
          setBusy(true);
          try {
            await complete.current(credential);
          } catch (err) {
            if (active) setError(err instanceof Error ? err.message : 'Không xác thực được tài khoản Google.');
          } finally {
            if (active) setBusy(false);
          }
        },
      });
      google.renderButton(target, { type: 'standard', size: 'large', locale: 'vi',
        text: mode === 'register' ? 'signup_with' : mode === 'link' ? 'continue_with' : 'signin_with',
        width: Math.min(target.clientWidth || 320, 320) });
    }).catch((err: unknown) => {
      if (active) setError(err instanceof Error ? err.message : 'Không cài đặt được đăng nhập Google.');
    });
    return () => { active = false; target?.replaceChildren(); };
  }, [clientId, mode, attempt]);

  return <div className="space-y-2">
    <div ref={container} hidden={Boolean(error) || busy} className="w-full min-w-0" />
    {busy && <p role="status" className="text-sm">Đang xác thực với Google…</p>}
    {error && <>
      <p role="alert" className="text-sm text-error">{error}</p>
      <button className="text-sm text-primary underline" onClick={() => { setError(''); setAttempt(attempt + 1); }} type="button">Thử lại với Google</button>
    </>}
  </div>;
}
