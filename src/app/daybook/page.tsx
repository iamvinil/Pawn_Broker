import { supabase } from '@/lib/supabase';
import DayBookFilters from '@/components/DayBookFilters';
import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';

interface JournalEntry {
  date: string;
  voucher_no: string;
  type: string;
  narration: string;
  account: string;
  account_type: string;
  debit: number;
  credit: number;
  id: number;
}

function fmt(n: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(n);
}

export default async function DayBookPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }

  const { from, to } = await searchParams;

  let query = supabase
    .from('journal_entries')
    .select(`
      id,
      debit,
      credit,
      created_at,
      vouchers!inner ( voucher_date, voucher_no, type, narration, user_id ),
      accounts ( name, type )
    `)
    .eq('vouchers.user_id', userId);

  if (from) {
    query = query.gte('vouchers.voucher_date', from);
  }
  if (to) {
    query = query.lte('vouchers.voucher_date', to);
  }

  const { data: entriesData, error } = await query as any;

  if (error) {
    console.error('Failed to load Day Book entries:', error.message);
  }

  const entries: JournalEntry[] = (entriesData || [])
    .map((e: any) => ({
      id: e.id,
      date: e.vouchers.voucher_date,
      voucher_no: e.vouchers.voucher_no,
      type: e.vouchers.type,
      narration: e.vouchers.narration,
      account: e.accounts?.name || '—',
      account_type: e.accounts?.type || '—',
      debit: Number(e.debit),
      credit: Number(e.credit),
    }))
    .sort((a: JournalEntry, b: JournalEntry) => {
      const dateDiff = new Date(a.date).getTime() - new Date(b.date).getTime();
      if (dateDiff !== 0) return dateDiff;
      return a.id - b.id;
    });

  const totalDebit  = entries.reduce((s, e) => s + e.debit, 0);
  const totalCredit = entries.reduce((s, e) => s + e.credit, 0);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Day Book</h1>
          <p className="text-gray-500 text-sm mt-1">All accounting journal entries</p>
        </div>
        <DayBookFilters from={from} to={to} />
      </div>

      {/* Totals */}
      {entries.length > 0 && (
        <div className="grid grid-cols-3 gap-4 mb-6">
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
            <p className="text-xs text-blue-600 font-medium">Total Entries</p>
            <p className="text-2xl font-bold text-blue-800 mt-1">{entries.length}</p>
          </div>
          <div className="bg-green-50 border border-green-200 rounded-xl p-4">
            <p className="text-xs text-green-600 font-medium">Total Debit</p>
            <p className="text-2xl font-bold text-green-800 mt-1">{fmt(totalDebit)}</p>
          </div>
          <div className="bg-purple-50 border border-purple-200 rounded-xl p-4">
            <p className="text-xs text-purple-600 font-medium">Total Credit</p>
            <p className="text-2xl font-bold text-purple-800 mt-1">{fmt(totalCredit)}</p>
          </div>
        </div>
      )}

      {entries.length === 0 ? (
        <div className="text-center py-20 text-gray-400">
          <p className="text-lg">No entries found.</p>
          {(from || to) && <p className="text-sm mt-1">Try changing the date filter.</p>}
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3 text-left font-semibold text-gray-600">Date</th>
                <th className="px-4 py-3 text-left font-semibold text-gray-600">Voucher No.</th>
                <th className="px-4 py-3 text-left font-semibold text-gray-600">Type</th>
                <th className="px-4 py-3 text-left font-semibold text-gray-600">Account</th>
                <th className="px-4 py-3 text-left font-semibold text-gray-600 max-w-xs">Narration</th>
                <th className="px-4 py-3 text-right font-semibold text-gray-600">Debit (Dr)</th>
                <th className="px-4 py-3 text-right font-semibold text-gray-600">Credit (Cr)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {entries.map((entry) => (
                <tr key={entry.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{entry.date}</td>
                  <td className="px-4 py-3 font-mono text-xs text-blue-700 whitespace-nowrap">{entry.voucher_no}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                      entry.type === 'LOAN'
                        ? 'bg-blue-100 text-blue-700'
                        : 'bg-green-100 text-green-700'
                    }`}>
                      {entry.type}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-800 font-medium">{entry.account}</td>
                  <td className="px-4 py-3 text-gray-500 text-xs max-w-xs truncate">{entry.narration}</td>
                  <td className="px-4 py-3 text-right font-mono text-green-700">
                    {entry.debit > 0 ? fmt(entry.debit) : '—'}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-purple-700">
                    {entry.credit > 0 ? fmt(entry.credit) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-gray-50 border-t-2 border-gray-300 font-semibold text-sm">
              <tr>
                <td colSpan={5} className="px-4 py-3 text-right text-gray-700">Totals</td>
                <td className="px-4 py-3 text-right font-mono text-green-800">{fmt(totalDebit)}</td>
                <td className="px-4 py-3 text-right font-mono text-purple-800">{fmt(totalCredit)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
