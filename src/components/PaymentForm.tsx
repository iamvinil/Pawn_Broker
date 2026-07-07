'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

interface Props {
  loanId: number;
  maxPayable: number;
}

function fmt(n: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(n);
}

export default function PaymentForm({ loanId, maxPayable }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ interestPortion: number; principalPortion: number } | null>(null);

  const [form, setForm] = useState({
    paymentDate: new Date().toISOString().split('T')[0],
    amountPaid: '',
    paymentMode: 'Cash',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch(`/api/loans/${loanId}/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paymentDate: form.paymentDate,
          amountPaid: parseFloat(form.amountPaid),
          paymentMode: form.paymentMode,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(typeof data.error === 'string' ? data.error : JSON.stringify(data.error));
      } else {
        setSuccess(data.data);
        setForm((f) => ({ ...f, amountPaid: '' }));
        router.refresh();
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-xs">
          {error}
        </div>
      )}
      {success && (
        <div className="bg-green-50 border border-green-200 text-green-700 px-3 py-2 rounded-lg text-xs space-y-1">
          <p className="font-semibold">✓ Payment recorded</p>
          <p>Interest portion: {fmt(success.interestPortion)}</p>
          <p>Principal portion: {fmt(success.principalPortion)}</p>
        </div>
      )}

      <div>
        <label className="block text-xs font-medium text-gray-600 mb-1">Payment Date</label>
        <input
          type="date"
          required
          value={form.paymentDate}
          onChange={(e) => setForm(f => ({ ...f, paymentDate: e.target.value }))}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-600 mb-1">
          Amount (₹) <span className="text-gray-400">max {fmt(maxPayable)}</span>
        </label>
        <input
          type="number"
          required
          min="0.01"
          step="0.01"
          max={maxPayable}
          value={form.amountPaid}
          onChange={(e) => setForm(f => ({ ...f, amountPaid: e.target.value }))}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder="Enter amount"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-600 mb-1">Mode</label>
        <select
          value={form.paymentMode}
          onChange={(e) => setForm(f => ({ ...f, paymentMode: e.target.value }))}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="Cash">Cash</option>
          <option value="Bank">Bank</option>
        </select>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full py-2.5 bg-blue-700 text-white text-sm font-medium rounded-lg hover:bg-blue-800 disabled:opacity-50 transition-colors"
      >
        {loading ? 'Processing...' : 'Receive Payment'}
      </button>
    </form>
  );
}
