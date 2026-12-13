import { useEffect, useState } from 'react';
import { apiService } from '../services/api';

export function useSignupPolicy(enabled = true) {
  const [policy, setPolicy] = useState<Awaited<ReturnType<typeof apiService.getSignupPolicy>> | null>(null);
  const [policyLoadFailed, setPolicyLoadFailed] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    apiService.getSignupPolicy().then((result) => {
      if (active) setPolicy(result);
    }).catch(() => {
      if (active) setPolicyLoadFailed(true);
    });
    return () => { active = false; };
  }, [enabled]);

  return { policy, policyLoadFailed };
}
