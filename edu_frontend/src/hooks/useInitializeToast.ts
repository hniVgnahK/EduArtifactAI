import { useEffect } from 'react';
import { useToast } from '../context/ToastContext';
import { setToastCallback } from '../services/api';

/**
 * Hook to initialize global toast callback for API service
 * Should be called once at app root level
 */
export function useInitializeToast() {
  const { showToast } = useToast();

  useEffect(() => {
    setToastCallback(showToast);
  }, [showToast]);
}
