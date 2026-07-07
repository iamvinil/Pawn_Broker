import { supabase } from './supabase';

/**
 * Generate next voucher number in format PB-YYYY-NNNN
 */
export async function generateVoucherNo(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `PB-${year}-`;

  const { data, error } = await supabase
    .from('vouchers')
    .select('voucher_no')
    .like('voucher_no', `${prefix}%`)
    .order('id', { ascending: false })
    .limit(1);

  let seq = 1;
  if (!error && data && data.length > 0) {
    const parts = data[0].voucher_no.split('-');
    seq = parseInt(parts[parts.length - 1], 10) + 1;
  }

  return `${prefix}${String(seq).padStart(4, '0')}`;
}
