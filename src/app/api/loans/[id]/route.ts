import { NextRequest } from 'next/server';
import { supabase } from '@/lib/supabase';
import { getLoanSummary } from '@/lib/interest';
import { auth } from '@clerk/nextjs/server';

// GET /api/loans/[id] – full loan detail
export async function GET(_req: NextRequest, ctx: RouteContext<'/api/loans/[id]'>) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return Response.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await ctx.params;
    const loanId = parseInt(id, 10);

    // Fetch loan (no voucher join — vouchers.reference_id has no FK to loans)
    const { data: loan, error } = await supabase
      .from('loans')
      .select(`
        id, loan_date, loan_amount, interest_rate_per_month, payment_mode, status, created_at,
        customers ( name, phone ),
        pledged_items ( item_name, gross_weight, stone_weight, net_weight, estimated_value )
      `)
      .eq('id', loanId)
      .eq('user_id', userId)
      .single() as any;

    if (error || !loan) {
      return Response.json({ success: false, error: 'Loan not found' }, { status: 404 });
    }

    // Fetch voucher number separately
    const { data: loanVoucherData } = await supabase
      .from('vouchers')
      .select('voucher_no')
      .eq('type', 'LOAN')
      .eq('reference_id', loanId)
      .maybeSingle();

    const formattedLoan = {
      id: loan.id,
      loan_date: loan.loan_date,
      loan_amount: Number(loan.loan_amount),
      interest_rate_per_month: Number(loan.interest_rate_per_month),
      payment_mode: loan.payment_mode,
      status: loan.status,
      created_at: loan.created_at,
      customer_name: loan.customers?.name || '',
      customer_phone: loan.customers?.phone || '',
      item_name: loan.pledged_items?.item_name || '',
      gross_weight: Number(loan.pledged_items?.gross_weight || 0),
      stone_weight: Number(loan.pledged_items?.stone_weight || 0),
      net_weight: Number(loan.pledged_items?.net_weight || 0),
      estimated_value: Number(loan.pledged_items?.estimated_value || 0),
      voucher_no: loanVoucherData?.voucher_no || '—',
    };

    const summary = await getLoanSummary(loanId);

    return Response.json({ success: true, data: { loan: formattedLoan, summary } });
  } catch (err: unknown) {
    return Response.json({ success: false, error: (err as Error).message }, { status: 500 });
  }
}
