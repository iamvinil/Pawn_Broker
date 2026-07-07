import { NextRequest } from 'next/server';
import { supabase } from '@/lib/supabase';
import { getLoanSummary, allocatePayment } from '@/lib/interest';
import { createVoucher } from '@/lib/accounting';
import { ReceivePaymentSchema } from '@/lib/validations';
import { auth } from '@clerk/nextjs/server';

// GET /api/loans/[id]/payments
export async function GET(_req: NextRequest, ctx: RouteContext<'/api/loans/[id]/payments'>) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return Response.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await ctx.params;
    const loanId = parseInt(id, 10);

    // Verify loan ownership first
    const { data: loan, error: loanErr } = await supabase
      .from('loans')
      .select('id')
      .eq('id', loanId)
      .eq('user_id', userId)
      .maybeSingle();

    if (loanErr || !loan) {
      return Response.json({ success: false, error: 'Loan not found or access denied' }, { status: 404 });
    }

    const { data: payments, error } = await supabase
      .from('payments')
      .select(`
        id, payment_date, amount_paid, interest_portion, principal_portion, voucher_id, created_at,
        vouchers ( voucher_no )
      `)
      .eq('loan_id', loanId)
      .order('payment_date', { ascending: true })
      .order('id', { ascending: true }) as any;

    if (error) {
      return Response.json({ success: false, error: error.message }, { status: 500 });
    }

    const formattedPayments = payments.map((p: any) => ({
      id: p.id,
      payment_date: p.payment_date,
      amount_paid: Number(p.amount_paid),
      interest_portion: Number(p.interest_portion),
      principal_portion: Number(p.principal_portion),
      voucher_no: p.vouchers?.voucher_no || '—',
    }));

    return Response.json({ success: true, data: formattedPayments });
  } catch (err: unknown) {
    return Response.json({ success: false, error: (err as Error).message }, { status: 500 });
  }
}

// POST /api/loans/[id]/payments
export async function POST(req: NextRequest, ctx: RouteContext<'/api/loans/[id]/payments'>) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return Response.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await ctx.params;
    const loanId = parseInt(id, 10);

    const body = await req.json();
    const parsed = ReceivePaymentSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json({ success: false, error: parsed.error.flatten() }, { status: 400 });
    }

    const d = parsed.data;

    // Verify loan exists and belongs to user
    const { data: loan, error: loanErr } = await supabase
      .from('loans')
      .select('id, status, customer_id')
      .eq('id', loanId)
      .eq('user_id', userId)
      .maybeSingle();

    if (loanErr || !loan) {
      return Response.json({ success: false, error: 'Loan not found or access denied' }, { status: 404 });
    }

    if (loan.status === 'CLOSED') {
      return Response.json({ success: false, error: 'Loan is already closed' }, { status: 400 });
    }

    const summary = await getLoanSummary(loanId);
    const { interestPortion, principalPortion } = allocatePayment(
      d.amountPaid,
      summary.interestTillDate,
      summary.balancePrincipal
    );

    // Get customer details
    const { data: customer } = await supabase
      .from('customers')
      .select('name')
      .eq('id', loan.customer_id)
      .single();

    const customerName = customer?.name || 'Customer';

    // Create Voucher & Journal entries
    const cashAccount = d.paymentMode === 'Cash' ? '1001' : '1002';
    const lines = [
      { accountCode: cashAccount, debit: d.amountPaid, credit: 0 },
    ];
    if (interestPortion > 0) {
      lines.push({ accountCode: '4001', debit: 0, credit: interestPortion });
    }
    if (principalPortion > 0) {
      lines.push({ accountCode: '1003', debit: 0, credit: principalPortion });
    }

    // Insert voucher
    let voucherId: number;
    try {
      voucherId = await createVoucher(
        'PAYMENT',
        loanId,
        d.paymentDate,
        `Payment received from ${customerName}`,
        userId,
        lines
      );
    } catch (acctErr) {
      return Response.json({ success: false, error: `Accounting entry failed: ${(acctErr as Error).message}` }, { status: 500 });
    }

    // Insert payment record
    const { data: payment, error: payError } = await supabase
      .from('payments')
      .insert({
        loan_id: loanId,
        payment_date: d.paymentDate,
        amount_paid: d.amountPaid,
        interest_portion: interestPortion,
        principal_portion: principalPortion,
        voucher_id: voucherId,
      })
      .select('id')
      .single();

    if (payError || !payment) {
      // rollback voucher
      await supabase.from('vouchers').delete().eq('id', voucherId);
      return Response.json({ success: false, error: `Payment creation failed: ${payError?.message}` }, { status: 500 });
    }

    // Close the loan if fully paid
    const newBalancePrincipal = summary.balancePrincipal - principalPortion;
    if (newBalancePrincipal <= 0.01) {
      const { error: updateErr } = await supabase
        .from('loans')
        .update({ status: 'CLOSED' })
        .eq('id', loanId);
      if (updateErr) {
        console.error('Failed to close loan:', updateErr.message);
      }
    }

    return Response.json({
      success: true,
      data: {
        paymentId: payment.id,
        interestPortion,
        principalPortion,
        voucherId,
      },
    }, { status: 201 });
  } catch (err: unknown) {
    return Response.json({ success: false, error: (err as Error).message }, { status: 400 });
  }
}
