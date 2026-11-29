'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  UserProfileResponse,
  LoginRequest,
  RegisterRequest,
} from '@/types';
import { authService, userService } from '@/services';

interface AuthContextValue {
  user: UserProfileResponse | null;
  isAuthenticated: boolean;
  loading: boolean;
  login: (data: LoginRequest) => Promise<UserProfileResponse>;
  register: (data: RegisterRequest) => Promise<UserProfileResponse>;
  logout: () => void;
  refreshProfile: () => Promise<UserProfileResponse | null>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

async function fetchCombinedProfile(): Promise<UserProfileResponse> {
  const authUser = await authService.getMe();
  let courseMemberships: UserProfileResponse['course_memberships'] = [];
  let groupMemberships: UserProfileResponse['group_memberships'] = [];

  try {
    const beData = await userService.getMyMemberships();
    courseMemberships = beData.course_memberships ?? [];
    groupMemberships = beData.group_memberships ?? [];
  } catch {
    // Nếu BE tạm không truy cập được, vẫn giữ thông tin user xác thực từ Auth Service
  }

  const profile: UserProfileResponse = {
    ...authUser,
    course_memberships: courseMemberships,
    group_memberships: groupMemberships,
  };
  authService.persistProfile(profile);
  return profile;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfileResponse | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  const refreshProfile = useCallback(async (): Promise<UserProfileResponse | null> => {
    if (!authService.hasToken()) {
      setUser(null);
      setIsAuthenticated(false);
      setLoading(false);
      return null;
    }

    try {
      setLoading(true);
      const profile = await fetchCombinedProfile();
      setUser(profile);
      setIsAuthenticated(true);
      return profile;
    } catch {
      authService.logout();
      setUser(null);
      setIsAuthenticated(false);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const login = async (data: LoginRequest): Promise<UserProfileResponse> => {
    await authService.login(data);
    const profile = await fetchCombinedProfile();
    setUser(profile);
    setIsAuthenticated(true);
    return profile;
  };

  const register = async (data: RegisterRequest): Promise<UserProfileResponse> => {
    await authService.register(data);
    const profile = await fetchCombinedProfile();
    setUser(profile);
    setIsAuthenticated(true);
    return profile;
  };

  const logout = () => {
    authService.logout();
    setUser(null);
    setIsAuthenticated(false);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        loading,
        login,
        register,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
