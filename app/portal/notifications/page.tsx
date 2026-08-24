'use client';

import React, { useState, useEffect } from 'react';
import { Mail, CheckCircle2, AlertCircle, Calendar, Clock, RefreshCw, X } from 'lucide-react';
import { format } from 'date-fns';

export default function NotificationsPage() {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [previewLog, setPreviewLog] = useState<any>(null);

  const fetchLogs = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/notifications');
      const data = await res.json();
      if (data.logs) {
        setLogs(data.logs);
      }
    } catch (err) {
      console.error('Failed to load notifications log:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex justify-between items-center">
        <div>
          <div className="flex items-center gap-2">
            <Mail className="w-5 h-5 text-indigo-600" />
            <h2 className="text-xl font-bold text-slate-900">
              System Email & Notification Delivery Log
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Real-time delivery audit trail for booking confirmations, doctor leave alerts, medication reminders, and Google Calendar API sync events.
          </p>
        </div>

        <button
          onClick={fetchLogs}
          className="inline-flex items-center gap-1.5 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 px-3.5 py-2 rounded-lg font-semibold border border-slate-300 transition"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh Inbox Logs
        </button>
      </div>

      {/* Logs Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 bg-slate-50 border-b border-slate-200">
          <h3 className="text-sm font-bold text-slate-800">
            System Outgoing Email & Integration Log ({logs.length})
          </h3>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">Loading delivery logs...</div>
        ) : logs.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">No email or notification logs recorded yet.</div>
        ) : (
          <div className="divide-y divide-slate-200">
            {logs.map((log) => (
              <div key={log.id} className="p-4 hover:bg-slate-50 transition space-y-2">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-2">
                  <div className="flex items-center gap-3">
                    <span
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${
                        log.type === 'BOOKING_CONFIRMATION'
                          ? 'bg-cyan-50 text-cyan-800 border-cyan-300'
                          : log.type === 'DOCTOR_LEAVE_CANCEL'
                          ? 'bg-amber-50 text-amber-800 border-amber-300'
                          : log.type === 'REMINDER'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                          : 'bg-indigo-50 text-indigo-800 border-indigo-300'
                      }`}
                    >
                      {log.type}
                    </span>

                    <h4 className="text-xs font-bold text-slate-900">{log.subject}</h4>
                  </div>

                  <div className="flex items-center gap-3 text-xs">
                    <span className="text-slate-500 font-medium">To: {log.recipientEmail}</span>
                    <span
                      className={`font-semibold px-2 py-0.5 rounded text-[10px] ${
                        log.status === 'SENT' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {log.status}
                    </span>
                    <button
                      onClick={() => setPreviewLog(log)}
                      className="text-indigo-600 hover:underline font-semibold"
                    >
                      Preview HTML &rarr;
                    </button>
                  </div>
                </div>

                <div className="text-[11px] text-slate-500 flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5" /> Logged at: {format(new Date(log.createdAt), 'EEEE, MMMM d, yyyy @ h:mm:ss a')}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* HTML EMAIL PREVIEW MODAL */}
      {previewLog && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full border border-slate-200 overflow-hidden my-8 p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Email Preview: {previewLog.subject}
                </h3>
                <p className="text-xs text-slate-500">Recipient: {previewLog.recipientEmail}</p>
              </div>
              <button onClick={() => setPreviewLog(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div
              className="p-4 bg-slate-50 rounded-lg border border-slate-200 max-h-96 overflow-y-auto"
              dangerouslySetInnerHTML={{ __html: previewLog.content }}
            />

            <div className="text-right pt-2">
              <button
                onClick={() => setPreviewLog(null)}
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-800 rounded-lg"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
