import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const supabase = createClient();
    await supabase.auth.signOut();
  } catch {
    // Session may already be invalid — that's fine
  }

  return NextResponse.redirect(
    new URL('/admin/login', process.env.NEXT_PUBLIC_APP_URL || 'https://book.nearunow.ie')
  );
}
