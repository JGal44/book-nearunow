// Email notification for booking requests.
// Fetches the business's email server-side, then sends via Resend.
// Never throws — email failure must not break the customer's submission.

import { Resend } from 'resend';
import { getSupabaseServer } from './supabase-server';

interface BookingDetails {
  businessId: string;
  customerName: string;
  customerPhone: string;
  serviceName: string;
  servicePrice: string | null;
  preferredDay: string;
  preferredTime: string;
  note: string | null;
}

interface BusinessNotifyInfo {
  email: string;
  name: string;
  notify_preference: 'email' | 'sms';
}

// Sends a notification to the business about a new booking request.
// Reads the business's notify_preference and routes accordingly.
// Catches all errors — logs them but never throws.
export async function notifyBusiness(details: BookingDetails): Promise<void> {
  try {
    // Fetch business email + preference via service role (server-side only).
    const { data, error: rpcError } = await getSupabaseServer().rpc(
      'get_business_notify_info',
      { p_business_id: details.businessId }
    );

    if (rpcError || !data) {
      console.error('[notify] Failed to fetch business info:', rpcError?.message ?? 'no data');
      return;
    }

    const info = data as BusinessNotifyInfo;

    switch (info.notify_preference) {
      case 'email':
        await sendEmail(info, details);
        break;

      case 'sms':
        // ── TODO: SMS NOTIFICATION (Twilio) ──────────────────────────
        // When ready to add SMS:
        // 1. npm install twilio
        // 2. Add TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER to env
        // 3. Replace this stub with:
        //    const twilio = require('twilio')(SID, TOKEN);
        //    await twilio.messages.create({
        //      to: info.phone, // will need to add phone to get_business_notify_info RPC
        //      from: TWILIO_FROM_NUMBER,
        //      body: `New booking request from ${details.customerName} for ${details.serviceName}...`,
        //    });
        console.log('[notify] SMS notification not implemented yet — business prefers SMS but falling back to email');
        await sendEmail(info, details);
        break;
    }
  } catch (err) {
    // Never break the customer's submission — log and move on.
    console.error('[notify] Notification failed:', err);
  }
}

// Sends the booking notification email via Resend.
async function sendEmail(info: BusinessNotifyInfo, details: BookingDetails): Promise<void> {
  const priceLine = details.servicePrice ? ` — €${details.servicePrice}` : '';
  const noteLine = details.note ? `\n\nNote from customer:\n${details.note}` : '';

  const resend = new Resend(process.env.RESEND_API_KEY);
  const { error } = await resend.emails.send({
    from: 'NearUNow <bookings@nearunow.ie>',
    to: info.email,
    subject: `New booking request from ${details.customerName}`,
    text: [
      `Hi ${info.name},`,
      '',
      `You have a new booking request on NearUNow!`,
      '',
      `── Customer Details ──`,
      `Name:  ${details.customerName}`,
      `Phone: ${details.customerPhone}`,
      '',
      `── Appointment ──`,
      `Service: ${details.serviceName}${priceLine}`,
      `When:    ${details.preferredDay} at ${details.preferredTime}`,
      noteLine,
      '',
      `── What to do ──`,
      `Call ${details.customerName} at ${details.customerPhone} to confirm the appointment.`,
      '',
      `—`,
      `NearUNow — last-minute appointments, filled instantly`,
      `https://nearunow.ie`,
    ].join('\n'),
  });

  if (error) {
    console.error('[notify] Resend email failed:', error);
  }
}
