import { calculateSettlements } from './settlement';
import { Profile, Expense } from './supabase';

const mockMembers: Profile[] = [
  { id: 'u1', full_name: 'John', email: 'john@test.com', expense_id: 'SF-111111', created_at: '' },
  { id: 'u2', full_name: 'Sam', email: 'sam@test.com', expense_id: 'SF-222222', created_at: '' },
  { id: 'u3', full_name: 'Alex', email: 'alex@test.com', expense_id: 'SF-333333', created_at: '' }
];

// John paid 1500, split equally.
// John's net balance: +1000
// Sam's net balance: -500
// Alex's net balance: -500
const mockExpenses: Expense[] = [
  {
    id: 'e1',
    group_id: 'g1',
    title: 'Dinner',
    amount: 1500,
    paid_by: 'u1',
    split_method: 'equal',
    created_at: '',
    splits: [
      { id: 's1', expense_id: 'e1', profile_id: 'u1', amount: 500, created_at: '' },
      { id: 's2', expense_id: 'e1', profile_id: 'u2', amount: 500, created_at: '' },
      { id: 's3', expense_id: 'e1', profile_id: 'u3', amount: 500, created_at: '' }
    ]
  }
];

const settlements = calculateSettlements(mockMembers, mockExpenses);

console.log('--- Let\'s Divvy Settlement Engine Test ---');
console.log('Members:', mockMembers.map(m => m.full_name).join(', '));
console.log('Expense: Dinner - 1500 paid by John, split equally');
console.log('Resulting Settlements:');
settlements.forEach((s) => {
  console.log(`- ${s.fromName} owes ${s.toName} ₹${s.amount}`);
});

const isCorrect = settlements.length === 2 &&
  settlements.some(s => s.fromName === 'Sam' && s.toName === 'John' && s.amount === 500) &&
  settlements.some(s => s.fromName === 'Alex' && s.toName === 'John' && s.amount === 500);

if (isCorrect) {
  console.log('\nResult: SUCCESS - Debt simplification matches expected outputs.');
  process.exit(0);
} else {
  console.error('\nResult: FAILURE - Output does not match expected simplified debts.');
  process.exit(1);
}
