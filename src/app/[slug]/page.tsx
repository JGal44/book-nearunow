"use client";

import { useEffect, useState, useMemo } from "react";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase";

// Types matching the Supabase schema
interface BusinessProfile {
  id: string;
  name: string;
  category: string;
  town: string;
  avatar_url: string | null;
  slug: string;
  saved_services: { name: string; price: string }[];
  created_at: string;
}

// Hours available: 7 through 21 inclusive, quarter-hour increments.
const TIME_SLOTS = Array.from({ length: 15 }, (_, h) =>
  [0, 15, 30, 45].map((m) => `${h + 7}:${m.toString().padStart(2, "0")}`)
).flat();

// Day labels for the next 7 days.
function getDayLabels(): { label: string; value: string }[] {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const value = d.toLocaleDateString("en-IE", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
    if (i === 0) return { label: "Today", value };
    if (i === 1) return { label: "Tomorrow", value };
    return { label: value, value };
  });
}

export default function BookingPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;

  // Business data
  const [business, setBusiness] = useState<BusinessProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // Form state
  const [selectedService, setSelectedService] = useState<{
    name: string;
    price: string;
  } | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [selectedDay, setSelectedDay] = useState("");
  const [selectedTime, setSelectedTime] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [honeypot, setHoneypot] = useState("");

  const dayLabels = useMemo(() => getDayLabels(), []);

  // Fetch business profile by slug
  useEffect(() => {
    if (!slug) return;
    (async () => {
      const { data, error: rpcError } = await supabase.rpc(
        "get_business_by_slug",
        { p_slug: slug }
      );
      if (rpcError || !data) {
        setNotFound(true);
      } else {
        setBusiness(data as BusinessProfile);
        // Auto-select first day
        if (dayLabels.length > 0) setSelectedDay(dayLabels[0].value);
      }
      setLoading(false);
    })();
  }, [slug, dayLabels]);

  // Submit booking request
  const handleSubmit = async () => {
    // Honeypot — bots fill this hidden field, humans never see it
    if (honeypot) return;

    if (!selectedService) {
      setError("Please select a service.");
      return;
    }
    if (!customerName.trim()) {
      setError("Please enter your name.");
      return;
    }
    if (!customerPhone.trim()) {
      setError("Please enter your phone number.");
      return;
    }

    // Phone validation — allow Irish (08x, +353) and UK (+44) mobile/landline formats
    const digits = customerPhone.replace(/[\s\-()]+/g, "");
    if (!/^(\+?353|0)[1-9]\d{7,8}$/.test(digits) && !/^\+?44\d{10,11}$/.test(digits)) {
      setError("Please enter a valid Irish or UK phone number.");
      return;
    }

    if (!selectedDay) {
      setError("Please select a day.");
      return;
    }
    if (!selectedTime) {
      setError("Please select a time.");
      return;
    }
    if (!business) return;

    // Rate limiting — max 3 submissions per 10 minutes
    const now = Date.now();
    const WINDOW_MS = 10 * 60 * 1000;
    const MAX_SUBMISSIONS = 3;
    const storageKey = "nru_submit_ts";
    try {
      const prev: number[] = JSON.parse(localStorage.getItem(storageKey) || "[]");
      const recent = prev.filter((t) => now - t < WINDOW_MS);
      if (recent.length >= MAX_SUBMISSIONS) {
        setError("Too many requests. Please wait a few minutes and try again.");
        return;
      }
      recent.push(now);
      localStorage.setItem(storageKey, JSON.stringify(recent));
    } catch {
      // localStorage unavailable — allow submission
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          business_id: business.id,
          customer_name: customerName.trim(),
          customer_phone: customerPhone.trim(),
          service_name: selectedService.name,
          service_price: selectedService.price,
          preferred_day: selectedDay,
          preferred_time: selectedTime,
          note: note.trim() || null,
        }),
      });

      setSubmitting(false);

      if (!res.ok) {
        setError("Something went wrong. Please try again.");
      } else {
        setSubmitted(true);
      }
    } catch {
      setSubmitting(false);
      setError("Network error. Please check your connection and try again.");
    }
  };

  // ── Loading state ──
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-3 border-[#FF6B6C] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // ── Not found ──
  if (notFound || !business) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-8 text-center">
        <h1 className="text-2xl font-bold text-[#1a1a2e] mb-3">
          Business not found
        </h1>
        <p className="text-[#8E8E93] mb-6">
          This booking page doesn&apos;t exist or the business is currently
          unavailable.
        </p>
        <a
          href="https://nearunow.ie"
          className="text-[#FF6B6C] font-semibold hover:underline"
        >
          Go to NearUNow
        </a>
      </div>
    );
  }

  // ── Submitted confirmation ──
  if (submitted) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-8 text-center">
        <div className="text-6xl mb-5">✅</div>
        <h1 className="text-2xl font-extrabold text-[#1a1a2e] mb-3">
          Request sent!
        </h1>
        <p className="text-[#8E8E93] max-w-sm leading-relaxed mb-8">
          {business.name} will call you to confirm your appointment. Keep your
          phone handy!
        </p>
        <button
          onClick={() => {
            setSubmitted(false);
            setSelectedService(null);
            setCustomerName("");
            setCustomerPhone("");
            setSelectedDay(dayLabels[0]?.value ?? "");
            setSelectedTime("");
            setNote("");
          }}
          className="bg-[#FF6B6C] text-white font-bold py-3 px-8 rounded-xl hover:bg-[#e85555] transition-colors"
        >
          Book another
        </button>
        <p className="text-xs text-[#8E8E93] mt-8">
          Powered by{" "}
          <a
            href="https://nearunow.ie"
            className="text-[#FF6B6C] hover:underline"
          >
            NearUNow
          </a>
        </p>
      </div>
    );
  }

  // ── Booking form ──
  const initial = (business.name || "?")[0].toUpperCase();
  const services = business.saved_services ?? [];
  const memberSince = new Date(business.created_at).toLocaleDateString(
    "en-IE",
    { month: "long", year: "numeric" }
  );

  return (
    <div className="min-h-screen bg-white">
      {/* ── Business header ── */}
      <div className="bg-[#FFF5F5] px-6 pt-12 pb-8 text-center">
        {/* Avatar */}
        {business.avatar_url ? (
          <img
            src={business.avatar_url}
            alt={business.name}
            className="w-20 h-20 rounded-full mx-auto mb-4 object-cover border-2 border-white shadow-md"
          />
        ) : (
          <div className="w-20 h-20 rounded-full mx-auto mb-4 bg-[#FF6B6C] flex items-center justify-center shadow-md">
            <span className="text-3xl font-extrabold text-white">
              {initial}
            </span>
          </div>
        )}
        <h1 className="text-2xl font-extrabold text-[#1a1a2e] mb-1">
          {business.name}
        </h1>
        <div className="inline-block bg-white/60 rounded-full px-3 py-1 mb-2">
          <span className="text-sm font-semibold text-[#FF6B6C]">
            {business.category}
          </span>
        </div>
        {business.town && (
          <p className="text-sm text-[#8E8E93]">📍 {business.town}</p>
        )}
        <p className="text-xs text-[#B8B8BE] mt-2">
          On NearUNow since {memberSince}
        </p>
      </div>

      {/* ── Form ── */}
      <div className="max-w-md mx-auto px-5 py-8">
        {/* No services warning */}
        {services.length === 0 && (
          <div className="bg-[#FFF3E0] border border-[#FFA502] rounded-xl p-4 mb-6 text-center">
            <p className="text-sm text-[#E65100] font-semibold">
              This business hasn&apos;t added their services yet. Check back
              soon!
            </p>
          </div>
        )}

        {/* Step 1: Pick a service */}
        {services.length > 0 && (
          <>
            <h2 className="text-sm font-bold text-[#8E8E93] uppercase tracking-wide mb-3">
              1. Pick a service
            </h2>
            <div className="grid grid-cols-1 gap-3 mb-8">
              {services.map((s, i) => (
                <button
                  key={i}
                  onClick={() => setSelectedService(s)}
                  className={`flex items-center justify-between p-4 rounded-xl border transition-all ${
                    selectedService?.name === s.name
                      ? "border-[#FF6B6C] bg-[#FFF5F5] shadow-sm"
                      : "border-[#F0F0F0] bg-white hover:border-[#FF6B6C]/40"
                  }`}
                >
                  <span className="font-semibold text-[#1a1a2e]">
                    {s.name}
                  </span>
                  <span className="font-bold text-[#FF6B6C]">
                    &euro;{s.price}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}

        {/* Step 2: Pick a day */}
        {selectedService && (
          <>
            <h2 className="text-sm font-bold text-[#8E8E93] uppercase tracking-wide mb-3">
              2. Preferred day
            </h2>
            <div className="flex gap-2 overflow-x-auto pb-2 mb-8 -mx-1 px-1">
              {dayLabels.map((d) => (
                <button
                  key={d.value}
                  onClick={() => setSelectedDay(d.value)}
                  className={`flex-shrink-0 px-4 py-3 rounded-xl border font-semibold text-sm transition-all ${
                    selectedDay === d.value
                      ? "bg-[#FF6B6C] border-[#FF6B6C] text-white"
                      : "bg-white border-[#F0F0F0] text-[#1a1a2e] hover:border-[#FF6B6C]/40"
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </>
        )}

        {/* Step 3: Pick a time */}
        {selectedService && selectedDay && (
          <>
            <h2 className="text-sm font-bold text-[#8E8E93] uppercase tracking-wide mb-3">
              3. Preferred time
            </h2>
            <div className="grid grid-cols-4 gap-2 mb-8">
              {TIME_SLOTS.map((t) => (
                <button
                  key={t}
                  onClick={() => setSelectedTime(t)}
                  className={`py-2.5 rounded-lg border font-semibold text-sm transition-all ${
                    selectedTime === t
                      ? "bg-[#FF6B6C] border-[#FF6B6C] text-white"
                      : "bg-white border-[#F0F0F0] text-[#1a1a2e] hover:border-[#FF6B6C]/40"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </>
        )}

        {/* Step 4: Your details */}
        {selectedService && selectedDay && selectedTime && (
          <>
            <h2 className="text-sm font-bold text-[#8E8E93] uppercase tracking-wide mb-3">
              4. Your details
            </h2>

            {error && (
              <div className="bg-[#FEE2E2] text-[#FF3B30] text-sm p-3 rounded-lg mb-4">
                {error}
              </div>
            )}

            {/* Honeypot — hidden from real users, bots auto-fill it */}
            <div aria-hidden="true" style={{ position: "absolute", left: "-9999px" }}>
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </div>

            <input
              type="text"
              placeholder="Your name"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="w-full border border-[#F0F0F0] rounded-xl px-4 py-3.5 text-base mb-3 bg-[#FAFAFA] focus:outline-none focus:border-[#FF6B6C] transition-colors"
            />
            <input
              type="tel"
              placeholder="Your phone number"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              className="w-full border border-[#F0F0F0] rounded-xl px-4 py-3.5 text-base mb-3 bg-[#FAFAFA] focus:outline-none focus:border-[#FF6B6C] transition-colors"
            />
            <textarea
              placeholder="Any notes? (optional)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              className="w-full border border-[#F0F0F0] rounded-xl px-4 py-3 text-base mb-6 bg-[#FAFAFA] focus:outline-none focus:border-[#FF6B6C] transition-colors resize-none"
            />

            {/* Summary */}
            <div className="bg-[#FAFAFA] border border-[#F0F0F0] rounded-xl p-4 mb-6">
              <p className="text-xs font-bold text-[#8E8E93] uppercase tracking-wide mb-2">
                Summary
              </p>
              <p className="text-sm text-[#1a1a2e]">
                <span className="font-semibold">{selectedService.name}</span> —
                &euro;{selectedService.price}
              </p>
              <p className="text-sm text-[#8E8E93]">
                {selectedDay} at {selectedTime}
              </p>
              <p className="text-xs text-[#B8B8BE] mt-2">
                {business.name} will call you to confirm
              </p>
            </div>

            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="w-full bg-[#FF6B6C] text-white font-bold text-lg py-4 rounded-xl hover:bg-[#e85555] transition-colors disabled:opacity-60"
            >
              {submitting ? "Sending..." : "Request this appointment"}
            </button>

            <p className="text-xs text-[#B8B8BE] text-center mt-4">
              No payment required. The business will call you to confirm.
            </p>
          </>
        )}

        {/* Footer */}
        <div className="text-center mt-12 pb-8">
          <p className="text-xs text-[#B8B8BE]">
            Powered by{" "}
            <a
              href="https://nearunow.ie"
              className="text-[#FF6B6C] hover:underline"
            >
              NearUNow
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
