'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

function fmt(n: number) {
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 3 }).format(n);
}

export default function NewLoanPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    customerName: '',
    customerPhone: '',
    loanDate: new Date().toISOString().split('T')[0],
    loanAmount: '',
    interestRatePerMonth: '2',
    paymentMode: 'Cash',
    itemName: '',
    grossWeight: '',
    stoneWeight: '0',
    estimatedValue: '',
  });

  const netWeight =
    parseFloat(form.grossWeight || '0') - parseFloat(form.stoneWeight || '0');

  const set = (key: string, val: string) =>
    setForm((f) => ({ ...f, [key]: val }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const payload = {
      customerName: form.customerName,
      customerPhone: form.customerPhone || undefined,
      loanDate: form.loanDate,
      loanAmount: parseFloat(form.loanAmount),
      interestRatePerMonth: parseFloat(form.interestRatePerMonth),
      paymentMode: form.paymentMode,
      itemName: form.itemName,
      grossWeight: parseFloat(form.grossWeight),
      stoneWeight: parseFloat(form.stoneWeight || '0'),
      estimatedValue: parseFloat(form.estimatedValue),
    };

    try {
      const res = await fetch('/api/loans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        const msg = typeof data.error === 'string'
          ? data.error
          : JSON.stringify(data.error?.fieldErrors || data.error);
        setError(msg);
      } else {
        router.push(`/loans/${data.data.loanId}`);
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold text-gray-900 mb-1">Create New Loan</h1>
      <p className="text-gray-500 text-sm mb-8">Fill in the details below to issue a loan against a pledged item.</p>

      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
            {error}
          </div>
        )}

        {/* Customer Section */}
        <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="font-semibold text-gray-800 mb-4 pb-2 border-b">Customer Information</h2>
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-sm font-medium text-gray-700 mb-1">Customer Name *</label>
              <input
                type="text"
                required
                value={form.customerName}
                onChange={(e) => set('customerName', e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Full name"
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
              <input
                type="text"
                value={form.customerPhone}
                onChange={(e) => set('customerPhone', e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Optional"
              />
            </div>
          </div>
        </section>

        {/* Loan Details Section */}
        <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="font-semibold text-gray-800 mb-4 pb-2 border-b">Loan Details</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Loan Date *</label>
              <input
                type="date"
                required
                value={form.loanDate}
                onChange={(e) => set('loanDate', e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Payment Mode *</label>
              <select
                value={form.paymentMode}
                onChange={(e) => set('paymentMode', e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="Cash">Cash</option>
                <option value="Bank">Bank</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Loan Amount (₹) *</label>
              <input
                type="number"
                required
                min="1"
                step="0.01"
                value={form.loanAmount}
                onChange={(e) => set('loanAmount', e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="e.g. 10000"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Interest Rate (%/month) *</label>
              <input
                type="number"
                required
                min="0"
                max="100"
                step="0.01"
                value={form.interestRatePerMonth}
                onChange={(e) => set('interestRatePerMonth', e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="e.g. 2"
              />
            </div>
          </div>
        </section>

        {/* Pledged Item Section */}
        <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="font-semibold text-gray-800 mb-4 pb-2 border-b">Pledged Item</h2>
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Item Name *</label>
              <input
                type="text"
                required
                value={form.itemName}
                onChange={(e) => set('itemName', e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="e.g. Gold Ring, Silver Chain"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Gross Weight (g) *</label>
              <input
                type="number"
                required
                min="0.001"
                step="0.001"
                value={form.grossWeight}
                onChange={(e) => set('grossWeight', e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="e.g. 5.0"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Stone Weight (g)</label>
              <input
                type="number"
                min="0"
                step="0.001"
                value={form.stoneWeight}
                onChange={(e) => set('stoneWeight', e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="0"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Net Weight (g)</label>
              <div className="w-full border border-gray-200 bg-gray-50 rounded-lg px-3 py-2 text-sm text-gray-700 font-mono">
                {netWeight >= 0 ? fmt(netWeight) : '—'} g
              </div>
              <p className="text-xs text-gray-400 mt-1">Auto-calculated (gross − stone)</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Estimated Value (₹) *</label>
              <input
                type="number"
                required
                min="1"
                step="0.01"
                value={form.estimatedValue}
                onChange={(e) => set('estimatedValue', e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="e.g. 15000"
              />
            </div>
          </div>
        </section>

        <div className="flex gap-3 justify-end">
          <button
            type="button"
            onClick={() => router.push('/loans')}
            className="px-5 py-2 rounded-lg border border-gray-300 text-gray-600 text-sm hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-2 rounded-lg bg-blue-700 text-white text-sm font-medium hover:bg-blue-800 disabled:opacity-50 transition-colors"
          >
            {loading ? 'Creating...' : 'Create Loan'}
          </button>
        </div>
      </form>
    </div>
  );
}
