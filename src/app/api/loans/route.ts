import { NextRequest } from 'next/server';
import { supabase } from '@/lib/supabase';
import { createVoucher } from '@/lib/accounting';
import { CreateLoanSchema } from '@/lib/validations';
import { auth } from '@clerk/nextjs/server';

// GET /api/loans – list all loans (filtered by Clerk user_id)
export async function GET() {
  try {
    const { userId } = await auth();
    if (!userId) {
      return Response.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    // Join customers, pledged_items on Supabase (vouchers fetched separately - no FK)
    const { data: loans, error } = await supabase
      .from('loans')
      .select(`
        id, loan_date, loan_amount, interest_rate_per_month, payment_mode, status, created_at,
        customers ( id, name, phone ),
        pledged_items ( item_name, net_weight, estimated_value )
      `)
      .eq('user_id', userId)
      .order('id', { ascending: false });

    if (error) {
      return Response.json({ success: false, error: error.message }, { status: 500 });
    }

    // Fetch LOAN voucher numbers separately (reference_id = loan id, type = LOAN)
    const loanIds = loans.map((l: any) => l.id);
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

    // Map database structures to flatter frontend format
    const formattedLoans = loans.map((l: any) => ({
      id: l.id,
      loan_date: l.loan_date,
      loan_amount: Number(l.loan_amount),
      interest_rate_per_month: Number(l.interest_rate_per_month),
      payment_mode: l.payment_mode,
      status: l.status,
      created_at: l.created_at,
      customer_name: l.customers?.name || '',
      customer_phone: l.customers?.phone || '',
      item_name: l.pledged_items?.item_name || '',
      net_weight: Number(l.pledged_items?.net_weight || 0),
      estimated_value: Number(l.pledged_items?.estimated_value || 0),
      voucher_no: voucherMap[l.id] || '—',
    }));

    return Response.json({ success: true, data: formattedLoans });
  } catch (err: unknown) {
    return Response.json({ success: false, error: (err as Error).message }, { status: 500 });
  }
}

// POST /api/loans – create a new loan
export async function POST(req: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return Response.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const parsed = CreateLoanSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json({ success: false, error: parsed.error.flatten() }, { status: 400 });
    }

    const d = parsed.data;

    // Check if customer already exists, otherwise create
    let customerId: number;
    const { data: existingCustomer } = await supabase
      .from('customers')
      .select('id')
      .eq('name', d.customerName)
      .maybeSingle();

    if (existingCustomer) {
      customerId = existingCustomer.id;
    } else {
      const { data: newCustomer, error: custError } = await supabase
        .from('customers')
        .insert({ name: d.customerName, phone: d.customerPhone || null })
        .select('id')
        .single();

      if (custError || !newCustomer) {
        return Response.json({ success: false, error: `Customer creation failed: ${custError?.message}` }, { status: 500 });
      }
      customerId = newCustomer.id;
    }

    // Create loan
    const { data: loan, error: loanError } = await supabase
      .from('loans')
      .insert({
        customer_id: customerId,
        loan_date: d.loanDate,
        loan_amount: d.loanAmount,
        interest_rate_per_month: d.interestRatePerMonth,
        payment_mode: d.paymentMode,
        user_id: userId,
      })
      .select('id')
      .single();

    if (loanError || !loan) {
      return Response.json({ success: false, error: `Loan creation failed: ${loanError?.message}` }, { status: 500 });
    }
    const loanId = loan.id;

    // Create pledged item
    const netWeight = Math.round((d.grossWeight - d.stoneWeight) * 1000) / 1000;
    const { error: piError } = await supabase
      .from('pledged_items')
      .insert({
        loan_id: loanId,
        item_name: d.itemName,
        gross_weight: d.grossWeight,
        stone_weight: d.stoneWeight,
        net_weight: netWeight,
        estimated_value: d.estimatedValue,
      });

    if (piError) {
      // rollback loan
      await supabase.from('loans').delete().eq('id', loanId);
      return Response.json({ success: false, error: `Pledged item creation failed: ${piError.message}` }, { status: 500 });
    }

    // Create accounting voucher
    const cashAccount = d.paymentMode === 'Cash' ? '1001' : '1002';
    try {
      await createVoucher(
        'LOAN',
        loanId,
        d.loanDate,
        `Loan issued to ${d.customerName} against ${d.itemName}`,
        userId,
        [
          { accountCode: '1003', debit: d.loanAmount, credit: 0 },
          { accountCode: cashAccount, debit: 0, credit: d.loanAmount },
        ]
      );
    } catch (journalErr) {
      // clean up
      await supabase.from('loans').delete().eq('id', loanId);
      return Response.json({ success: false, error: `Accounting entry failed: ${(journalErr as Error).message}` }, { status: 500 });
    }

    return Response.json({ success: true, data: { loanId } }, { status: 201 });
  } catch (err: unknown) {
    return Response.json({ success: false, error: (err as Error).message }, { status: 500 });
  }
}
