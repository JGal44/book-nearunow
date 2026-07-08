-- Migration 044: Add notification preference to businesses
--
-- Controls how the business is notified when a booking request comes in.
-- Default: 'email'. Future: 'sms' (Twilio integration).
-- DO NOT RUN until ready to deploy email notifications.

alter table public.businesses
  add column if not exists notify_preference text not null default 'email'
  check (notify_preference in ('email', 'sms'));
