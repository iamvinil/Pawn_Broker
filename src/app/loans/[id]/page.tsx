import { supabase } from '@/lib/supabase';
import { getLoanSummary } from '@/lib/interest';
import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle, Clock, ArrowLeft } from 'lucide-react';
import PaymentForm from '@/components/PaymentForm';
import PaymentHistory from '@/components/PaymentHistory';
import { auth } from '@clerk/nextjs/server';

function fmt(n: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(n);
}
function fmtWt(n: number) {
  return `${n.toFixed(3)} g`;
}

interface LoanDetail {
  id: number;
  customer_name: string;
  customer_phone: string;
  loan_date: string;
  loan_amount: number;
  interest_rate_per_month: number;
  payment_mode: string;
  status: string;
  item_name: string;
  gross_weight: number;
  stone_weight: number;
  net_weight: number;
  estimated_value: number;
  voucher_no: string;
}

interface Payment {
  id: number;
  payment_date: string;
  amount_paid: number;
  interest_portion: number;
  principal_portion: number;
  voucher_no: string;
}

export default async function LoanDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }

  const { id } = await params;
  const loanId = parseInt(id, 10);

  // Fetch loan details scoped by userId (no voucher join — vouchers.reference_id has no FK)
  const { data: loanData, error: loanErr } = await supabase
    .from('loans')
    .select(`
      id, loan_date, loan_amount, interest_rate_per_month, payment_mode, status,
      customers ( name, phone ),
      pledged_items ( item_name, gross_weight, stone_weight, net_weight, estimated_value )
    `)
    .eq('id', loanId)
    .eq('user_id', userId)
    .maybeSingle() as any;

  if (loanErr || !loanData) {
    notFound();
  }

  // Fetch the loan voucher number separately
  const { data: loanVoucherData } = await supabase
    .from('vouchers')
    .select('voucher_no')
    .eq('type', 'LOAN')
    .eq('reference_id', loanId)
    .maybeSingle();

  const loan: LoanDetail = {
    id: loanData.id,
    customer_name: loanData.customers?.name || '',
    customer_phone: loanData.customers?.phone || '',
    loan_date: loanData.loan_date,
    loan_amount: Number(loanData.loan_amount),
    interest_rate_per_month: Number(loanData.interest_rate_per_month),
    payment_mode: loanData.payment_mode,
    status: loanData.status,
    item_name: loanData.pledged_items?.item_name || '',
    gross_weight: Number(loanData.pledged_items?.gross_weight || 0),
    stone_weight: Number(loanData.pledged_items?.stone_weight || 0),
    net_weight: Number(loanData.pledged_items?.net_weight || 0),
    estimated_value: Number(loanData.pledged_items?.estimated_value || 0),
    voucher_no: loanVoucherData?.voucher_no || '—',
  };

  const summary = await getLoanSummary(loanId);

  // Fetch payments list (no embedded voucher join — fetch voucher_no via voucher_id FK)
  const { data: paymentsData } = await supabase
    .from('payments')
    .select('id, payment_date, amount_paid, interest_portion, principal_portion, voucher_id')
    .eq('loan_id', loanId)
    .order('payment_date', { ascending: true })
    .order('id', { ascending: true }) as any;

  // Batch-fetch payment voucher numbers
  const paymentVoucherIds: number[] = (paymentsData || [])
    .map((p: any) => p.voucher_id)
    .filter(Boolean);
  const { data: payVouchersData } = paymentVoucherIds.length
    ? await supabase
        .from('vouchers')
        .select('id, voucher_no')
        .in('id', paymentVoucherIds)
    : { data: [] };
  const payVoucherMap: Record<number, string> = {};
  for (const v of (payVouchersData || [])) {
    payVoucherMap[v.id] = v.voucher_no;
  }

  const payments: Payment[] = (paymentsData || []).map((p: any) => ({
    id: p.id,
    payment_date: p.payment_date,
    amount_paid: Number(p.amount_paid),
    interest_portion: Number(p.interest_portion),
    principal_portion: Number(p.principal_portion),
    voucher_no: p.voucher_id ? (payVoucherMap[p.voucher_id] || '—') : '—',
  }));

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      {/* Back + Header */}
      <div className="flex items-center gap-3">
        <Link href="/loans" className="text-gray-400 hover:text-gray-600">
          <ArrowLeft size={20} />
        </Link>
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-gray-900">{loan.customer_name}</h1>
            {loan.status === 'CLOSED' ? (
              <span className="inline-flex items-center gap-1 text-green-700 bg-green-100 px-2.5 py-0.5 rounded-full text-xs font-medium">
                <CheckCircle size={12} /> Closed
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-amber-700 bg-amber-100 px-2.5 py-0.5 rounded-full text-xs font-medium">
                <Clock size={12} /> Active
              </span>
            )}
          </div>
          <p className="text-gray-400 text-sm font-mono">{loan.voucher_no} • {loan.loan_date}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left column */}
        <div className="lg:col-span-2 space-y-6">

          {/* Loan Summary Card */}
          <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <h2 className="font-semibold text-gray-800 mb-4 pb-2 border-b">Loan Summary</h2>
            <div className="grid grid-cols-2 gap-4">
              {[
                { label: 'Loan Amount', value: fmt(summary.loanAmount), highlight: false },
                { label: 'Interest Rate', value: `${loan.interest_rate_per_month}% / month`, highlight: false },
                { label: 'Interest Till Date', value: fmt(summary.totalInterestAccrued), highlight: false },
                { label: 'Outstanding Interest', value: fmt(summary.interestTillDate), highlight: summary.interestTillDate > 0 },
                { label: 'Principal Paid', value: fmt(summary.totalPrincipalPaid), highlight: false },
                { label: 'Interest Paid', value: fmt(summary.totalInterestPaid), highlight: false },
                { label: 'Balance Principal', value: fmt(summary.balancePrincipal), highlight: true },
                { label: 'Total Amount Payable', value: fmt(summary.totalAmountPayable), highlight: true },
              ].map(({ label, value, highlight }) => (
                <div key={label} className={`rounded-lg p-3 ${highlight ? 'bg-blue-50' : 'bg-gray-50'}`}>
                  <p className="text-xs text-gray-500 mb-0.5">{label}</p>
                  <p className={`text-lg font-semibold font-mono ${highlight ? 'text-blue-800' : 'text-gray-800'}`}>{value}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Payment History */}
          <PaymentHistory payments={payments} />
        </div>

        {/* Right column */}
        <div className="space-y-6">
          {/* Pledged Item */}
          <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <h2 className="font-semibold text-gray-800 mb-4 pb-2 border-b">Pledged Item</h2>
            <div className="space-y-3 text-sm">
              <Row label="Item" value={loan.item_name} />
              <Row label="Gross Weight" value={fmtWt(loan.gross_weight)} />
              <Row label="Stone Weight" value={fmtWt(loan.stone_weight)} />
              <Row label="Net Weight" value={fmtWt(loan.net_weight)} bold />
              <Row label="Est. Value" value={fmt(loan.estimated_value)} />
              <Row label="Payment Mode" value={loan.payment_mode} />
            </div>
          </section>

          {/* Receive Payment */}
          {loan.status === 'ACTIVE' && (
            <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <h2 className="font-semibold text-gray-800 mb-4 pb-2 border-b">Receive Payment</h2>
              <PaymentForm loanId={loanId} maxPayable={summary.totalAmountPayable} />
            </section>
          )}

          {loan.status === 'CLOSED' && (
            <div className="bg-green-50 border border-green-200 rounded-xl p-5 text-center">
              <CheckCircle className="mx-auto text-green-600 mb-2" size={28} />
              <p className="text-green-800 font-semibold text-sm">Loan Fully Repaid</p>
              <p className="text-green-600 text-xs mt-1">No further payments required.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Row({ label, value, bold = false }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className="flex justify-between items-start">
      <span className="text-gray-500">{label}</span>
      <span className={`text-right ${bold ? 'font-semibold text-gray-900' : 'text-gray-700'}`}>{value}</span>
    </div>
  );
}
