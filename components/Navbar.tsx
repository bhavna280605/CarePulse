'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { Stethoscope, User, ShieldCheck, Mail, FileText, Activity } from 'lucide-react';

export default function Navbar() {
  const pathname = usePathname();
  const { currentUser, users, setCurrentUser } = useAuth();

  return (
    <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-50 shadow-md">
      {/* Top Banner */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="bg-cyan-600 p-2 rounded-lg text-white">
            <Activity className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
              CarePulse <span className="text-xs font-normal bg-cyan-900/80 text-cyan-300 border border-cyan-700 px-2 py-0.5 rounded">Healthcare EHR</span>
            </h1>
            <p className="text-xs text-slate-400">Appointment & AI Follow-up Management System</p>
          </div>
        </div>

        {/* Demo Role Switcher */}
        <div className="flex items-center gap-2 bg-slate-800 p-1.5 rounded-lg border border-slate-700 text-xs">
          <span className="text-slate-400 font-medium px-2 flex items-center gap-1">
            <User className="w-3.5 h-3.5 text-cyan-400" /> Active Role:
          </span>
          <select
            className="bg-slate-900 text-white border border-slate-700 rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-cyan-500 font-medium"
            value={currentUser?.id || ''}
            onChange={(e) => {
              const selected = users.find((u) => u.id === e.target.value);
              if (selected) setCurrentUser(selected);
            }}
          >
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.role === 'ADMIN' ? '🛡️ Admin' : u.role === 'DOCTOR' ? '🩺 Doctor' : '👤 Patient'}: {u.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Primary Navigation Tabs */}
      <nav className="bg-slate-950 border-t border-slate-800 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex items-center gap-1 overflow-x-auto py-2 text-sm font-medium">
          <Link
            href="/portal/patient"
            className={`flex items-center gap-2 px-4 py-2 rounded-md transition-colors ${
              pathname.startsWith('/portal/patient')
                ? 'bg-cyan-600 text-white font-semibold'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <User className="w-4 h-4" /> Patient Portal
          </Link>

          <Link
            href="/portal/doctor"
            className={`flex items-center gap-2 px-4 py-2 rounded-md transition-colors ${
              pathname.startsWith('/portal/doctor')
                ? 'bg-cyan-600 text-white font-semibold'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <Stethoscope className="w-4 h-4" /> Doctor Portal
          </Link>

          <Link
            href="/portal/admin"
            className={`flex items-center gap-2 px-4 py-2 rounded-md transition-colors ${
              pathname.startsWith('/portal/admin')
                ? 'bg-cyan-600 text-white font-semibold'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <ShieldCheck className="w-4 h-4" /> Admin Portal
          </Link>

          <Link
            href="/portal/notifications"
            className={`flex items-center gap-2 px-4 py-2 rounded-md transition-colors ${
              pathname.startsWith('/portal/notifications')
                ? 'bg-cyan-600 text-white font-semibold'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <Mail className="w-4 h-4" /> System Email Inbox
          </Link>

          <Link
            href="/system-design"
            className={`flex items-center gap-2 px-4 py-2 rounded-md transition-colors ${
              pathname.startsWith('/system-design')
                ? 'bg-cyan-600 text-white font-semibold'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <FileText className="w-4 h-4" /> System Design Writeup
          </Link>
        </div>
      </nav>
    </header>
  );
}
