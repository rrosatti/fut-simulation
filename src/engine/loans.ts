import type { FinancialLoan } from "../types";

export const LOAN_INTEREST_RATE = 5;

export function calculateWeeklyPayment(
  principal: number,
  termWeeks: number,
  interestRatePercent: number,
): number {
  const weeklyRate = interestRatePercent / 100 / 52;
  const totalRepayment = principal * (1 + weeklyRate * termWeeks);
  return Math.round((totalRepayment / termWeeks) * 100) / 100;
}

export function nextPaymentDate(currentDate: string): string {
  const now = new Date(currentDate);
  now.setDate(now.getDate() + 7);
  return now.toISOString();
}

export function createLoan(
  amount: number,
  termWeeks: number,
  interestRatePercent: number,
  currentDate: string,
): FinancialLoan {
  const weeklyPayment = calculateWeeklyPayment(
    amount,
    termWeeks,
    interestRatePercent,
  );
  const totalRepayment = weeklyPayment * termWeeks;
  return {
    id: `loan-${Date.now()}-${Math.round(totalRepayment * 100)}`,
    amount,
    interestRate: interestRatePercent,
    termWeeks,
    remainingWeeks: termWeeks,
    weeklyPayment,
    remainingBalance: totalRepayment,
    nextDueDate: nextPaymentDate(currentDate),
  };
}

export function applyLoanRepayment(
  loan: FinancialLoan,
  amount: number,
): { loan?: FinancialLoan; repayment: number } {
  const repayment = Math.min(amount, loan.remainingBalance);
  const remainingBalance =
    Math.round((loan.remainingBalance - repayment) * 100) / 100;
  if (remainingBalance <= 0) return { repayment };
  return {
    repayment,
    loan: {
      ...loan,
      remainingBalance,
      remainingWeeks: Math.max(0, loan.remainingWeeks - 1),
    },
  };
}
