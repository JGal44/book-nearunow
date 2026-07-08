// POST /api/book — server-side booking request handler.
// Inserts the booking request into Supabase, then notifies the business.
// Email notification is fire-and-forget — if it fails, the request is still saved.

import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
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

    // Validate required fields
    if (!body.business_id || !body.customer_name?.trim() || !body.customer_phone?.trim() ||
        !body.service_name?.trim() || !body.preferred_day || !body.preferred_time) {
      return NextResponse.json({ error: 'Missing required fields.' }, { status: 400 });
    }

    // Insert the booking request (anon key — public insert via RLS).
    const { error: insertError } = await supabase
      .from('booking_requests')
      .insert({
        business_id: body.business_id,
        customer_name: body.customer_name.trim(),
        customer_phone: body.customer_phone.trim(),
        service_name: body.service_name.trim(),
        service_price: body.service_price || null,
        preferred_day: body.preferred_day,
        preferred_time: body.preferred_time,
        note: body.note?.trim() || null,
      });

    if (insertError) {
      console.error('[book] Insert failed:', insertError.message);
      return NextResponse.json({ error: 'Could not save your request.' }, { status: 500 });
    }

    // Notify the business — fire-and-forget, never blocks the response.
    // If this fails, the request is still saved and the customer sees success.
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
