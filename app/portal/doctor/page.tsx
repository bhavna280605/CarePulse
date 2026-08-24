'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { Stethoscope, Calendar, Clock, User, AlertTriangle, CheckCircle, FileText, Activity, Plus, Trash2, X } from 'lucide-react';
import { format } from 'date-fns';

export default function DoctorPortal() {
  const { currentUser, users } = useAuth();
  const [appointments, setAppointments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Consultation Modal State
  const [selectedApp, setSelectedApp] = useState<any>(null);
  const [clinicalNotes, setClinicalNotes] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [medications, setMedications] = useState<{ name: string; dosage: string; frequency: string }[]>([
    { name: '', dosage: '1 Tablet', frequency: 'Twice Daily (Morning & Evening)' },
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);

  const activeDoctorUser = currentUser?.role === 'DOCTOR' ? currentUser : users.find((u) => u.role === 'DOCTOR') || null;

  const fetchDoctorAppointments = async () => {
    if (!activeDoctorUser) return;
    try {
      setLoading(true);
      const res = await fetch(`/api/appointments?doctorId=${activeDoctorUser.id}`);
      const data = await res.json();
      if (data.appointments) {
        setAppointments(data.appointments);
      }
    } catch (err) {
      console.error('Failed to fetch doctor appointments:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDoctorAppointments();
  }, [activeDoctorUser?.id]);

  const handleAddMedicationRow = () => {
    setMedications([...medications, { name: '', dosage: '1 Tablet', frequency: 'Daily' }]);
  };

  const handleRemoveMedicationRow = (index: number) => {
    setMedications(medications.filter((_, i) => i !== index));
  };

  const handleCompleteConsultation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApp || !clinicalNotes || !diagnosis) return;

    try {
      setSubmitting(true);
      setSubmitMessage(null);

      const res = await fetch('/api/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'complete',
          appointmentId: selectedApp.id,
          clinicalNotes,
          diagnosis,
          medications,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setSubmitMessage('Consultation completed & patient summary generated successfully!');
        setTimeout(() => {
          setSelectedApp(null);
          setClinicalNotes('');
          setDiagnosis('');
          setSubmitMessage(null);
          fetchDoctorAppointments();
        }, 1500);
      } else {
        setSubmitMessage(`Error: ${data.error || 'Failed to complete visit'}`);
      }
    } catch (err: any) {
      setSubmitMessage(`Error: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
            <Stethoscope className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Doctor Consultation Portal: {activeDoctorUser?.name || 'Dr. Sarah Jenkins'}
            </h2>
            <p className="text-xs text-slate-500">
              {activeDoctorUser?.doctorProfile?.specialisation || 'Cardiology'} &bull; {activeDoctorUser?.doctorProfile?.roomNumber || 'Suite 204'} &bull; Working Hours: {activeDoctorUser?.doctorProfile?.workingHoursStart || '09:00'} - {activeDoctorUser?.doctorProfile?.workingHoursEnd || '17:00'}
            </p>
          </div>
        </div>

        <button onClick={fetchDoctorAppointments} className="text-xs text-emerald-700 hover:underline font-semibold bg-emerald-50 px-3 py-2 rounded-lg border border-emerald-200">
          Refresh Schedule
        </button>
      </div>

      {/* Patient Appointments Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 bg-slate-50 border-b border-slate-200">
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-emerald-600" /> Scheduled Patient Consultations ({appointments.length})
          </h3>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">Loading schedule...</div>
        ) : appointments.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">No scheduled appointments for this doctor.</div>
        ) : (
          <div className="divide-y divide-slate-200">
            {appointments.map((app) => (
              <div key={app.id} className="p-5 hover:bg-slate-50/60 transition space-y-3">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-2">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-xs">
                      <User className="w-5 h-5 text-slate-600" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">{app.patient.name}</h4>
                      <p className="text-xs text-slate-500">{app.patient.email} &bull; {app.patient.phone || 'No phone'}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`text-xs px-2.5 py-1 rounded-full font-semibold border ${
                        app.status === 'CONFIRMED'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : app.status === 'COMPLETED'
                          ? 'bg-blue-50 text-blue-700 border-blue-200'
                          : 'bg-red-50 text-red-700 border-red-200'
                      }`}
                    >
                      {app.status}
                    </span>

                    {app.status === 'CONFIRMED' && (
                      <button
                        onClick={() => {
                          setSelectedApp(app);
                          setClinicalNotes('');
                          setDiagnosis('');
                          setSubmitMessage(null);
                        }}
                        className="inline-flex items-center gap-1 text-xs bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-md font-semibold shadow transition"
                      >
                        <FileText className="w-3.5 h-3.5" /> Start Visit & Submit Notes
                      </button>
                    )}
                  </div>
                </div>

                {/* Time & Location */}
                <div className="flex flex-wrap gap-4 text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                  <div className="flex items-center gap-1.5 font-medium">
                    <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                    {format(new Date(app.slotTime), 'EEEE, MMMM d, yyyy')}
                  </div>
                  <div className="flex items-center gap-1.5 font-medium">
                    <Clock className="w-3.5 h-3.5 text-emerald-600" />
                    {format(new Date(app.slotTime), 'h:mm a')} ({app.durationMins} mins)
                  </div>
                </div>

                {/* PRE-VISIT AI SUMMARY DRAWER */}
                {app.preVisitSummary && (
                  <div className="bg-cyan-50/70 border border-cyan-200 p-4 rounded-lg space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Activity className="w-4 h-4 text-cyan-700" />
                        <h5 className="text-xs font-bold text-cyan-900">Pre-Visit AI Symptom Analysis</h5>
                      </div>
                      <span className={`text-[10px] px-2 py-0.5 rounded font-bold border ${
                        app.preVisitSummary.urgency === 'HIGH'
                          ? 'bg-red-100 text-red-800 border-red-300'
                          : app.preVisitSummary.urgency === 'MEDIUM'
                          ? 'bg-amber-100 text-amber-800 border-amber-300'
                          : 'bg-emerald-100 text-emerald-800 border-emerald-300'
                      }`}>
                        Urgency: {app.preVisitSummary.urgency}
                      </span>
                    </div>

                    <p className="text-xs text-slate-800"><strong>Chief Complaint:</strong> {app.preVisitSummary.chiefComplaint}</p>
                    <p className="text-xs text-slate-700"><strong>Symptoms Text:</strong> &ldquo;{app.preVisitSummary.symptomsText}&rdquo; (Onset: {app.preVisitSummary.onsetDays} days ago, Severity: {app.preVisitSummary.severityRating}/10)</p>

                    {/* AI Suggested Questions */}
                    {app.preVisitSummary.suggestedQuestions && (
                      <div className="pt-2 border-t border-cyan-200/60">
                        <p className="text-[11px] font-bold text-cyan-950 mb-1">Suggested Clinical Questions for Doctor:</p>
                        <ul className="list-disc list-inside text-xs text-slate-800 space-y-0.5">
                          {JSON.parse(app.preVisitSummary.suggestedQuestions).map((q: string, idx: number) => (
                            <li key={idx}>{q}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                {/* POST-VISIT SUMMARY PREVIEW IF COMPLETED */}
                {app.postVisitSummary && (
                  <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 space-y-1.5">
                    <h5 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <CheckCircle className="w-4 h-4 text-emerald-600" /> Recorded Clinical Notes & Post-Visit Summary
                    </h5>
                    <p className="text-xs text-slate-700"><strong>Diagnosis:</strong> {app.postVisitSummary.diagnosis}</p>
                    <p className="text-xs text-slate-700"><strong>Notes:</strong> {app.postVisitSummary.clinicalNotes}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* CONSULTATION & PRESCRIPTION MODAL */}
      {selectedApp && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-xl max-w-3xl w-full border border-slate-200 overflow-hidden my-8">
            <div className="bg-slate-900 text-white p-4 flex justify-between items-center">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Stethoscope className="w-4 h-4 text-emerald-400" /> Consultation Notes & Prescription Writer
              </h3>
              <button onClick={() => setSelectedApp(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCompleteConsultation} className="p-6 space-y-5">
              {submitMessage && (
                <div className={`p-3 rounded-lg text-xs font-medium border ${
                  submitMessage.startsWith('Error') ? 'bg-red-50 text-red-800 border-red-300' : 'bg-emerald-50 text-emerald-800 border-emerald-300'
                }`}>
                  {submitMessage}
                </div>
              )}

              {/* Patient info preview */}
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs text-slate-700">
                <p><strong>Patient:</strong> {selectedApp.patient.name} ({selectedApp.patient.email})</p>
                <p><strong>Slot Datetime:</strong> {format(new Date(selectedApp.slotTime), 'EEEE, MMMM d, yyyy @ h:mm a')}</p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Primary Clinical Diagnosis:
                </label>
                <input
                  type="text"
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2.5 text-xs font-medium focus:ring-1 focus:ring-emerald-500"
                  placeholder="e.g. Essential Hypertension Grade 1 / Acute Bronchitis"
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Clinical Visit Notes:
                </label>
                <textarea
                  rows={4}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2.5 text-xs focus:ring-1 focus:ring-emerald-500"
                  placeholder="Detailed notes on physical examination, patient vitals, clinical impression, and care plan instructions..."
                  value={clinicalNotes}
                  onChange={(e) => setClinicalNotes(e.target.value)}
                  required
                />
              </div>

              {/* Prescription Builder */}
              <div className="space-y-3 pt-2 border-t border-slate-200">
                <div className="flex justify-between items-center">
                  <label className="block text-xs font-bold text-slate-800">
                    Prescribed Medications (Schedules Reminders):
                  </label>
                  <button
                    type="button"
                    onClick={handleAddMedicationRow}
                    className="text-xs text-emerald-700 hover:underline font-semibold flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Medication
                  </button>
                </div>

                {medications.map((med, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200 items-center">
                    <div className="sm:col-span-5">
                      <input
                        type="text"
                        placeholder="Medication Name (e.g. Amoxicillin 500mg)"
                        className="w-full bg-white border border-slate-300 rounded p-2 text-xs"
                        value={med.name}
                        onChange={(e) => {
                          const updated = [...medications];
                          updated[idx].name = e.target.value;
                          setMedications(updated);
                        }}
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <input
                        type="text"
                        placeholder="Dosage (e.g. 1 Tablet)"
                        className="w-full bg-white border border-slate-300 rounded p-2 text-xs"
                        value={med.dosage}
                        onChange={(e) => {
                          const updated = [...medications];
                          updated[idx].dosage = e.target.value;
                          setMedications(updated);
                        }}
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <input
                        type="text"
                        placeholder="Frequency (e.g. Twice Daily)"
                        className="w-full bg-white border border-slate-300 rounded p-2 text-xs"
                        value={med.frequency}
                        onChange={(e) => {
                          const updated = [...medications];
                          updated[idx].frequency = e.target.value;
                          setMedications(updated);
                        }}
                      />
                    </div>
                    <div className="sm:col-span-1 text-right">
                      {medications.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveMedicationRow(idx)}
                          className="text-red-500 hover:text-red-700"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setSelectedApp(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow disabled:opacity-50"
                >
                  {submitting ? 'Generating AI Patient Summary...' : 'Save Consultation & Generate Summary'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
