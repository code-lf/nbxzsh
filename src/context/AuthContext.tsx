import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import {
  getNiuCloudMemberInfo,
  getMyMembershipStatus,
  logoutMember,
  NiuCloudMemberInfo,
  MembershipApplicationStatus,
} from '../services/chamberApi';
import {
  setToken as setMemoryToken,
  clearToken as clearMemoryToken,
  getAppChannel,
  setAppChannel as setMemoryChannel,
  onUnauthorized,
} from '../services/request';

interface AuthContextValue {
  token: string;
  channel: string;
  isLoggedIn: boolean;
  isChamberMember: boolean;
  memberInfo: NiuCloudMemberInfo | null;
  membershipStatus: MembershipApplicationStatus | null;
  loadingAuth: boolean;
  applySessionToken: (newToken: string) => Promise<void>;
  refreshMemberContext: () => Promise<void>;
  logout: () => Promise<void>;
  updateChannel: (ch: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{
  children: React.ReactNode;
  onRequireLogin?: (reason?: string) => void;
}> = ({ children, onRequireLogin }) => {
  const [token, setTokenState] = useState<string>('');
  const [channel, setChannelState] = useState<string>(getAppChannel());
  const [memberInfo, setMemberInfo] = useState<NiuCloudMemberInfo | null>(null);
  const [membershipStatus, setMembershipStatus] = useState<MembershipApplicationStatus | null>(null);
  const [loadingAuth, setLoadingAuth] = useState<boolean>(false);

  const clearSessionState = useCallback(() => {
    clearMemoryToken();
    setTokenState('');
    setMemberInfo(null);
    setMembershipStatus(null);
  }, []);

  useEffect(() => {
    return onUnauthorized((msg) => {
      clearSessionState();
      if (onRequireLogin) {
        onRequireLogin(msg);
      }
    });
  }, [clearSessionState, onRequireLogin]);

  const refreshMemberContext = useCallback(async () => {
    if (!token) return;
    setLoadingAuth(true);
    try {
      const [memberRes, statusRes] = await Promise.allSettled([
        getNiuCloudMemberInfo(false),
        getMyMembershipStatus(true),
      ]);

      if (memberRes.status === 'fulfilled') {
        setMemberInfo(memberRes.value.data || null);
      }
      if (statusRes.status === 'fulfilled') {
        setMembershipStatus(statusRes.value.data || null);
      }
    } finally {
      setLoadingAuth(false);
    }
  }, [token]);

  const applySessionToken = useCallback(async (newToken: string) => {
    const trimmed = newToken.trim();
    if (!trimmed) return;
    setMemoryToken(trimmed);
    setTokenState(trimmed);
    setLoadingAuth(true);
    try {
      const [memberRes, statusRes] = await Promise.allSettled([
        getNiuCloudMemberInfo(true),
        getMyMembershipStatus(true),
      ]);

      if (memberRes.status === 'fulfilled') {
        setMemberInfo(memberRes.value.data || null);
      } else {
        setMemberInfo(null);
      }

      if (statusRes.status === 'fulfilled') {
        setMembershipStatus(statusRes.value.data || null);
      } else {
        setMembershipStatus(null);
      }

      // If both rejected with 401, clear invalid token
      if (
        memberRes.status === 'rejected' &&
        statusRes.status === 'rejected'
      ) {
        clearSessionState();
        throw memberRes.reason;
      }
    } finally {
      setLoadingAuth(false);
    }
  }, [clearSessionState]);

  const logout = useCallback(async () => {
    if (token) {
      try {
        await logoutMember();
      } catch {
        // Ignore server logout error; always clear local session
      }
    }
    clearSessionState();
  }, [token, clearSessionState]);

  const updateChannel = useCallback((ch: string) => {
    setMemoryChannel(ch);
    setChannelState(ch);
  }, []);

  const isLoggedIn = Boolean(token);
  const isChamberMember = Boolean(isLoggedIn && membershipStatus?.is_member === 1);

  return (
    <AuthContext.Provider
      value={{
        token,
        channel,
        isLoggedIn,
        isChamberMember,
        memberInfo,
        membershipStatus,
        loadingAuth,
        applySessionToken,
        refreshMemberContext,
        logout,
        updateChannel,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
