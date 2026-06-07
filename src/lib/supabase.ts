import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder-project.supabase.co';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-key';

// Initialize Supabase Client
export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  expense_id: string;
  avatar_url?: string | null;
  created_at: string;
}

export interface Group {
  id: string;
  name: string;
  description?: string | null;
  created_by: string;
  created_at: string;
  members?: Profile[];
}

export interface GroupMember {
  id: string;
  group_id: string;
  profile_id: string;
  joined_at: string;
}

export interface Expense {
  id: string;
  group_id: string;
  title: string;
  amount: number;
  paid_by: string;
  notes?: string | null;
  receipt_url?: string | null;
  split_method: 'equal' | 'exact' | 'percentage';
  created_at: string;
  splits?: ExpenseSplit[];
  payer?: Profile;
}

export interface ExpenseSplit {
  id: string;
  expense_id: string;
  profile_id: string;
  amount: number;
  split_percentage?: number | null;
  split_share?: number | null;
  created_at: string;
  profile?: Profile;
}

export interface Debt {
  from: string; // profile_id of debtor
  fromName: string;
  to: string; // profile_id of creditor
  toName: string;
  amount: number;
}
