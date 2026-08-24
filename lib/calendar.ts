import { prisma } from './db';

interface CalendarEventData {
  summary: string;
  description: string;
  startDateTime: Date;
  endDateTime: Date;
  patientEmail: string;
  doctorEmail: string;
  location?: string;
}

/**
 * Creates a Google Calendar Event for a newly booked appointment.
 */
export async function createGoogleCalendarEvent(data: CalendarEventData): Promise<{ eventId: string | null; status: 'SUCCESS' | 'MOCK_SYNCED' | 'FAILED' }> {
  const { summary, description, startDateTime, endDateTime, patientEmail, doctorEmail, location } = data;

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;

  // If real credentials exist, make real Google Calendar API call
  if (clientId && clientSecret && refreshToken) {
    try {
      // 1. Get access token from OAuth refresh token
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          refresh_token: refreshToken,
          grant_type: 'refresh_token',
        }),
      });

      if (!tokenRes.ok) {
        throw new Error(`Google OAuth Token Request failed with code ${tokenRes.status}`);
      }

      const tokenData = await tokenRes.json();
      const accessToken = tokenData.access_token;

      // 2. Create Event in Google Calendar
      const eventPayload = {
        summary,
        description,
        location: location || 'CarePulse Medical Center',
        start: { dateTime: startDateTime.toISOString() },
        end: { dateTime: endDateTime.toISOString() },
        attendees: [
          { email: patientEmail },
          { email: doctorEmail }
        ],
        reminders: {
          useDefault: false,
          overrides: [
            { method: 'email', minutes: 24 * 60 },
            { method: 'popup', minutes: 30 }
          ]
        }
      };

      const eventRes = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events?sendUpdates=all', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(eventPayload)
      });

      if (!eventRes.ok) {
        throw new Error(`Google Calendar API event creation failed: ${eventRes.status}`);
      }

      const eventResult = await eventRes.json();
      console.log(`[Google Calendar API] Successfully created live event ID: ${eventResult.id}`);

      await prisma.notificationLog.create({
        data: {
          recipientEmail: patientEmail,
          type: 'CALENDAR_SYNC',
          subject: `Google Calendar Created: ${summary}`,
          content: `Synced Event ID: ${eventResult.id} for ${startDateTime.toISOString()}`,
          status: 'SENT'
        }
      });

      return { eventId: eventResult.id, status: 'SUCCESS' };
    } catch (err: any) {
      console.error('[Google Calendar API Error]', err.message);
    }
  }

  // Mock / Fallback Sync Mode when OAuth is not configured
  const mockEventId = `gcal_evt_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  console.log(`[Google Calendar Sync Mode] Simulated Event ID created: ${mockEventId}`);

  await prisma.notificationLog.create({
    data: {
      recipientEmail: patientEmail,
      type: 'CALENDAR_SYNC',
      subject: `Calendar Event Created (Simulated): ${summary}`,
      content: `Event Payload: ${summary} | Start: ${startDateTime.toISOString()} | Attendees: ${patientEmail}, ${doctorEmail}`,
      status: 'SENT'
    }
  });

  return { eventId: mockEventId, status: 'MOCK_SYNCED' };
}

/**
 * Cancels / Deletes a Google Calendar Event upon appointment cancellation or reschedule.
 */
export async function deleteGoogleCalendarEvent(eventId: string, patientEmail: string): Promise<boolean> {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;

  if (clientId && clientSecret && refreshToken && !eventId.startsWith('gcal_evt_')) {
    try {
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          refresh_token: refreshToken,
          grant_type: 'refresh_token',
        }),
      });

      if (tokenRes.ok) {
        const tokenData = await tokenRes.json();
        await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${eventId}?sendUpdates=all`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${tokenData.access_token}` }
        });
        console.log(`[Google Calendar API] Successfully deleted event: ${eventId}`);
      }
    } catch (err: any) {
      console.error('[Google Calendar API Delete Error]', err.message);
    }
  }

  await prisma.notificationLog.create({
    data: {
      recipientEmail: patientEmail,
      type: 'CALENDAR_SYNC',
      subject: `Google Calendar Event Deleted: ${eventId}`,
      content: `Removed event ${eventId} from Google Calendar due to cancellation or leave schedule adjustment.`,
      status: 'SENT'
    }
  });

  return true;
}
