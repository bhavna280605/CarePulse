'use client';

import React, { useState, useEffect } from 'react';
import { ShieldCheck, Plus, Calendar, Clock, AlertTriangle, CheckCircle, Mail, Play, User, Stethoscope } from 'lucide-react';
import { format } from 'date-fns';

export default function AdminPortal() {
  const [doctors, setDoctors] = useState<any[]>([]);
  const [leaves, setLeaves] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // New Doctor Form State
  const [showAddDoctorModal, setShowAddDoctorModal] = useState(false);
  const [docName, setDocName] = useState('');
  const [docEmail, setDocEmail] = useState('');
  const [docPhone, setDocPhone] = useState('');
  const [specialisation, setSpecialisation] = useState('Cardiology');
  const [bio, setBio] = useState('');
  const [workingHoursStart, setWorkingHoursStart] = useState('09:00');
  const [workingHoursEnd, setWorkingHoursEnd] = useState('17:00');
  const [slotDurationMins, setSlotDurationMins] = useState('30');
  const [roomNumber, setRoomNumber] = useState('Suite 101');

  // Doctor Leave Form State
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [leaveDocProfileId, setLeaveDocProfileId] = useState('');
  const [startDateStr, setStartDateStr] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [endDateStr, setEndDateStr] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [reason, setReason] = useState('Annual Medical Conference');

  // Action status message
  const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Background Worker State
  const [workerRunning, setWorkerRunning] = useState(false);
  const [workerLog, setWorkerLog] = useState<string | null>(null);

  const fetchAdminData = async () => {
    try {
      setLoading(true);
      const [docRes, leaveRes] = await Promise.all([
        fetch('/api/doctors'),
        fetch('/api/leave'),
      ]);

      const docData = await docRes.json();
      const leaveData = await leaveRes.json();

      if (docData.doctors) setDoctors(docData.doctors);
      if (leaveData.leaves) setLeaves(leaveData.leaves);
    } catch (err) {
      console.error('Failed to load admin data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdminData();
  }, []);

  const handleCreateDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docName || !docEmail || !specialisation) return;

    try {
      setActionMessage(null);
      const res = await fetch('/api/doctors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: docName,
          email: docEmail,
          phone: docPhone,
          specialisation,
          bio,
          workingHoursStart,
          workingHoursEnd,
          slotDurationMins,
          roomNumber,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setActionMessage({ type: 'success', text: 'Doctor profile created successfully!' });
        setShowAddDoctorModal(false);
        setDocName('');
        setDocEmail('');
        fetchAdminData();
      } else {
        setActionMessage({ type: 'error', text: data.error || 'Failed to create doctor' });
      }
    } catch (err: any) {
      setActionMessage({ type: 'error', text: err.message });
    }
  };

  const handleCreateLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveDocProfileId || !startDateStr || !endDateStr || !reason) return;

    try {
      setActionMessage(null);
      const res = await fetch('/api/leave', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          doctorId: leaveDocProfileId,
          startDateStr,
          endDateStr,
          reason,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setActionMessage({
          type: 'success',
          text: `Doctor leave registered! ${data.affectedAppointmentsCount} conflicting appointment(s) cancelled and patients notified via email.`,
        });
        setShowLeaveModal(false);
        fetchAdminData();
      } else {
        setActionMessage({ type: 'error', text: data.error || 'Failed to set leave' });
      }
    } catch (err: any) {
      setActionMessage({ type: 'error', text: err.message });
    }
  };

  const handleRunRemindersWorker = async () => {
    try {
      setWorkerRunning(true);
      setWorkerLog(null);
      const res = await fetch('/api/reminders', { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        setWorkerLog(`Worker Completed: ${data.message}`);
      } else {
        setWorkerLog(`Worker Failed: ${data.error}`);
      }
    } catch (err: any) {
      setWorkerLog(`Worker Exception: ${err.message}`);
    } finally {
      setWorkerRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-indigo-100 text-indigo-800 flex items-center justify-center font-bold">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">Admin Control Center</h2>
            <p className="text-xs text-slate-500">
              Manage doctor schedules, working hours, leave conflicts, and trigger background medication reminders.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setShowAddDoctorModal(true)}
            className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2 rounded-lg text-xs font-semibold shadow transition"
          >
            <Plus className="w-4 h-4" /> Add Doctor Profile
          </button>

          <button
            onClick={() => setShowLeaveModal(true)}
            className="inline-flex items-center gap-1.5 bg-amber-600 hover:bg-amber-700 text-white px-3.5 py-2 rounded-lg text-xs font-semibold shadow transition"
          >
            <Calendar className="w-4 h-4" /> Schedule Doctor Leave
          </button>
        </div>
      </div>

      {actionMessage && (
        <div
          className={`p-4 rounded-xl text-xs font-semibold border ${
            actionMessage.type === 'success' ? 'bg-emerald-50 text-emerald-800 border-emerald-300' : 'bg-red-50 text-red-800 border-red-300'
          }`}
        >
          {actionMessage.text}
        </div>
      )}

      {/* Doctor Management & Working Hours Grid */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <Stethoscope className="w-4 h-4 text-indigo-600" /> Active Doctor Profiles & Schedules ({doctors.length})
          </h3>
        </div>

        <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          {doctors.map((doc) => (
            <div key={doc.id} className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-800 flex items-center justify-center font-bold text-xs">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900">{doc.name}</h4>
                  <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                    {doc.doctorProfile?.specialisation}
                  </span>
                </div>
              </div>

              <p className="text-xs text-slate-600 line-clamp-2">{doc.doctorProfile?.bio || 'No bio provided.'}</p>

              <div className="bg-white p-2.5 rounded-lg border border-slate-200 text-xs space-y-1 text-slate-700">
                <p><strong>Working Hours:</strong> {doc.doctorProfile?.workingHoursStart} - {doc.doctorProfile?.workingHoursEnd}</p>
                <p><strong>Slot Duration:</strong> {doc.doctorProfile?.slotDurationMins} Mins</p>
                <p><strong>Room:</strong> {doc.doctorProfile?.roomNumber}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Doctor Leave Schedule & Conflict History */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 bg-slate-50 border-b border-slate-200">
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-amber-600" /> Doctor Leave Schedules & Automated Conflict Logs ({leaves.length})
          </h3>
        </div>

        {leaves.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">No leave records registered.</div>
        ) : (
          <div className="divide-y divide-slate-200">
            {leaves.map((leave) => (
              <div key={leave.id} className="p-4 hover:bg-slate-50 transition flex flex-col md:flex-row justify-between items-start md:items-center gap-2">
                <div className="space-y-1">
                  <h4 className="text-xs font-bold text-slate-900">
                    {leave.doctorProfile?.user?.name} ({leave.doctorProfile?.specialisation})
                  </h4>
                  <p className="text-xs text-slate-600">
                    <strong>Leave Period:</strong> {format(new Date(leave.startDate), 'MMM d, yyyy')} to {format(new Date(leave.endDate), 'MMM d, yyyy')}
                  </p>
                  <p className="text-xs text-slate-500"><strong>Reason:</strong> {leave.reason}</p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs bg-amber-50 text-amber-800 border border-amber-300 px-3 py-1 rounded-full font-semibold">
                    ⚠️ {leave.affectedBookings} Affected Bookings Cancelled & Notified
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Medication Reminder Worker Control Panel */}
      <div className="bg-slate-900 text-white rounded-xl p-6 shadow-md border border-slate-800 space-y-4">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-2 text-white">
              <Play className="w-4 h-4 text-emerald-400" /> Medication Reminders & Email Retry Background Worker
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Trigger background job runner to dispatch due prescription reminders and retry failed email notifications.
            </p>
          </div>

          <button
            onClick={handleRunRemindersWorker}
            disabled={workerRunning}
            className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-lg text-xs font-semibold shadow transition disabled:opacity-50"
          >
            {workerRunning ? 'Processing Worker Jobs...' : 'Run Reminder Worker Now'}
          </button>
        </div>

        {workerLog && (
          <div className="bg-slate-950 p-3 rounded-lg border border-slate-800 text-xs font-mono text-emerald-400">
            {workerLog}
          </div>
        )}
      </div>

      {/* ADD DOCTOR MODAL */}
      {showAddDoctorModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full border border-slate-200 overflow-hidden p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-2">
              Add Doctor Profile
            </h3>

            <form onSubmit={handleCreateDoctor} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Doctor Name:</label>
                <input
                  type="text"
                  className="w-full bg-slate-50 border border-slate-300 rounded p-2 text-xs"
                  placeholder="Dr. Alexander Wright, MD"
                  value={docName}
                  onChange={(e) => setDocName(e.target.value)}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Email:</label>
                  <input
                    type="email"
                    className="w-full bg-slate-50 border border-slate-300 rounded p-2 text-xs"
                    placeholder="alexander@carepulse.org"
                    value={docEmail}
                    onChange={(e) => setDocEmail(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Specialization:</label>
                  <input
                    type="text"
                    className="w-full bg-slate-50 border border-slate-300 rounded p-2 text-xs"
                    placeholder="Dermatology"
                    value={specialisation}
                    onChange={(e) => setSpecialisation(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Start Time:</label>
                  <input
                    type="text"
                    className="w-full bg-slate-50 border border-slate-300 rounded p-2 text-xs"
                    value={workingHoursStart}
                    onChange={(e) => setWorkingHoursStart(e.target.value)}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">End Time:</label>
                  <input
                    type="text"
                    className="w-full bg-slate-50 border border-slate-300 rounded p-2 text-xs"
                    value={workingHoursEnd}
                    onChange={(e) => setWorkingHoursEnd(e.target.value)}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Slot Duration:</label>
                  <input
                    type="number"
                    className="w-full bg-slate-50 border border-slate-300 rounded p-2 text-xs"
                    value={slotDurationMins}
                    onChange={(e) => setSlotDurationMins(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddDoctorModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded"
                >
                  Save Profile
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SCHEDULE LEAVE MODAL */}
      {showLeaveModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full border border-slate-200 overflow-hidden p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-2">
              Schedule Doctor Leave & Process Patient Conflicts
            </h3>

            <form onSubmit={handleCreateLeave} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Select Doctor Profile:</label>
                <select
                  className="w-full bg-slate-50 border border-slate-300 rounded p-2 text-xs font-medium"
                  value={leaveDocProfileId}
                  onChange={(e) => setLeaveDocProfileId(e.target.value)}
                  required
                >
                  <option value="">-- Choose Doctor --</option>
                  {doctors.map((d) => (
                    <option key={d.doctorProfile?.id} value={d.doctorProfile?.id}>
                      {d.name} ({d.doctorProfile?.specialisation})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Start Date:</label>
                  <input
                    type="date"
                    className="w-full bg-slate-50 border border-slate-300 rounded p-2 text-xs"
                    value={startDateStr}
                    onChange={(e) => setStartDateStr(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">End Date:</label>
                  <input
                    type="date"
                    className="w-full bg-slate-50 border border-slate-300 rounded p-2 text-xs"
                    value={endDateStr}
                    onChange={(e) => setEndDateStr(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Reason for Leave:</label>
                <input
                  type="text"
                  className="w-full bg-slate-50 border border-slate-300 rounded p-2 text-xs"
                  placeholder="Attending Annual Cardiology Symposium"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  required
                />
              </div>

              <div className="p-3 bg-amber-50 rounded text-[11px] text-amber-900 border border-amber-200">
                ⚠️ <strong>Note:</strong> Any existing patient appointments on these dates will be automatically updated to <em>CANCELLED_BY_LEAVE</em> and cancellation emails will be dispatched.
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowLeaveModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-amber-600 rounded"
                >
                  Confirm & Notify Patients
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
