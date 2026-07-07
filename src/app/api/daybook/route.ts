import { NextRequest } from 'next/server';
import { supabase } from '@/lib/supabase';
import { auth } from '@clerk/nextjs/server';

// GET /api/daybook?from=YYYY-MM-DD&to=YYYY-MM-DD
export async function GET(req: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return Response.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const from = searchParams.get('from');
    const to   = searchParams.get('to');

    // Fetch journal entries with nested vouchers and accounts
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

    const { data: entries, error } = await query as any;

    if (error) {
      return Response.json({ success: false, error: error.message }, { status: 500 });
    }

    // Map and sort in Javascript
    const formattedEntries = entries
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
      .sort((a: any, b: any) => {
        const dateDiff = new Date(a.date).getTime() - new Date(b.date).getTime();
        if (dateDiff !== 0) return dateDiff;
        return a.id - b.id;
      });

    const totals = formattedEntries.reduce(
      (acc: { debit: number; credit: number }, e: any) => ({
        debit: acc.debit + e.debit,
        credit: acc.credit + e.credit,
      }),
      { debit: 0, credit: 0 }
    );

    return Response.json({ success: true, data: formattedEntries, totals });
  } catch (err: unknown) {
    return Response.json({ success: false, error: (err as Error).message }, { status: 500 });
  }
}
