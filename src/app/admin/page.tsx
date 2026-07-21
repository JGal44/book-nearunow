'use client';

import { useEffect, useState } from 'react';

export default function AdminDashboardPage() {
  const [authed, setAuthed] = useState<boolean | null>(null);

  useEffect(() => {
    fetch('/api/admin/stats')
      .then(r => {
        if (!r.ok) { setAuthed(false); return; }
        setAuthed(true);
      })
      .catch(() => setAuthed(false));
  }, []);

  if (authed === null) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <p className="text-gray-400 text-sm">Loading...</p>
      </div>
    );
  }

  if (!authed) {
    if (typeof window !== 'undefined') window.location.href = '/admin/login';
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="text-white px-4 py-3 flex items-center justify-between" style={{ backgroundColor: '#e85555' }}>
        <span className="text-lg font-bold">NearUNow</span>
        <div className="flex items-center gap-4">
          <span className="text-white/70 text-sm font-medium">Admin</span>
          <a href="/api/admin/logout" className="text-white/70 text-sm hover:text-white transition-colors">Sign out</a>
        </div>
      </nav>

      <div className="max-w-4xl mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">Dashboard</h1>
        <p className="text-gray-500 text-sm">Dashboard stats coming in Stage 2.</p>
      </div>
    </div>
  );
}
