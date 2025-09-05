"use client";

import React, { createContext, useContext, useState, useEffect } from 'react';

type UserRole = 'admin' | 'user' | null;

interface AuthContextType {
  userRole: UserRole;
  isAuthenticated: boolean;
  login: (password?: string) => Promise<boolean>;
  logout: () => void;
  isAdmin: () => boolean;
  canEdit: () => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [userRole, setUserRole] = useState<UserRole>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    // Check if user is already logged in (localStorage)
    const savedRole = localStorage.getItem('hairpin_user_role');
    const savedAuth = localStorage.getItem('hairpin_authenticated');
    
    if (savedAuth === 'true' && (savedRole === 'admin' || savedRole === 'user')) {
      setUserRole(savedRole as UserRole);
      setIsAuthenticated(true);
    }
  }, []);

  const login = async (password?: string): Promise<boolean> => {
    if (password === 'hairpininchident') {
      // Admin login
      setUserRole('admin');
      setIsAuthenticated(true);
      localStorage.setItem('hairpin_user_role', 'admin');
      localStorage.setItem('hairpin_authenticated', 'true');
      return true;
    } else if (!password) {
      // User login (no password required)
      setUserRole('user');
      setIsAuthenticated(true);
      localStorage.setItem('hairpin_user_role', 'user');
      localStorage.setItem('hairpin_authenticated', 'true');
      return true;
    }
    
    return false; // Invalid password
  };

  const logout = () => {
    setUserRole(null);
    setIsAuthenticated(false);
    localStorage.removeItem('hairpin_user_role');
    localStorage.removeItem('hairpin_authenticated');
  };

  const isAdmin = () => userRole === 'admin';
  const canEdit = () => userRole === 'admin';

  return (
    <AuthContext.Provider value={{
      userRole,
      isAuthenticated,
      login,
      logout,
      isAdmin,
      canEdit
    }}>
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
