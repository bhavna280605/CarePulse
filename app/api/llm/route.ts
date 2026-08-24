import { NextResponse } from 'next/server';
import { generatePreVisitSummary, generatePostVisitSummary } from '@/lib/llm';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { type, symptomsText, onsetDays, severityRating, clinicalNotes, diagnosis } = body;

    if (type === 'pre-visit') {
      const summary = await generatePreVisitSummary(symptomsText || '', Number(onsetDays) || 1, Number(severityRating) || 5);
      return NextResponse.json({ summary });
    }

    if (type === 'post-visit') {
      const summary = await generatePostVisitSummary(clinicalNotes || '', diagnosis || '');
      return NextResponse.json({ summary });
    }

    return NextResponse.json({ error: 'Invalid summary type' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
