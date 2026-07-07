import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { getLoanSummary } from '@/lib/interest';
import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { PlusCircle, CheckCircle, Clock } from 'lucide-react';

interface LoanRow {
  id: number;
  customer_name: string;
  loan_date: string;
  loan_amount: number;
  interest_rate_per_month: number;
  payment_mode: string;
  status: string;
  item_name: string;
  voucher_no: string;
  balancePrincipal: number;
}

function fmt(n: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(n);
}

export default async function LoansPage() {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }

  // Fetch loans scoped to user (no voucher join — vouchers.reference_id has no FK)
  const { data: loansData, error } = await supabase
    .from('loans')
    .select(`
      id, loan_date, loan_amount, interest_rate_per_month, payment_mode, status, created_at,
      customers ( name ),
      pledged_items ( item_name )
    `)
    .eq('user_id', userId)
    .order('id', { ascending: false }) as any;

  if (error) {
    console.error('Failed to load loans:', error.message);
  }

  // Fetch LOAN-type vouchers separately (reference_id = loan id)
  const loanIds: number[] = (loansData || []).map((l: any) => l.id);
  const { data: vouchersData } = loanIds.length
    ? await supabase
        .from('vouchers')
        .select('reference_id, voucher_no')
        .eq('type', 'LOAN')
        .in('reference_id', loanIds)
    : { data: [] };
  const voucherMap: Record<number, string> = {};
  for (const v of (vouchersData || [])) {
    voucherMap[v.reference_id] = v.voucher_no;
  }

  const loans = loansData || [];

  // Parallel resolve summaries
  const loansWithSummary: LoanRow[] = await Promise.all(
    loans.map(async (l: any) => {
      const summary = await getLoanSummary(l.id);

      return {
        id: l.id,
        loan_date: l.loan_date,
        loan_amount: Number(l.loan_amount),
        interest_rate_per_month: Number(l.interest_rate_per_month),
        payment_mode: l.payment_mode,
        status: l.status,
        customer_name: l.customers?.name || '',
        item_name: l.pledged_items?.item_name || '',
        voucher_no: voucherMap[l.id] || '—',
        balancePrincipal: summary.balancePrincipal,
      };
    })
  );

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Loans</h1>
          <p className="text-gray-500 text-sm mt-1">{loansWithSummary.length} total loans</p>
        </div>
        <Link
          href="/loans/new"
          className="flex items-center gap-2 bg-blue-700 text-white px-4 py-2 rounded-lg hover:bg-blue-800 transition-colors font-medium"
        >
          <PlusCircle size={18} />
          New Loan
        </Link>
      </div>

      {loansWithSummary.length === 0 ? (
        <div className="text-center py-20 text-gray-400">
          <p className="text-lg">No loans yet.</p>
          <Link href="/loans/new" className="text-blue-600 mt-2 inline-block hover:underline">
            Create your first loan →
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3 text-left font-semibold text-gray-600">Voucher</th>
                <th className="px-4 py-3 text-left font-semibold text-gray-600">Customer</th>
                <th className="px-4 py-3 text-left font-semibold text-gray-600">Item</th>
                <th className="px-4 py-3 text-left font-semibold text-gray-600">Date</th>
                <th className="px-4 py-3 text-right font-semibold text-gray-600">Loan Amt</th>
                <th className="px-4 py-3 text-right font-semibold text-gray-600">Balance</th>
                <th className="px-4 py-3 text-center font-semibold text-gray-600">Status</th>
                <th className="px-4 py-3 text-center font-semibold text-gray-600">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loansWithSummary.map((loan) => {
                return (
                  <tr key={loan.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs text-blue-700">{loan.voucher_no}</td>
                    <td className="px-4 py-3 font-medium text-gray-900">{loan.customer_name}</td>
                    <td className="px-4 py-3 text-gray-600">{loan.item_name}</td>
                    <td className="px-4 py-3 text-gray-600">{loan.loan_date}</td>
                    <td className="px-4 py-3 text-right font-mono text-gray-800">{fmt(loan.loan_amount)}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-gray-900">{fmt(loan.balancePrincipal)}</td>
                    <td className="px-4 py-3 text-center">
                      {loan.status === 'CLOSED' ? (
                        <span className="inline-flex items-center gap-1 text-green-700 bg-green-50 px-2 py-0.5 rounded-full text-xs font-medium">
                          <CheckCircle size={12} /> Closed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full text-xs font-medium">
                          <Clock size={12} /> Active
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <Link
                        href={`/loans/${loan.id}`}
                        className="text-blue-600 hover:underline text-sm font-medium"
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
