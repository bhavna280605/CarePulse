'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { Calendar, User, Stethoscope, ShieldCheck, Cpu, Mail, Clock, CheckCircle2, ArrowRight } from 'lucide-react';

export default function Home() {
  const { users, setCurrentUser } = useAuth();

  const patients = users.filter((u) => u.role === 'PATIENT');
  const doctors = users.filter((u) => u.role === 'DOCTOR');
  const admin = users.find((u) => u.role === 'ADMIN');

  return (
    <div className="space-y-8">
      {/* Hero Welcome Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-cyan-950 to-slate-900 text-white rounded-xl p-8 shadow-lg border border-slate-800">
        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-900/60 border border-cyan-700 text-cyan-300 text-xs font-semibold">
            <Cpu className="w-3.5 h-3.5" /> LLM-Powered Clinical System
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl text-white">
            Healthcare Appointment & Follow-up Manager
          </h1>
          <p className="text-slate-300 text-base leading-relaxed">
            Enterprise clinical platform delivering role-based portals, atomic double-booking prevention, automated doctor leave conflict resolution, pre-visit & post-visit LLM symptom summaries, and Google Calendar integration.
          </p>

          <div className="pt-2 flex flex-wrap gap-4">
            <Link
              href="/portal/patient"
              className="inline-flex items-center gap-2 bg-cyan-600 hover:bg-cyan-500 text-white px-5 py-2.5 rounded-lg font-semibold text-sm shadow transition-all"
            >
              Patient Portal <ArrowRight className="w-4 h-4" />
            </Link>

            <Link
              href="/portal/doctor"
              className="inline-flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 px-5 py-2.5 rounded-lg font-semibold text-sm shadow transition-all"
            >
              Doctor Portal <Stethoscope className="w-4 h-4 text-cyan-400" />
            </Link>

            <Link
              href="/system-design"
              className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 px-5 py-2.5 rounded-lg font-semibold text-sm transition-all"
            >
              System Design Writeup
            </Link>
          </div>
        </div>
      </div>

      {/* Role Access Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Patient Portal Card */}
        <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
          <div className="space-y-3">
            <div className="w-10 h-10 rounded-lg bg-cyan-100 text-cyan-700 flex items-center justify-center font-bold">
              <User className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">Patient Portal</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Register, search doctors by specialization, select available slots, fill pre-visit symptom forms, view AI clinical summaries, and receive medication reminders.
            </p>

            <div className="pt-2 border-t border-slate-100">
              <span className="text-xs text-slate-500 font-medium block mb-1">Quick Switch Patient:</span>
              <div className="flex flex-wrap gap-1">
                {patients.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setCurrentUser(p)}
                    className="text-xs bg-slate-100 hover:bg-cyan-100 hover:text-cyan-800 text-slate-700 px-2.5 py-1 rounded border border-slate-200 font-medium transition"
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-4">
            <Link
              href="/portal/patient"
              className="w-full inline-flex justify-center items-center gap-1.5 text-xs font-semibold text-cyan-700 bg-cyan-50 hover:bg-cyan-100 py-2 rounded-md border border-cyan-200 transition"
            >
              Enter Patient Portal &rarr;
            </Link>
          </div>
        </div>

        {/* Doctor Portal Card */}
        <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
          <div className="space-y-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
              <Stethoscope className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">Doctor Portal</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              View daily appointment schedule, review AI pre-visit symptom summaries with urgency scores (Low/Med/High), conduct visits, and submit post-visit notes.
            </p>

            <div className="pt-2 border-t border-slate-100">
              <span className="text-xs text-slate-500 font-medium block mb-1">Quick Switch Doctor:</span>
              <div className="flex flex-wrap gap-1">
                {doctors.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => setCurrentUser(d)}
                    className="text-xs bg-slate-100 hover:bg-emerald-100 hover:text-emerald-800 text-slate-700 px-2.5 py-1 rounded border border-slate-200 font-medium transition"
                  >
                    {d.name.split(',')[0]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-4">
            <Link
              href="/portal/doctor"
              className="w-full inline-flex justify-center items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 py-2 rounded-md border border-emerald-200 transition"
            >
              Enter Doctor Portal &rarr;
            </Link>
          </div>
        </div>

        {/* Admin Portal Card */}
        <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
          <div className="space-y-3">
            <div className="w-10 h-10 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">Admin Portal</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Manage doctor profiles, specializations, working hours, and slot durations. Set doctor leave schedules and trigger automated patient conflict notifications.
            </p>

            <div className="pt-2 border-t border-slate-100">
              <span className="text-xs text-slate-500 font-medium block mb-1">Admin User:</span>
              {admin && (
                <button
                  onClick={() => setCurrentUser(admin)}
                  className="text-xs bg-indigo-50 hover:bg-indigo-100 text-indigo-800 px-2.5 py-1 rounded border border-indigo-200 font-medium transition"
                >
                  🛡️ {admin.name}
                </button>
              )}
            </div>
          </div>

          <div className="pt-4">
            <Link
              href="/portal/admin"
              className="w-full inline-flex justify-center items-center gap-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 py-2 rounded-md border border-indigo-200 transition"
            >
              Enter Admin Portal &rarr;
            </Link>
          </div>
        </div>
      </div>

      {/* Feature Architecture Matrix */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
        <h3 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-cyan-600" /> Core System Capabilities & Concurrency Protections
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1">
            <div className="font-semibold text-slate-900 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-cyan-600" /> Slot Hold Engine
            </div>
            <p className="text-slate-600">5-minute atomic lock prevents race conditions during slot checkout.</p>
          </div>

          <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1">
            <div className="font-semibold text-slate-900 flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-amber-600" /> Doctor Leave Conflicts
            </div>
            <p className="text-slate-600">Auto-detects booking collisions on leave dates and notifies patients.</p>
          </div>

          <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1">
            <div className="font-semibold text-slate-900 flex items-center gap-1.5">
              <Cpu className="w-4 h-4 text-emerald-600" /> Zero LLM Downtime
            </div>
            <p className="text-slate-600">Rule-based NLP fallback engine activates if LLM API is unavailable.</p>
          </div>

          <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1">
            <div className="font-semibold text-slate-900 flex items-center gap-1.5">
              <Mail className="w-4 h-4 text-indigo-600" /> Email & Google Calendar
            </div>
            <p className="text-slate-600">Nodemailer notifications + Google Calendar OAuth 2.0 sync.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
