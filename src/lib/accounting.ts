import { supabase } from './supabase';
import { generateVoucherNo } from './voucher';

interface JournalLine {
  accountCode: string;
  debit: number;
  credit: number;
}

/**
 * Create a voucher + journal entries atomically on Supabase.
 */
export async function createVoucher(
  type: 'LOAN' | 'PAYMENT',
  referenceId: number,
  voucherDate: string,
  narration: string,
  userId: string,
  lines: JournalLine[]
): Promise<number> {
  // Validate double-entry balance
  const totalDebit  = lines.reduce((s, l) => s + l.debit, 0);
  const totalCredit = lines.reduce((s, l) => s + l.credit, 0);
  if (Math.abs(totalDebit - totalCredit) > 0.01) {
    throw new Error(`Journal does not balance: DR=${totalDebit} CR=${totalCredit}`);
  }

  const voucherNo = await generateVoucherNo();

  // Create voucher
  const { data: voucher, error: vError } = await supabase
    .from('vouchers')
    .insert({
      voucher_no: voucherNo,
      voucher_date: voucherDate,
      type,
      reference_id: referenceId,
      narration,
      user_id: userId,
    })
    .select('id')
    .single();

  if (vError || !voucher) {
    throw new Error(`Failed to create voucher details: ${vError?.message || 'unknown error'}`);
  }

  const voucherId = voucher.id;

  // Insert journal entries bulk
  const journalEntries = [];
  for (const line of lines) {
    const { data: account, error: accError } = await supabase
      .from('accounts')
      .select('id')
      .eq('code', line.accountCode)
      .single();

    if (accError || !account) {
      // rollback voucher
      await supabase.from('vouchers').delete().eq('id', voucherId);
      throw new Error(`Account code ${line.accountCode} not found: ${accError?.message}`);
    }

    journalEntries.push({
      voucher_id: voucherId,
      account_id: account.id,
      debit: line.debit,
      credit: line.credit,
    });
  }

  const { error: jeError } = await supabase.from('journal_entries').insert(journalEntries);
  if (jeError) {
    // rollback voucher
    await supabase.from('vouchers').delete().eq('id', voucherId);
    throw new Error(`Failed to create journal entries: ${jeError.message}`);
  }

  return voucherId;
}
