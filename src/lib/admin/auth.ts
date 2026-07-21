import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

const ADMIN_EMAILS = [
  'joyce@audyllic.com',
];

export async function requireAdmin(): Promise<{ error?: NextResponse; userId?: string }> {
  try {
    const supabase = createClient();
    const { data: { user }, error } = await supabase.auth.getUser();

    if (error || !user) {
      return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
    }

    if (!ADMIN_EMAILS.includes(user.email ?? '')) {
      return { error: NextResponse.json({ error: 'Forbidden — admin access required' }, { status: 403 }) };
    }

    return { userId: user.id };
  } catch {
    return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  }
}
