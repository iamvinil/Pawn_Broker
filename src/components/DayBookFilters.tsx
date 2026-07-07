'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function DayBookFilters({ from, to }: { from?: string; to?: string }) {
  const router = useRouter();
  const [f, setF] = useState(from ?? '');
  const [t, setT] = useState(to ?? '');

  const applyFilter = () => {
    const params = new URLSearchParams();
    if (f) params.set('from', f);
    if (t) params.set('to', t);
    router.push(`/daybook?${params.toString()}`);
  };

  const clearFilter = () => {
    setF('');
    setT('');
    router.push('/daybook');
  };

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <input
        type="date"
        value={f}
        onChange={(e) => setF(e.target.value)}
        className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        placeholder="From"
      />
      <span className="text-gray-400 text-sm">to</span>
      <input
        type="date"
        value={t}
        onChange={(e) => setT(e.target.value)}
        className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        placeholder="To"
      />
      <button
        onClick={applyFilter}
        className="px-3 py-1.5 bg-blue-700 text-white text-sm rounded-lg hover:bg-blue-800 transition-colors"
      >
        Filter
      </button>
      {(from || to) && (
        <button
          onClick={clearFilter}
          className="px-3 py-1.5 border border-gray-300 text-gray-600 text-sm rounded-lg hover:bg-gray-50 transition-colors"
        >
          Clear
        </button>
      )}
    </div>
  );
}
