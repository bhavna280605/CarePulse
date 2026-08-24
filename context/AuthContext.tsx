'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'PATIENT' | 'DOCTOR' | 'ADMIN';
  phone?: string;
  doctorProfile?: {
    id: string;
    specialisation: string;
    workingHoursStart: string;
    workingHoursEnd: string;
    slotDurationMins: number;
    roomNumber: string;
  };
}

interface AuthContextType {
  currentUser: User | null;
  users: User[];
  setCurrentUser: (user: User) => void;
  refreshUsers: () => Promise<void>;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [users, setUsers] = useState<User[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUsers = async () => {
    try {
      const res = await fetch('/api/auth');
      const data = await res.json();
      if (data.users && data.users.length > 0) {
        setUsers(data.users);
        // Default to first patient if not set
        if (!currentUser) {
          const defaultUser = data.users.find((u: User) => u.role === 'PATIENT') || data.users[0];
          setCurrentUser(defaultUser);
        }
      }
    } catch (err) {
      console.error('Failed to load users:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshUsers();
  }, []);

  return (
    <AuthContext.Provider value={{ currentUser, users, setCurrentUser, refreshUsers, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
