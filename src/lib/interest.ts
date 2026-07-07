import { supabase } from './supabase';

/**
 * Calculate accrued interest on a loan from loan_date up to today.
 * Formula: Simple Interest = Principal × (rate/100) × (days/30)
 */
export function calcAccruedInterest(
  loanAmount: number,
  interestRatePerMonth: number,
  loanDate: string,
  asOfDate?: string
): number {
  const start = new Date(loanDate);
  const end = asOfDate ? new Date(asOfDate) : new Date();
  const days = Math.max(0, Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
  return loanAmount * (interestRatePerMonth / 100) * (days / 30);
}

export interface LoanSummary {
  loanAmount: number;
  interestRatePerMonth: number;
  loanDate: string;
  totalInterestAccrued: number;
  totalPrincipalPaid: number;
  totalInterestPaid: number;
  balancePrincipal: number;
  interestTillDate: number;  // outstanding (unpaid) interest
  totalAmountPayable: number; // balance principal + outstanding interest
}

export async function getLoanSummary(loanId: number): Promise<LoanSummary> {
  const { data: loan, error: loanErr } = await supabase
    .from('loans')
    .select('loan_amount, interest_rate_per_month, loan_date')
    .eq('id', loanId)
    .single();

  if (loanErr || !loan) {
    throw new Error(`Loan ${loanId} not found: ${loanErr?.message || ''}`);
  }

  const { data: paymentsData, error: payErr } = await supabase
    .from('payments')
    .select('principal_portion, interest_portion')
    .eq('loan_id', loanId);

  if (payErr) {
    throw new Error(`Error fetching payments: ${payErr.message}`);
  }

  let totalPrincipal = 0;
  let totalInterest = 0;
  if (paymentsData) {
    for (const p of paymentsData) {
      totalPrincipal += Number(p.principal_portion || 0);
      totalInterest += Number(p.interest_portion || 0);
    }
  }

  const balancePrincipal = Number(loan.loan_amount) - totalPrincipal;
  const totalInterestAccrued = calcAccruedInterest(
    Number(loan.loan_amount),
    Number(loan.interest_rate_per_month),
    loan.loan_date
  );
  const interestTillDate = Math.max(0, totalInterestAccrued - totalInterest);

  return {
    loanAmount: Number(loan.loan_amount),
    interestRatePerMonth: Number(loan.interest_rate_per_month),
    loanDate: loan.loan_date,
    totalInterestAccrued,
    totalPrincipalPaid: totalPrincipal,
    totalInterestPaid: totalInterest,
    balancePrincipal,
    interestTillDate,
    totalAmountPayable: balancePrincipal + interestTillDate,
  };
}

/**
 * Allocate a payment: interest-first, then principal.
 * Returns { interestPortion, principalPortion } and throws if overpayment.
 */
export function allocatePayment(
  amountPaid: number,
  interestDue: number,
  balancePrincipal: number
): { interestPortion: number; principalPortion: number } {
  if (amountPaid <= 0) throw new Error('Payment amount must be positive');

  const maxPayable = interestDue + balancePrincipal;
  if (amountPaid > maxPayable + 0.001) {
    throw new Error(`Payment exceeds total amount payable (₹${maxPayable.toFixed(2)})`);
  }

  const interestPortion = Math.min(amountPaid, interestDue);
  const principalPortion = Math.min(amountPaid - interestPortion, balancePrincipal);

  return { interestPortion, principalPortion };
}
