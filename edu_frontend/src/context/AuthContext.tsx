import { createContext, useContext, useState, useEffect, useRef, type ReactNode } from 'react';
import type { AuthResponse } from '../types';
import { apiService } from '../services/api';
import { isTokenExpired } from '../utils/tokenUtils';

interface AuthContextType {
  user: AuthResponse | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: (credential: string) => Promise<void>;
  register: (username: string, email: string, password: string, inviteCode?: string) => Promise<void>;
  logout: () => void;
  updateUserInfo: (username: string, email: string) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const TOKEN_KEY = 'eduartifact_token';
const USER_KEY = 'eduartifact_user';

// Global reference for logout callback used by API interceptor
let logoutCallback: (() => void) | null = null;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const logoutRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    // Check for existing token on mount
    const storedToken = localStorage.getItem(TOKEN_KEY);
    const storedUser = localStorage.getItem(USER_KEY);

    if (storedToken && storedUser) {
      // Validate token expiry before setting user
      if (isTokenExpired(storedToken)) {
        // Token has expired, clear storage
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
        apiService.setToken(null);
      } else {
        // Token is still valid
        apiService.setToken(storedToken);
        try {
          setUser(JSON.parse(storedUser));
        } catch {
          localStorage.removeItem(TOKEN_KEY);
          localStorage.removeItem(USER_KEY);
        }
      }
    }
    setIsLoading(false);
  }, []);

  const saveSession = (authData: AuthResponse) => {
    localStorage.setItem(TOKEN_KEY, authData.token);
    localStorage.setItem(USER_KEY, JSON.stringify(authData));
    apiService.setToken(authData.token);
    setUser(authData);
  };

  const login = async (email: string, password: string) => {
    saveSession((await apiService.login(email, password)).data);
  };

  const loginWithGoogle = async (credential: string) => {
    saveSession(await apiService.loginWithGoogle(credential));
  };

  const register = async (username: string, email: string, password: string, inviteCode?: string) => {
    const response = await apiService.register(username, email, password, inviteCode);
    saveSession(response.data);
  };

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    apiService.setToken(null);
    setUser(null);
  };

  // Set logout callback reference for API interceptor to use
  useEffect(() => {
    logoutRef.current = logout;
    logoutCallback = logout;
  }, []);

  const updateUserInfo = (username: string, email: string) => {
    if (user) {
      const updatedUser = { ...user, username, email };
      setUser(updatedUser);
      localStorage.setItem(USER_KEY, JSON.stringify(updatedUser));
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        loginWithGoogle,
        register,
        logout,
        updateUserInfo,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

/**
 * Get logout callback for use outside React components (e.g., API interceptor)
 * Used by apiService to trigger logout when 401 is received
 */
export function getLogoutCallback(): (() => void) | null {
  return logoutCallback;
}
