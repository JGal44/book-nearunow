import { requireAdmin } from '@/lib/admin/auth';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  // Placeholder — Stage 2 will add real stats
  return NextResponse.json({ ok: true });
}
