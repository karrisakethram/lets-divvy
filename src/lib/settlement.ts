import { Expense, Profile, Debt } from './supabase';

/**
 * Calculates net balances and generates simplified debt settlements.
 * 
 * Net balance = Amount Paid - Amount Owed
 * Members with positive balances are creditors (owed money).
 * Members with negative balances are debtors (owe money).
 */
export function calculateSettlements(
  members: Profile[],
  expenses: Expense[]
): Debt[] {
  const balances: Record<string, number> = {};

  // Initialize balances for all group members to 0
  members.forEach((m) => {
    balances[m.id] = 0;
  });

  // Calculate net balance for each member
  expenses.forEach((expense) => {
    const payerId = expense.paid_by;
    const amount = Number(expense.amount);

    // Payer gets credit for the total amount paid
    if (balances[payerId] !== undefined) {
      balances[payerId] += amount;
    }

    // Debtors get debited for their splits
    if (expense.splits && expense.splits.length > 0) {
      expense.splits.forEach((split) => {
        const profileId = split.profile_id;
        const splitAmount = Number(split.amount);
        if (balances[profileId] !== undefined) {
          balances[profileId] -= splitAmount;
        }
      });
    }
  });

  // Create list of debtors and creditors
  interface MemberBalance {
    id: string;
    name: string;
    balance: number;
  }

  let debtors: MemberBalance[] = [];
  let creditors: MemberBalance[] = [];

  members.forEach((m) => {
    const balance = balances[m.id] || 0;
    // Keep 2 decimal places to avoid floating point issues
    const roundedBalance = Math.round(balance * 100) / 100;

    if (roundedBalance < -0.01) {
      debtors.push({ id: m.id, name: m.full_name, balance: roundedBalance });
    } else if (roundedBalance > 0.01) {
      creditors.push({ id: m.id, name: m.full_name, balance: roundedBalance });
    }
  });

  const settlements: Debt[] = [];

  // Greedy settlement engine matching the largest debtor with the largest creditor
  while (debtors.length > 0 && creditors.length > 0) {
    // Sort debtors so that the one who owes the most (most negative) is at index 0
    debtors.sort((a, b) => a.balance - b.balance);
    // Sort creditors so that the one who is owed the most (most positive) is at index 0
    creditors.sort((a, b) => b.balance - a.balance);

    const debtor = debtors[0];
    const creditor = creditors[0];

    const oweAmount = -debtor.balance;
    const creditAmount = creditor.balance;

    const settledAmount = Math.min(oweAmount, creditAmount);
    const roundedSettledAmount = Math.round(settledAmount * 100) / 100;

    if (roundedSettledAmount > 0) {
      settlements.push({
        from: debtor.id,
        fromName: debtor.name,
        to: creditor.id,
        toName: creditor.name,
        amount: roundedSettledAmount,
      });

      // Update balances
      debtor.balance += roundedSettledAmount;
      creditor.balance -= roundedSettledAmount;
    }

    // Filter out settled members (accounting for minor rounding tolerances)
    debtors = debtors.filter((d) => d.balance < -0.01);
    creditors = creditors.filter((c) => c.balance > 0.01);
  }

  return settlements;
}

/**
 * Returns net balances format for UI display
 */
export function getMemberBalances(
  members: Profile[],
  expenses: Expense[]
): Record<string, number> {
  const balances: Record<string, number> = {};
  
  members.forEach((m) => {
    balances[m.id] = 0;
  });

  expenses.forEach((expense) => {
    const payerId = expense.paid_by;
    const amount = Number(expense.amount);

    if (balances[payerId] !== undefined) {
      balances[payerId] += amount;
    }

    if (expense.splits) {
      expense.splits.forEach((split) => {
        const profileId = split.profile_id;
        const splitAmount = Number(split.amount);
        if (balances[profileId] !== undefined) {
          balances[profileId] -= splitAmount;
        }
      });
    }
  });

  // Round all results
  Object.keys(balances).forEach((key) => {
    balances[key] = Math.round(balances[key] * 100) / 100;
  });

  return balances;
}
