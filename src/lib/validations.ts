import { z } from 'zod';

export const CreateLoanSchema = z.object({
  customerName: z.string().min(1, 'Customer name is required'),
  customerPhone: z.string().optional(),
  loanDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format'),
  loanAmount: z.number().positive('Loan amount must be positive'),
  interestRatePerMonth: z.number().min(0).max(100, 'Interest rate must be between 0-100%'),
  paymentMode: z.enum(['Cash', 'Bank']),
  itemName: z.string().min(1, 'Item name is required'),
  grossWeight: z.number().positive('Gross weight must be positive'),
  stoneWeight: z.number().min(0, 'Stone weight cannot be negative'),
  estimatedValue: z.number().positive('Estimated value must be positive'),
}).refine(
  (d) => d.stoneWeight < d.grossWeight,
  { message: 'Stone weight must be less than gross weight', path: ['stoneWeight'] }
);

export const ReceivePaymentSchema = z.object({
  paymentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format'),
  amountPaid: z.number().positive('Payment amount must be positive'),
  paymentMode: z.enum(['Cash', 'Bank']),
});

export type CreateLoanInput = z.infer<typeof CreateLoanSchema>;
export type ReceivePaymentInput = z.infer<typeof ReceivePaymentSchema>;
