import { NextRequest, NextResponse } from 'next/server';
import { listWordUsageDetails } from '@/lib/supabase/services/word-sentence-map';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const wordId = Number.parseInt(id, 10);

  if (!Number.isInteger(wordId) || wordId <= 0 || String(wordId) !== id.trim()) {
    return NextResponse.json({ error: 'Invalid word id' }, { status: 400 });
  }

  try {
    const details = await listWordUsageDetails([wordId]);
    const detail = details[0];

    if (!detail) {
      return NextResponse.json({ error: 'Word not found' }, { status: 404 });
    }

    return NextResponse.json(
      { detail },
      {
        headers: {
          'Cache-Control': 'public, max-age=300',
        },
      },
    );
  } catch (error) {
    console.error('Failed to fetch word usage detail:', error);
    return NextResponse.json({ error: 'Failed to load word usage detail' }, { status: 500 });
  }
}
