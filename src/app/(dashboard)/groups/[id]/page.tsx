'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { supabase, Group, Profile, Expense, Debt } from '@/lib/supabase';
import { useApp } from '@/lib/context/AppContext';
import { useToast } from '@/components/ui/Toast';
import { calculateSettlements, getMemberBalances } from '@/lib/settlement';
import AddExpenseModal from '@/components/AddExpenseModal';
import { motion } from 'framer-motion';
import { 
  ArrowLeft, Users, Receipt, Calendar, CreditCard, 
  Trash2, FileText, CheckCircle2, Plus
} from 'lucide-react';

export default function GroupDetailPage() {
  const params = useParams();
  const router = useRouter();
  const groupId = params.id as string;
  const { profile, refreshGroups } = useApp();
  const { toast } = useToast();

  const [group, setGroup] = useState<Group | null>(null);
  const [loading, setLoading] = useState(true);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loadingExpenses, setLoadingExpenses] = useState(true);
  
  // Modals
  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState(false);
  const [isRecordSettlementOpen, setIsRecordSettlementOpen] = useState(false);
  const [settlementFrom, setSettlementFrom] = useState('');
  const [settlementTo, setSettlementTo] = useState('');
  const [settlementAmount, setSettlementAmount] = useState('');

  const fetchGroupDetails = useCallback(async () => {
    try {
      const { data: grpData, error: grpError } = await supabase
        .from('groups')
        .select('*')
        .eq('id', groupId)
        .single();

      if (grpError) throw grpError;

      const { data: membersRel, error: membersRelError } = await supabase
        .from('group_members')
        .select('profile_id')
        .eq('group_id', groupId);

      if (membersRelError) throw membersRelError;

      const profileIds = membersRel.map(r => r.profile_id);

      const { data: profilesData, error: profilesError } = await supabase
        .from('profiles')
        .select('*')
        .in('id', profileIds);

      if (profilesError) throw profilesError;

      setGroup({
        ...grpData,
        members: profilesData || []
      });
    } catch (err: any) {
      console.error('Error fetching group:', err);
      toast('Failed to load group circle metadata', 'error');
      router.push('/groups');
    } finally {
      setLoading(false);
    }
  }, [groupId, router, toast]);

  const fetchExpenses = useCallback(async () => {
    setLoadingExpenses(true);
    try {
      const { data: expData, error: expError } = await supabase
        .from('expenses')
        .select('*')
        .eq('group_id', groupId)
        .order('created_at', { ascending: false });

      if (expError) throw expError;

      if (!expData || expData.length === 0) {
        setExpenses([]);
        return;
      }

      const expenseIds = expData.map(e => e.id);

      const { data: splitsData, error: splitsError } = await supabase
        .from('expense_splits')
        .select('*')
        .in('expense_id', expenseIds);

      if (splitsError) throw splitsError;

      const assembled: Expense[] = expData.map((exp) => {
        const expSplits = (splitsData || []).filter(s => s.expense_id === exp.id);
        const payer = group?.members?.find(m => m.id === exp.paid_by);

        return {
          ...exp,
          splits: expSplits,
          payer
        };
      });

      setExpenses(assembled);
    } catch (err: any) {
      console.error('Error fetching expenses:', err);
      toast('Failed to load group expense timeline', 'error');
    } finally {
      setLoadingExpenses(false);
    }
  }, [groupId, group, toast]);

  useEffect(() => {
    fetchGroupDetails();
  }, [fetchGroupDetails]);

  useEffect(() => {
    if (group) {
      fetchExpenses();
    }
  }, [group, fetchExpenses]);

  const members = group?.members || [];
  const memberBalances = getMemberBalances(members, expenses);
  const settlements = calculateSettlements(members, expenses);

  const handleDeleteGroup = async () => {
    if (!group) return;
    if (!window.confirm(`Are you sure you want to delete the group "${group.name}"? This deletes all associated expenses and splits.`)) return;

    try {
      const { error } = await supabase
        .from('groups')
        .delete()
        .eq('id', groupId);

      if (error) throw error;

      toast(`Group circle "${group.name}" deleted`, 'success');
      await refreshGroups();
      router.push('/groups');
    } catch (err: any) {
      toast(err.message || 'Failed to delete group', 'error');
    }
  };

  const handleRecordSettlement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settlementFrom || !settlementTo || !settlementAmount) {
      toast('Please fill in all settlement fields', 'error');
      return;
    }
    if (settlementFrom === settlementTo) {
      toast('Sender and recipient must be different', 'error');
      return;
    }
    const amountVal = Number(settlementAmount);
    if (isNaN(amountVal) || amountVal <= 0) {
      toast('Enter a valid positive amount', 'error');
      return;
    }

    try {
      const fromMember = members.find(m => m.id === settlementFrom);
      const toMember = members.find(m => m.id === settlementTo);

      const title = `Settlement: ${fromMember?.full_name} paid ${toMember?.full_name}`;
      
      const { data: expenseData, error: expenseError } = await supabase
        .from('expenses')
        .insert({
          group_id: groupId,
          title,
          amount: amountVal,
          paid_by: settlementFrom,
          split_method: 'exact',
          notes: 'Automated settlement transaction log'
        })
        .select()
        .single();

      if (expenseError) throw expenseError;

      const { error: splitError } = await supabase
        .from('expense_splits')
        .insert({
          expense_id: expenseData.id,
          profile_id: settlementTo,
          amount: amountVal,
          split_share: amountVal
        });

      if (splitError) throw splitError;

      toast('Settlement recorded successfully!', 'success');
      setIsRecordSettlementOpen(false);
      setSettlementAmount('');
      fetchExpenses();
    } catch (err: any) {
      console.error('Error logging settlement:', err);
      toast('Failed to record settlement', 'error');
    }
  };

  if (loading) {
    return (
      <div className="h-64 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-purple-500"></div>
      </div>
    );
  }

  if (!group) return null;

  const isCreator = profile?.id === group.created_by;

  return (
    <div className="space-y-8 select-none">
      {/* Header Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/5">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push('/groups')}
            className="p-2 cursor-pointer rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-gray-300 transition-all active:scale-95"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <span className="text-xs font-mono text-cyan-400">Active Circle Deck</span>
            <h2 className="text-2xl font-bold text-white tracking-tight">🚀 {group.name}</h2>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {isCreator && (
            <button
              onClick={handleDeleteGroup}
              className="p-2.5 cursor-pointer rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 hover:text-red-300 hover:bg-red-500/20 transition-all active:scale-95 flex items-center gap-1.5 text-xs font-medium"
              title="Delete Circle"
            >
              <Trash2 className="w-4 h-4" />
              Delete Circle
            </button>
          )}
          <button
            onClick={() => setIsAddExpenseOpen(true)}
            className="bg-gradient-to-r from-[#7C3AED] to-[#3B82F6] cursor-pointer hover:opacity-90 text-white text-xs font-medium px-4 py-2.5 rounded-xl transition-all flex items-center gap-1.5 shadow-lg shadow-purple-900/20"
          >
            <Plus className="w-4 h-4" />
            Add Bill
          </button>
        </div>
      </div>

      {group.description && (
        <p className="text-sm text-gray-400 max-w-2xl bg-white/[0.02] border border-white/5 p-4 rounded-2xl">
          {group.description}
        </p>
      )}

      {/* Main Framework Roster Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* left column: Pool Members */}
        <div className="space-y-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
            <Users className="w-4 h-4 text-purple-400" />
            Pool Members
          </h3>

          <div className="space-y-2">
            {members.map((m) => {
              const bal = memberBalances[m.id] ?? 0;
              return (
                <div
                  key={m.id}
                  className="flex items-center justify-between p-3.5 rounded-xl bg-white/5 border border-white/5"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 bg-purple-500 rounded-lg text-xs font-bold flex items-center justify-center text-white">
                      {m.full_name[0].toUpperCase()}
                    </div>
                    <div>
                      <span className="text-xs font-medium text-white block">
                        {m.id === profile?.id ? `${m.full_name} (You)` : m.full_name}
                      </span>
                      <span className="text-[10px] font-mono text-gray-500 block">
                        {m.expense_id}
                      </span>
                    </div>
                  </div>

                  <div>
                    {bal > 0.01 ? (
                      <span className="text-xs font-semibold text-emerald-400">
                        +₹{bal.toFixed(2)}
                      </span>
                    ) : bal < -0.01 ? (
                      <span className="text-xs font-semibold text-red-400">
                        -₹{Math.abs(bal).toFixed(2)}
                      </span>
                    ) : (
                      <span className="text-xs font-medium text-gray-500">Settled</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* right 2 columns: Settlements and Ledger Timeline */}
        <div className="lg:col-span-2 space-y-8">
          
          {/* Active In-Group Settlement Engine */}
          <div className="glass-card rounded-2xl p-6 border-purple-500/20 bg-gradient-to-br from-purple-950/5 to-transparent space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-purple-300 flex items-center gap-1.5">
                <CreditCard className="w-4 h-4 text-purple-400" />
                Simplified Debt Settlements
              </h3>
              {settlements.length > 0 && (
                <button
                  onClick={() => setIsRecordSettlementOpen(!isRecordSettlementOpen)}
                  className="text-[10px] font-semibold text-cyan-400 hover:text-cyan-300 cursor-pointer underline decoration-cyan-500/30"
                >
                  Record Settlement
                </button>
              )}
            </div>

            {/* Inline Settlement record form */}
            {isRecordSettlementOpen && (
              <form onSubmit={handleRecordSettlement} className="bg-white/5 border border-white/10 rounded-2xl p-4 space-y-4">
                <h4 className="text-xs font-semibold text-white">Record Settlement Transaction</h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[10px] uppercase text-gray-400 mb-1">Sender</label>
                    <select
                      value={settlementFrom}
                      onChange={(e) => setSettlementFrom(e.target.value)}
                      className="glass-input w-full px-2.5 py-2 rounded-xl text-xs bg-[#0B0F19]"
                    >
                      <option value="">Select Payer</option>
                      {members.map(m => (
                        <option key={m.id} value={m.id} className="bg-[#0B0F19]">
                          {m.full_name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase text-gray-400 mb-1">Recipient</label>
                    <select
                      value={settlementTo}
                      onChange={(e) => setSettlementTo(e.target.value)}
                      className="glass-input w-full px-2.5 py-2 rounded-xl text-xs bg-[#0B0F19]"
                    >
                      <option value="">Select Recipient</option>
                      {members.map(m => (
                        <option key={m.id} value={m.id} className="bg-[#0B0F19]">
                          {m.full_name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase text-gray-400 mb-1">Amount (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="0.00"
                      value={settlementAmount}
                      onChange={(e) => setSettlementAmount(e.target.value)}
                      className="glass-input w-full px-2.5 py-2 rounded-xl text-xs"
                    />
                  </div>
                </div>
                <div className="flex gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => setIsRecordSettlementOpen(false)}
                    className="px-3 py-1.5 rounded-lg border border-white/10 text-gray-400 hover:text-white text-[10px] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-purple-600 text-white text-[10px] font-semibold cursor-pointer hover:bg-purple-500"
                  >
                    Save Settlement
                  </button>
                </div>
              </form>
            )}

            {settlements.length > 0 ? (
              <div className="space-y-2.5">
                {settlements.map((s, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 bg-white/5 rounded-xl border border-white/5 text-sm flex items-center justify-between"
                  >
                    <div className="text-gray-300 text-xs">
                      <strong className="text-white font-medium">{s.fromName}</strong> owes{' '}
                      <strong className="text-white font-medium">{s.toName}</strong>
                    </div>
                    <span className="text-xs font-mono text-cyan-300 font-bold bg-cyan-950/20 border border-cyan-500/20 px-2.5 py-1 rounded-lg">
                      ₹{s.amount.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-2 p-4 bg-emerald-950/10 border border-emerald-500/20 rounded-xl">
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                <p className="text-xs text-emerald-400 font-medium">All balances settled! No outstanding transactions.</p>
              </div>
            )}
          </div>

          {/* Group Expenses ledger history */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
              <Receipt className="w-4 h-4 text-purple-400" />
              Circle Ledger Activity
            </h3>

            {loadingExpenses ? (
              <div className="space-y-2">
                {[1, 2].map((i) => (
                  <div key={i} className="h-16 w-full bg-white/5 animate-pulse rounded-2xl"></div>
                ))}
              </div>
            ) : expenses.length > 0 ? (
              <div className="glass-card rounded-2xl divide-y divide-white/5 overflow-hidden">
                {expenses.map((exp) => {
                  const dateStr = new Date(exp.created_at).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric'
                  });

                  const isPayer = exp.paid_by === profile?.id;
                  const splitRecord = exp.splits?.find(s => s.profile_id === profile?.id);
                  const isParticipant = !!splitRecord;

                  return (
                    <div
                      key={exp.id}
                      className="p-4 sm:p-5 flex items-center justify-between hover:bg-white/[0.02] transition-all group"
                    >
                      <div className="flex items-center gap-3.5 truncate mr-2">
                        <div className="h-10 w-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-lg flex-shrink-0">
                          {exp.title.toLowerCase().includes('dinner') || exp.title.toLowerCase().includes('food') ? '🍔' : 
                           exp.title.toLowerCase().includes('trip') || exp.title.toLowerCase().includes('flight') ? '✈️' : 
                           exp.title.toLowerCase().includes('settle') ? '🤝' : '⚡'}
                        </div>
                        <div className="truncate">
                          <span className="block text-sm font-semibold text-white truncate max-w-[220px] sm:max-w-md">
                            {exp.title}
                          </span>
                          <span className="block text-[10px] text-gray-400 flex items-center gap-1 mt-0.5">
                            <span className="text-gray-300 font-medium">
                              {isPayer ? 'You' : exp.payer?.full_name || 'Member'}
                            </span>{' '}
                            paid <span className="font-mono text-white">₹{Number(exp.amount).toFixed(2)}</span>
                            <span className="mx-1 text-gray-600">•</span>
                            <Calendar className="w-3 h-3 text-gray-500" />
                            {dateStr}
                          </span>
                        </div>
                      </div>

                      <div className="text-right flex-shrink-0 flex items-center gap-4">
                        <div>
                          {isPayer ? (
                            <>
                              <span className="block text-xs font-bold text-emerald-400">
                                +₹{(Number(exp.amount) - (splitRecord?.amount || 0)).toFixed(2)}
                              </span>
                              <span className="block text-[9px] text-gray-500">You lent</span>
                            </>
                          ) : isParticipant ? (
                            <>
                              <span className="block text-xs font-bold text-red-400">
                                -₹{Number(splitRecord?.amount).toFixed(2)}
                              </span>
                              <span className="block text-[9px] text-gray-500">You owe</span>
                            </>
                          ) : (
                            <>
                              <span className="block text-xs font-semibold text-gray-500">
                                ₹0.00
                              </span>
                              <span className="block text-[9px] text-gray-500">Not split</span>
                            </>
                          )}
                        </div>

                        {exp.receipt_url && (
                          <a
                            href={exp.receipt_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-2 bg-white/5 border border-white/10 hover:bg-white/10 text-gray-300 hover:text-white rounded-lg transition-colors cursor-pointer"
                            title="Open Invoice/Receipt File"
                          >
                            <FileText className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="glass-card rounded-2xl p-8 text-center space-y-3">
                <p className="text-xs text-gray-400 italic">No ledger activity recorded inside this circle yet.</p>
                <button
                  onClick={() => setIsAddExpenseOpen(true)}
                  className="mx-auto cursor-pointer border border-purple-500/30 bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 text-[10px] font-semibold px-3 py-1.5 rounded-lg transition-all"
                >
                  Create First Bill
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <AddExpenseModal
        isOpen={isAddExpenseOpen}
        onClose={() => setIsAddExpenseOpen(false)}
        groupId={groupId}
        members={members}
        onExpenseAdded={fetchExpenses}
      />
    </div>
  );
}
