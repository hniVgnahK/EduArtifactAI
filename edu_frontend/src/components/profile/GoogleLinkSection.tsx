import { useEffect, useState } from 'react';
import { apiService } from '../../services/api';
import { useSignupPolicy } from '../../hooks/useSignupPolicy';
import type { UserProfile } from '../../types';
import GoogleSignInButton from '../auth/GoogleSignInButton';

export default function GoogleLinkSection() {
  const { policy } = useSignupPolicy();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [password, setPassword] = useState('');
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    apiService.getUserProfile().then((response) => {
      if (active) setProfile(response.data);
    }).catch(() => {
      if (active) setError('Không tải được thông tin liên kết Google.');
    });
    return () => { active = false; };
  }, []);

  if (!policy?.googleClientId) return null;
  return <section className="mt-5 space-y-3 rounded-2xl bg-surface-container-lowest p-unit-xl shadow-md">
    <h2 className="font-rubik text-headline-sm">Liên kết tài khoản Google</h2>
    {error && <p role="alert" className="text-sm text-error">{error}</p>}
    {profile?.googleLinked ? <p role="status">Tài khoản Google đã được liên kết.</p>
      : profile && (!adding ? <button type="button" onClick={() => setAdding(true)}
          className="rounded-xl border border-outline-variant px-4 py-2">Liên kết Google</button>
        : <>
          <p className="text-sm text-on-surface-variant">Dùng mật khẩu EduArtifact và chọn tài khoản Google có cùng email.</p>
          <label className="block text-sm">Mật khẩu hiện tại
            <input type="password" autoComplete="current-password" value={password} maxLength={72}
              onChange={(event) => setPassword(event.target.value)} className="mt-1 block w-full max-w-xs rounded-xl border p-3" />
          </label>
          {password && <GoogleSignInButton clientId={policy.googleClientId} mode="link" onCredential={async (credential) => {
            await apiService.linkGoogle(credential, password);
            setPassword('');
            setAdding(false);
            setProfile({ ...profile, googleLinked: true });
          }} />}
          <button type="button" className="text-sm text-primary underline" onClick={() => { setAdding(false); setPassword(''); }}>Hủy</button>
        </>)}
  </section>;
}
