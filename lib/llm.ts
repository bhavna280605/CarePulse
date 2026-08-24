export interface PreVisitResult {
  urgency: 'LOW' | 'MEDIUM' | 'HIGH';
  chiefComplaint: string;
  suggestedQuestions: string[];
  isFallback: boolean;
}

export interface PostVisitResult {
  patientSummary: string;
  medicationSchedule: string;
  followUpSteps: string;
  isFallback: boolean;
}

/**
 * Fallback analyzer for pre-visit symptoms when LLM API is unavailable.
 */
function fallbackPreVisitAnalysis(symptoms: string, onsetDays: number, severity: number): PreVisitResult {
  const lower = symptoms.toLowerCase();
  
  let urgency: 'LOW' | 'MEDIUM' | 'HIGH' = 'MEDIUM';
  if (severity >= 8 || lower.includes('chest pain') || lower.includes('shortness of breath') || lower.includes('high fever') || lower.includes('severe')) {
    urgency = 'HIGH';
  } else if (severity <= 4 && onsetDays > 3) {
    urgency = 'LOW';
  }

  const chiefComplaint = symptoms.trim().length > 0 
    ? symptoms.split('.')[0].substring(0, 120) 
    : 'General Health Consultation';

  const suggestedQuestions = [
    `How long should I expect these symptoms (${chiefComplaint.substring(0, 30)}) to persist?`,
    `Are there specific triggers or dietary habits I should avoid?`,
    `What red flag symptoms should prompt immediate emergency care?`
  ];

  return {
    urgency,
    chiefComplaint: `Patient reports: ${chiefComplaint}`,
    suggestedQuestions,
    isFallback: true
  };
}

/**
 * Fallback parser for post-visit clinical notes when LLM API is unavailable.
 */
function fallbackPostVisitAnalysis(clinicalNotes: string, diagnosis: string): PostVisitResult {
  return {
    patientSummary: `Summary of Visit: Your doctor diagnosed standard ${diagnosis || 'condition'}. Key notes: ${clinicalNotes.substring(0, 300)}. Please rest and follow prescribed guidance.`,
    medicationSchedule: `Medication Plan: Take prescribed medications as indicated on prescription label. Maintain consistent daily timing (Morning/Evening) with meals.`,
    followUpSteps: `Follow-Up Plan: Monitor symptoms daily. Schedule a follow-up appointment in 7 to 14 days or contact clinic if symptoms worsen.`,
    isFallback: true
  };
}

/**
 * Generate Pre-Visit LLM Summary with fallback handling.
 */
export async function generatePreVisitSummary(
  symptoms: string,
  onsetDays: number = 1,
  severityRating: number = 5
): Promise<PreVisitResult> {
  const apiKey = process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY;

  if (!apiKey) {
    console.log('[LLM Engine] No LLM API Key configured. Using rule-based fallback parser.');
    return fallbackPreVisitAnalysis(symptoms, onsetDays, severityRating);
  }

  try {
    const prompt = `Analyse these symptoms and return: urgency level (Low / Medium / High), chief complaint, and three suggested questions for the doctor. Symptoms: ${symptoms}. Severity: ${severityRating}/10. Duration: ${onsetDays} days.

Format your response strictly as valid JSON with key names: "urgency" ("LOW", "MEDIUM", or "HIGH"), "chiefComplaint" (string), "suggestedQuestions" (array of 3 strings).`;

    // Try Gemini / OpenAI fetch endpoint
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=' + apiKey, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }]
      }),
    });

    if (!response.ok) {
      throw new Error(`LLM API returned status ${response.status}`);
    }

    const data = await response.json();
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    
    // Clean JSON markdown code blocks
    const jsonString = rawText.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(jsonString);

    return {
      urgency: (['LOW', 'MEDIUM', 'HIGH'].includes(parsed.urgency?.toUpperCase()) ? parsed.urgency.toUpperCase() : 'MEDIUM') as 'LOW' | 'MEDIUM' | 'HIGH',
      chiefComplaint: parsed.chiefComplaint || `Patient reports symptoms: ${symptoms.substring(0, 100)}`,
      suggestedQuestions: Array.isArray(parsed.suggestedQuestions) && parsed.suggestedQuestions.length >= 3
        ? parsed.suggestedQuestions.slice(0, 3)
        : [
            'How long should I expect symptoms to persist?',
            'What lifestyle modifications are recommended?',
            'When should I schedule a follow-up visit?'
          ],
      isFallback: false
    };
  } catch (error) {
    console.warn('[LLM Engine] LLM invocation failed. Falling back gracefully:', error);
    return fallbackPreVisitAnalysis(symptoms, onsetDays, severityRating);
  }
}

/**
 * Generate Post-Visit LLM Summary with fallback handling.
 */
export async function generatePostVisitSummary(
  clinicalNotes: string,
  diagnosis: string
): Promise<PostVisitResult> {
  const apiKey = process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY;

  if (!apiKey) {
    console.log('[LLM Engine] No LLM API Key configured. Using fallback parser for post-visit summary.');
    return fallbackPostVisitAnalysis(clinicalNotes, diagnosis);
  }

  try {
    const prompt = `Convert these clinical notes into a patient-friendly summary with medication schedule and follow-up steps: ${clinicalNotes}. Diagnosis: ${diagnosis}.

Format your response strictly as valid JSON with keys:
- "patientSummary": string (plain language explanation of visit & diagnosis)
- "medicationSchedule": string (clear daily schedule for medications)
- "followUpSteps": string (actionable steps for recovery and next visit)`;

    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=' + apiKey, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
    });

    if (!response.ok) {
      throw new Error(`LLM API returned status ${response.status}`);
    }

    const data = await response.json();
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const jsonString = rawText.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(jsonString);

    return {
      patientSummary: parsed.patientSummary || `Summary of Visit: ${diagnosis}. Key findings: ${clinicalNotes}`,
      medicationSchedule: parsed.medicationSchedule || 'Follow prescribed medication schedule provided by doctor.',
      followUpSteps: parsed.followUpSteps || 'Rest, hydrate, and schedule follow-up in 10-14 days if needed.',
      isFallback: false
    };
  } catch (error) {
    console.warn('[LLM Engine] Post-visit LLM invocation failed. Falling back gracefully:', error);
    return fallbackPostVisitAnalysis(clinicalNotes, diagnosis);
  }
}
