'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { Calendar, Clock, Stethoscope, AlertTriangle, CheckCircle, FileText, Plus, User, Activity, AlertCircle, X } from 'lucide-react';
import { format } from 'date-fns';

export default function PatientPortal() {
  const { currentUser, users } = useAuth();
  const [appointments, setAppointments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Booking Wizard States
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [availableSlots, setAvailableSlots] = useState<any[]>([]);
  const [selectedSlotIso, setSelectedSlotIso] = useState('');
  const [slotHold, setSlotHold] = useState<any>(null);

  // Symptom Form States
  const [symptomsText, setSymptomsText] = useState('');
  const [onsetDays, setOnsetDays] = useState('3');
  const [severityRating, setSeverityRating] = useState('5');
  const [priorConditions, setPriorConditions] = useState('');

  // Booking status
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingMessage, setBookingMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Selected summary detail view modal
  const [viewingSummaryApp, setViewingSummaryApp] = useState<any>(null);

  const activePatientId = currentUser?.role === 'PATIENT' ? currentUser.id : users.find((u) => u.role === 'PATIENT')?.id || '';

  const fetchAppointments = async () => {
    if (!activePatientId) return;
    try {
      setLoading(true);
      const res = await fetch(`/api/appointments?patientId=${activePatientId}`);
      const data = await res.json();
      if (data.appointments) {
        setAppointments(data.appointments);
      }
    } catch (err) {
      console.error('Failed to fetch appointments:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchDoctorsAndSlots = async (docId: string, dateStr: string) => {
    try {
      const res = await fetch(`/api/doctors?date=${dateStr}`);
      const data = await res.json();
      if (data.doctors) {
        setDoctors(data.doctors);
        if (docId) {
          const doc = data.doctors.find((d: any) => d.id === docId);
          setAvailableSlots(doc?.availableSlots || []);
        }
      }
    } catch (err) {
      console.error('Failed to load slots:', err);
    }
  };

  useEffect(() => {
    fetchAppointments();
  }, [activePatientId]);

  useEffect(() => {
    if (showBookingModal) {
      fetchDoctorsAndSlots(selectedDoctorId, selectedDate);
    }
  }, [showBookingModal, selectedDate, selectedDoctorId]);

  const handleHoldSlot = async (slotIso: string) => {
    if (!selectedDoctorId || !activePatientId) return;
    try {
      setSelectedSlotIso(slotIso);
      const res = await fetch('/api/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'hold',
          doctorId: selectedDoctorId,
          patientId: activePatientId,
          slotTime: slotIso,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setSlotHold(data.hold);
        setBookingMessage({ type: 'success', text: 'Slot temporarily held for 5 minutes!' });
      } else {
        setBookingMessage({ type: 'error', text: data.error || 'Failed to hold slot' });
      }
    } catch (err: any) {
      setBookingMessage({ type: 'error', text: err.message });
    }
  };

  const handleBookAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSlotIso || !symptomsText) {
      setBookingMessage({ type: 'error', text: 'Please fill in symptoms and select a valid time slot.' });
      return;
    }

    try {
      setBookingLoading(true);
      setBookingMessage(null);

      const res = await fetch('/api/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'book',
          patientId: activePatientId,
          doctorId: selectedDoctorId,
          slotTimeIso: selectedSlotIso,
          symptomsText,
          onsetDays,
          severityRating,
          priorConditions,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setBookingMessage({ type: 'success', text: 'Appointment booked successfully! AI pre-visit summary generated & email sent.' });
        setTimeout(() => {
          setShowBookingModal(false);
          setSlotHold(null);
          setSelectedSlotIso('');
          setSymptomsText('');
          setBookingMessage(null);
          fetchAppointments();
        }, 1500);
      } else {
        setBookingMessage({ type: 'error', text: data.error || 'Booking failed' });
      }
    } catch (err: any) {
      setBookingMessage({ type: 'error', text: err.message });
    } finally {
      setBookingLoading(false);
    }
  };

  const handleCancelAppointment = async (appId: string) => {
    if (!confirm('Are you sure you want to cancel this appointment?')) return;
    try {
      const res = await fetch('/api/appointments', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          appointmentId: appId,
          action: 'cancel',
          cancelReason: 'Cancelled by patient from portal',
        }),
      });

      if (res.ok) {
        fetchAppointments();
      }
    } catch (err) {
      console.error('Failed to cancel appointment:', err);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <User className="w-5 h-5 text-cyan-600" />
            <h2 className="text-xl font-bold text-slate-900">
              Patient Portal: {currentUser?.name || 'Eleanor Vance'}
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Manage your medical bookings, view AI symptom summaries, and review post-visit care plans.
          </p>
        </div>

        <button
          onClick={() => {
            setShowBookingModal(true);
            setBookingMessage(null);
          }}
          className="inline-flex items-center gap-2 bg-cyan-600 hover:bg-cyan-700 text-white px-4 py-2.5 rounded-lg text-xs font-semibold shadow transition"
        >
          <Plus className="w-4 h-4" /> Book New Appointment
        </button>
      </div>

      {/* Appointments List */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-cyan-600" /> My Consultations & Appointments ({appointments.length})
          </h3>
          <button onClick={fetchAppointments} className="text-xs text-cyan-700 hover:underline font-medium">
            Refresh List
          </button>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">Loading appointments...</div>
        ) : appointments.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 space-y-2">
            <p>No appointments found for this patient.</p>
            <button
              onClick={() => setShowBookingModal(true)}
              className="text-cyan-700 underline font-medium text-xs"
            >
              Click here to schedule your first consultation
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {appointments.map((app) => (
              <div key={app.id} className="p-5 hover:bg-slate-50/60 transition space-y-3">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-2">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-cyan-100 text-cyan-800 flex items-center justify-center font-bold text-xs">
                      <Stethoscope className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">{app.doctor.name}</h4>
                      <p className="text-xs text-slate-500">{app.doctor.doctorProfile?.specialisation} &bull; {app.doctor.doctorProfile?.roomNumber}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`text-xs px-2.5 py-1 rounded-full font-semibold border ${
                        app.status === 'CONFIRMED'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : app.status === 'COMPLETED'
                          ? 'bg-blue-50 text-blue-700 border-blue-200'
                          : app.status === 'CANCELLED_BY_LEAVE'
                          ? 'bg-amber-50 text-amber-800 border-amber-300'
                          : 'bg-red-50 text-red-700 border-red-200'
                      }`}
                    >
                      {app.status === 'CANCELLED_BY_LEAVE' ? '⚠️ Cancelled (Doctor Leave)' : app.status}
                    </span>

                    {app.status === 'CONFIRMED' && (
                      <button
                        onClick={() => handleCancelAppointment(app.id)}
                        className="text-xs text-red-600 hover:text-red-800 hover:underline font-medium"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>

                {/* Slot info */}
                <div className="flex flex-wrap gap-4 text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                  <div className="flex items-center gap-1.5 font-medium">
                    <Calendar className="w-3.5 h-3.5 text-cyan-600" />
                    {format(new Date(app.slotTime), 'EEEE, MMMM d, yyyy')}
                  </div>
                  <div className="flex items-center gap-1.5 font-medium">
                    <Clock className="w-3.5 h-3.5 text-cyan-600" />
                    {format(new Date(app.slotTime), 'h:mm a')} ({app.durationMins} mins)
                  </div>
                  {app.googleCalendarEventId && (
                    <div className="flex items-center gap-1 text-emerald-700 font-medium ml-auto">
                      <CheckCircle className="w-3.5 h-3.5" /> Google Calendar Synced
                    </div>
                  )}
                </div>

                {/* Pre-visit & Post-visit AI summary triggers */}
                <div className="flex flex-wrap gap-2 pt-1">
                  {app.preVisitSummary && (
                    <button
                      onClick={() => setViewingSummaryApp(app)}
                      className="inline-flex items-center gap-1.5 text-xs bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 px-3 py-1.5 rounded-md font-medium"
                    >
                      <Activity className="w-3.5 h-3.5 text-cyan-600" /> View Pre-Visit AI Summary
                      <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${
                        app.preVisitSummary.urgency === 'HIGH' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {app.preVisitSummary.urgency} Urgency
                      </span>
                    </button>
                  )}

                  {app.postVisitSummary && (
                    <button
                      onClick={() => setViewingSummaryApp(app)}
                      className="inline-flex items-center gap-1.5 text-xs bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 px-3 py-1.5 rounded-md font-medium"
                    >
                      <FileText className="w-3.5 h-3.5 text-emerald-700" /> View Doctor Care Plan & Prescription
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* BOOKING WIZARD MODAL */}
      {showBookingModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full border border-slate-200 overflow-hidden my-8">
            <div className="bg-slate-900 text-white p-4 flex justify-between items-center">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Plus className="w-4 h-4 text-cyan-400" /> Schedule Healthcare Appointment
              </h3>
              <button
                onClick={() => setShowBookingModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleBookAppointment} className="p-6 space-y-5">
              {bookingMessage && (
                <div
                  className={`p-3 rounded-lg text-xs font-medium border ${
                    bookingMessage.type === 'success'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                      : 'bg-red-50 text-red-800 border-red-300'
                  }`}
                >
                  {bookingMessage.text}
                </div>
              )}

              {/* Step 1: Doctor & Date Selection */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Select Doctor & Specialization:
                  </label>
                  <select
                    className="w-full bg-slate-50 border border-slate-300 text-xs rounded-lg p-2.5 font-medium focus:ring-1 focus:ring-cyan-500"
                    value={selectedDoctorId}
                    onChange={(e) => {
                      setSelectedDoctorId(e.target.value);
                      setSelectedSlotIso('');
                      setSlotHold(null);
                    }}
                    required
                  >
                    <option value="">-- Choose a Doctor --</option>
                    {doctors.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.doctorProfile?.specialisation})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Appointment Date:
                  </label>
                  <input
                    type="date"
                    className="w-full bg-slate-50 border border-slate-300 text-xs rounded-lg p-2.5 font-medium focus:ring-1 focus:ring-cyan-500"
                    value={selectedDate}
                    min={format(new Date(), 'yyyy-MM-dd')}
                    onChange={(e) => {
                      setSelectedDate(e.target.value);
                      setSelectedSlotIso('');
                      setSlotHold(null);
                    }}
                    required
                  />
                </div>
              </div>

              {/* Step 2: Real-time Time Slots Grid */}
              {selectedDoctorId && (
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <label className="block text-xs font-bold text-slate-700">
                      Available Time Slots ({format(new Date(selectedDate), 'MMM d, yyyy')}):
                    </label>
                    <span className="text-[11px] text-slate-500">
                      5-Minute Hold Protection Active
                    </span>
                  </div>

                  {availableSlots.length === 0 ? (
                    <div className="p-4 bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-lg font-medium">
                      ⚠️ No available slots on this date (Doctor may be on leave or fully booked).
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-40 overflow-y-auto p-1">
                      {availableSlots.map((slot) => {
                        const isSelected = selectedSlotIso === slot.isoString;
                        return (
                          <button
                            key={slot.isoString}
                            type="button"
                            disabled={!slot.isAvailable && !isSelected}
                            onClick={() => handleHoldSlot(slot.isoString)}
                            className={`p-2 rounded-lg text-xs text-center border font-semibold transition ${
                              isSelected
                                ? 'bg-cyan-600 text-white border-cyan-700 ring-2 ring-cyan-400'
                                : slot.isAvailable
                                ? 'bg-slate-50 hover:bg-cyan-50 text-slate-800 border-slate-300 hover:border-cyan-400'
                                : 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed line-through'
                            }`}
                          >
                            {slot.timeStr}
                            {!slot.isAvailable && <span className="block text-[9px] font-normal">{slot.reason}</span>}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Step 3: Symptom Form for Pre-Visit LLM Analysis */}
              {selectedSlotIso && (
                <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 space-y-3">
                  <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Activity className="w-4 h-4 text-cyan-600" /> Pre-Visit Symptoms Form (For Doctor AI Summary)
                  </h4>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Describe your current symptoms:
                    </label>
                    <textarea
                      rows={3}
                      className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-xs focus:ring-1 focus:ring-cyan-500"
                      placeholder="e.g. Mild chest pain after walking, shortness of breath, dizziness in afternoon..."
                      value={symptomsText}
                      onChange={(e) => setSymptomsText(e.target.value)}
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Symptom Onset (Days):
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={30}
                        className="w-full bg-white border border-slate-300 rounded-lg p-2 text-xs"
                        value={onsetDays}
                        onChange={(e) => setOnsetDays(e.target.value)}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Severity (1 - 10):
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        className="w-full bg-white border border-slate-300 rounded-lg p-2 text-xs"
                        value={severityRating}
                        onChange={(e) => setSeverityRating(e.target.value)}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Prior Medical Conditions:
                      </label>
                      <input
                        type="text"
                        className="w-full bg-white border border-slate-300 rounded-lg p-2 text-xs"
                        placeholder="e.g. Asthma, Hypertension"
                        value={priorConditions}
                        onChange={(e) => setPriorConditions(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Submit Buttons */}
              <div className="flex justify-end gap-3 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowBookingModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!selectedSlotIso || bookingLoading}
                  className="px-5 py-2 text-xs font-semibold text-white bg-cyan-600 hover:bg-cyan-700 rounded-lg shadow disabled:opacity-50"
                >
                  {bookingLoading ? 'Generating Summary & Booking...' : 'Confirm Appointment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* VIEWING SUMMARY DETAIL MODAL */}
      {viewingSummaryApp && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full border border-slate-200 overflow-hidden space-y-4 p-6">
            <div className="flex justify-between items-center border-b border-slate-200 pb-3">
              <h3 className="text-sm font-bold text-slate-900">
                Consultation Summary Details
              </h3>
              <button onClick={() => setViewingSummaryApp(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Pre Visit Section */}
            {viewingSummaryApp.preVisitSummary && (
              <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 space-y-2">
                <div className="flex justify-between items-center">
                  <h4 className="text-xs font-bold text-slate-800">Pre-Visit AI Symptom Summary</h4>
                  <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                    viewingSummaryApp.preVisitSummary.urgency === 'HIGH' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'
                  }`}>
                    {viewingSummaryApp.preVisitSummary.urgency} Urgency
                  </span>
                </div>
                <p className="text-xs text-slate-700"><strong>Chief Complaint:</strong> {viewingSummaryApp.preVisitSummary.chiefComplaint}</p>
                <p className="text-xs text-slate-700"><strong>Patient Symptoms:</strong> {viewingSummaryApp.preVisitSummary.symptomsText}</p>
              </div>
            )}

            {/* Post Visit Section */}
            {viewingSummaryApp.postVisitSummary && (
              <div className="bg-emerald-50 p-4 rounded-lg border border-emerald-200 space-y-2">
                <h4 className="text-xs font-bold text-emerald-900">Post-Visit Doctor Care Plan</h4>
                <p className="text-xs text-emerald-900"><strong>Diagnosis:</strong> {viewingSummaryApp.postVisitSummary.diagnosis}</p>
                <p className="text-xs text-emerald-900"><strong>Patient Summary:</strong> {viewingSummaryApp.postVisitSummary.patientSummary}</p>
                <div className="pt-2 border-t border-emerald-200">
                  <p className="text-xs font-bold text-emerald-900">Medication Schedule:</p>
                  <pre className="text-xs whitespace-pre-wrap font-sans text-emerald-900 bg-white/70 p-2 rounded mt-1 border border-emerald-200">
                    {viewingSummaryApp.postVisitSummary.medicationSchedule}
                  </pre>
                </div>
              </div>
            )}

            <div className="text-right pt-2">
              <button
                onClick={() => setViewingSummaryApp(null)}
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-900 rounded-lg"
              >
                Close Window
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
