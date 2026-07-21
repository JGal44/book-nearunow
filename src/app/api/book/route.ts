// POST /api/book — server-side booking request handler.
//
// Uses the submit_website_booking RPC via the service-role Supabase client.
// The RPC enforces rate limiting (3/day, 60s gap, no duplicate pending) using
// a caller ID derived from the request IP. The raw IP is hashed with a salt
// in Node before reaching the database — no raw IPs are stored.
//
// Email notification is fire-and-forget — if it fails, the request is still saved.

import { createHash } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServer } from '@/lib/supabase-server';
import { notifyBusiness } from '@/lib/email';

interface BookingPayload {
  business_id: string;
  customer_name: string;
  customer_phone: string;
  service_name: string;
  service_price?: string;
  preferred_day: string;
  preferred_time: string;
  note?: string;
}

export async function POST(req: NextRequest) {
  try {
    const body: BookingPayload = await req.json();

    // Validate required fields.
    if (!body.business_id || !body.customer_name?.trim() || !body.customer_phone?.trim() ||
        !body.service_name?.trim() || !body.preferred_day || !body.preferred_time) {
      return NextResponse.json({ error: 'Missing required fields.' }, { status: 400 });
    }

    // Derive a caller ID from the request IP + server-side salt.
    // The raw IP is never stored — only the salted hash reaches the database.
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
             || req.headers.get('x-real-ip')
             || 'unknown';
    const salt = process.env.RATE_LIMIT_SALT || '';
    const callerId = createHash('sha256').update(ip + salt).digest('hex');

    // Call the secure RPC via the service-role client.
    // The RPC enforces rate limits, validates inputs, and hashes the caller ID
    // server-side before storing.
    const { error: rpcError } = await getSupabaseServer().rpc('submit_website_booking', {
      p_business_id: body.business_id,
      p_customer_name: body.customer_name.trim(),
      p_customer_phone: body.customer_phone.trim(),
      p_service_name: body.service_name.trim(),
      p_caller_id: callerId,
      p_service_price: body.service_price || null,
      p_preferred_day: body.preferred_day,
      p_preferred_time: body.preferred_time,
      p_note: body.note?.trim() || null,
    });

    if (rpcError) {
      const msg = rpcError.message || '';
      // Surface rate-limit messages to the user; hide internal errors.
      if (msg.includes('RATE_LIMIT') || msg.includes('TOO_FAST') || msg.includes('DUPLICATE')) {
        return NextResponse.json({ error: msg.split(': ').slice(1).join(': ') }, { status: 429 });
      }
      console.error('[book] RPC failed:', msg);
      return NextResponse.json({ error: 'Could not save your request.' }, { status: 500 });
    }

    // Notify the business — fire-and-forget, never blocks the response.
    notifyBusiness({
      businessId: body.business_id,
      customerName: body.customer_name.trim(),
      customerPhone: body.customer_phone.trim(),
      serviceName: body.service_name.trim(),
      servicePrice: body.service_price || null,
      preferredDay: body.preferred_day,
      preferredTime: body.preferred_time,
      note: body.note?.trim() || null,
    }).catch((err) => {
      console.error('[book] Notification error (non-fatal):', err);
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[book] Unexpected error:', err);
    return NextResponse.json({ error: 'Something went wrong.' }, { status: 500 });
  }
}
