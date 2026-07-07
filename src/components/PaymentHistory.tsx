interface Payment {
  id: number;
  payment_date: string;
  amount_paid: number;
  interest_portion: number;
  principal_portion: number;
  voucher_no: string;
}

function fmt(n: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(n);
}

export default function PaymentHistory({ payments }: { payments: Payment[] }) {
  if (payments.length === 0) {
    return (
      <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <h2 className="font-semibold text-gray-800 mb-4 pb-2 border-b">Payment History</h2>
        <p className="text-gray-400 text-sm text-center py-6">No payments received yet.</p>
      </section>
    );
  }

  const totalPaid = payments.reduce((s, p) => s + p.amount_paid, 0);
  const totalInterest = payments.reduce((s, p) => s + p.interest_portion, 0);
  const totalPrincipal = payments.reduce((s, p) => s + p.principal_portion, 0);

  return (
    <section className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      <div className="px-6 py-4 border-b">
        <h2 className="font-semibold text-gray-800">Payment History</h2>
        <p className="text-xs text-gray-400 mt-0.5">{payments.length} payment(s)</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b text-xs">
            <tr>
              <th className="px-4 py-2 text-left font-semibold text-gray-500">Voucher</th>
              <th className="px-4 py-2 text-left font-semibold text-gray-500">Date</th>
              <th className="px-4 py-2 text-right font-semibold text-gray-500">Amount</th>
              <th className="px-4 py-2 text-right font-semibold text-gray-500">Interest</th>
              <th className="px-4 py-2 text-right font-semibold text-gray-500">Principal</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {payments.map((p) => (
              <tr key={p.id} className="hover:bg-gray-50">
                <td className="px-4 py-2.5 font-mono text-xs text-blue-700">{p.voucher_no}</td>
                <td className="px-4 py-2.5 text-gray-600">{p.payment_date}</td>
                <td className="px-4 py-2.5 text-right font-mono text-gray-800">{fmt(p.amount_paid)}</td>
                <td className="px-4 py-2.5 text-right font-mono text-orange-600">{fmt(p.interest_portion)}</td>
                <td className="px-4 py-2.5 text-right font-mono text-green-700">{fmt(p.principal_portion)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-gray-50 border-t text-xs font-semibold">
            <tr>
              <td className="px-4 py-2.5 text-gray-600 col-span-2">Totals</td>
              <td className="px-4 py-2.5"></td>
              <td className="px-4 py-2.5 text-right font-mono text-gray-900">{fmt(totalPaid)}</td>
              <td className="px-4 py-2.5 text-right font-mono text-orange-700">{fmt(totalInterest)}</td>
              <td className="px-4 py-2.5 text-right font-mono text-green-800">{fmt(totalPrincipal)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
