'use client';

import React, { useState, useEffect } from 'react';
import { useApp } from '@/lib/context/AppContext';
import { supabase, Expense, Profile } from '@/lib/supabase';
import { useToast } from '@/components/ui/Toast';
import AddExpenseModal from '@/components/AddExpenseModal';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { 
  TrendingUp, TrendingDown, Plus, 
  ArrowRight, Users, Calendar, FileText, X 
} from 'lucide-react';

export default function Dashboard() {
  const { profile, groups } = useApp();
  const { toast } = useToast();

  const [loadingStats, setLoadingStats] = useState(true);
  const [totalOwed, setTotalOwed] = useState(0); 
  const [totalOwing, setTotalOwing] = useState(0); 
  const [recentExpenses, setRecentExpenses] = useState<Expense[]>([]);
  
  // Modals & Selectors
  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [activeGroupMembers, setActiveGroupMembers] = useState<Profile[]>([]);
  const [launchActualExpenseModal, setLaunchActualExpenseModal] = useState(false);

  const fetchDashboardData = React.useCallback(async () => {
    if (!profile || !groups || groups.length === 0) {
      setTotalOwed(0);
      setTotalOwing(0);
      setRecentExpenses([]);
      setLoadingStats(false);
      return;
    }

    setLoadingStats(true);
    try {
      const groupIds = groups.map((g) => g.id);

      // 1. Fetch all expenses for all groups
      const { data: allExpenses, error: expError } = await supabase
        .from('expenses')
        .select('*')
        .in('group_id', groupIds)
        .order('created_at', { ascending: false });

      if (expError) throw expError;

      if (!allExpenses || allExpenses.length === 0) {
        setTotalOwed(0);
        setTotalOwing(0);
        setRecentExpenses([]);
        return;
      }

      const expenseIds = allExpenses.map(e => e.id);

      // 2. Fetch splits for these expenses
      const { data: allSplits, error: splitsError } = await supabase
        .from('expense_splits')
        .select('*')
        .in('expense_id', expenseIds);

      if (splitsError) throw splitsError;

      // Calculate stats
      let owedSum = 0; 
      let owingSum = 0; 

      allExpenses.forEach((exp) => {
        const expSplits = (allSplits || []).filter(s => s.expense_id === exp.id);
        const userSplit = expSplits.find(s => s.profile_id === profile.id);

        if (exp.paid_by === profile.id) {
          const otherSplitsSum = expSplits
            .filter(s => s.profile_id !== profile.id)
            .reduce((sum, s) => sum + Number(s.amount), 0);
          owedSum += otherSplitsSum;
        } else if (userSplit) {
          owingSum += Number(userSplit.amount);
        }
      });

      setTotalOwed(Math.round(owedSum * 100) / 100);
      setTotalOwing(Math.round(owingSum * 100) / 100);

      // 3. Take the 5 most recent expenses and attach profile details
      const slicedExpenses = allExpenses.slice(0, 5);
      const assembledExpenses: Expense[] = slicedExpenses.map((exp) => {
        const expSplits = (allSplits || []).filter(s => s.expense_id === exp.id);
        const payerGroup = groups.find(g => g.id === exp.group_id);
        const payer = payerGroup?.members?.find(m => m.id === exp.paid_by);

        return {
          ...exp,
          splits: expSplits,
          payer
        };
      });

      setRecentExpenses(assembledExpenses);
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
      toast('Failed to load dashboard statistics', 'error');
    } finally {
      setLoadingStats(false);
    }
  }, [profile, groups, toast]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const handleOpenAddExpense = () => {
    if (groups.length === 0) {
      toast('Please create a group circle first', 'info');
      return;
    }
    const defaultGroup = groups[0];
    setSelectedGroupId(defaultGroup.id);
    setActiveGroupMembers(defaultGroup.members || []);
    setIsAddExpenseOpen(true);
  };

  const handleGroupSelectChange = (grpId: string) => {
    const selected = groups.find(g => g.id === grpId);
    if (selected) {
      setSelectedGroupId(selected.id);
      setActiveGroupMembers(selected.members || []);
    }
  };

  const netBalance = totalOwed - totalOwing;

  return (
    <div className="space-y-8 select-none">
      {/* Dashboard Top bar */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-semibold text-white tracking-tight">
            Welcome, {profile?.full_name || 'User'}
          </h2>
          <p className="text-xs text-gray-400 mt-1">
            Real-time dynamic breakdown of your shared balances.
          </p>
        </div>
        
        <div className="flex gap-3">
          <Link
            href="/groups"
            className="glass-card hover:bg-white/10 text-white text-xs font-medium px-4 py-2.5 rounded-xl transition-all hidden sm:inline-flex items-center"
          >
            Create Group Circle
          </Link>
          <button
            onClick={handleOpenAddExpense}
            className="bg-gradient-to-r from-[#7C3AED] to-[#3B82F6] cursor-pointer hover:opacity-90 text-white text-xs font-medium px-4 py-2.5 rounded-xl transition-all flex items-center gap-1.5 shadow-lg shadow-purple-900/20"
          >
            <Plus className="w-4 h-4" />
            Add Expense
          </button>
        </div>
      </div>

      {/* METRIC CARDS TRACKING CORE DATA */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="glass-card p-6 rounded-2xl relative overflow-hidden group hover:border-red-500/30 transition-all duration-300 bg-gradient-to-br from-white/[0.01] to-transparent">
          <div className="absolute -right-4 -top-4 w-24 h-24 bg-red-500/10 blur-2xl rounded-full"></div>
          <span className="text-xs font-medium text-gray-400 uppercase tracking-wider block">You Owe</span>
          {loadingStats ? (
            <div className="h-8 w-28 bg-white/5 animate-pulse rounded mt-2"></div>
          ) : (
            <h3 className="text-3xl font-bold text-red-400 mt-2">₹{totalOwing.toFixed(2)}</h3>
          )}
          <span className="text-[10px] text-gray-500 block mt-1">Across your group circles</span>
        </div>

        <div className="glass-card p-6 rounded-2xl relative overflow-hidden group hover:border-emerald-500/30 transition-all duration-300 bg-gradient-to-br from-white/[0.01] to-transparent">
          <div className="absolute -right-4 -top-4 w-24 h-24 bg-emerald-500/10 blur-2xl rounded-full"></div>
          <span className="text-xs font-medium text-gray-400 uppercase tracking-wider block">You Are Owed</span>
          {loadingStats ? (
            <div className="h-8 w-28 bg-white/5 animate-pulse rounded mt-2"></div>
          ) : (
            <h3 className="text-3xl font-bold text-emerald-400 mt-2">₹{totalOwed.toFixed(2)}</h3>
          )}
          <span className="text-[10px] text-gray-500 block mt-1">Reimbursement pool assets</span>
        </div>

        <div className="glass-card p-6 rounded-2xl relative overflow-hidden group border-purple-500/20 bg-gradient-to-br from-purple-950/15 to-transparent transition-all duration-300">
          <div className="absolute -right-4 -top-4 w-24 h-24 bg-[#7C3AED]/20 blur-2xl rounded-full"></div>
          <span className="text-xs font-medium text-purple-300 uppercase tracking-wider block">Net Balance</span>
          {loadingStats ? (
            <div className="h-8 w-28 bg-white/5 animate-pulse rounded mt-2"></div>
          ) : netBalance >= 0 ? (
            <h3 className="text-3xl font-bold text-cyan-400 mt-2">+₹{netBalance.toFixed(2)}</h3>
          ) : (
            <h3 className="text-3xl font-bold text-red-400 mt-2">-₹{Math.abs(netBalance).toFixed(2)}</h3>
          )}
          <span className="text-[10px] text-purple-400/70 block mt-1">Overall liquidity status</span>
        </div>
      </div>

      {/* QUICK HUB CONTROLS MOBILE VIEWPORT */}
      <div className="sm:hidden space-y-2">
        <span className="text-xs font-medium text-gray-400 uppercase tracking-wider block">Quick Hub</span>
        <div className="grid grid-cols-2 gap-3">
          <Link
            href="/groups"
            className="glass-card p-3.5 rounded-xl flex items-center justify-center gap-2 text-sm text-gray-200"
          >
            <Users className="w-4 h-4 text-purple-400" />
            New Group
          </Link>
          <button
            onClick={handleOpenAddExpense}
            className="glass-card p-3.5 rounded-xl flex items-center justify-center gap-2 text-sm text-gray-200 cursor-pointer"
          >
            <Plus className="w-4 h-4 text-cyan-400" />
            Add Bill
          </button>
        </div>
      </div>

      {/* GENERAL LEDGER STREAM ACTIVITY */}
      <div className="space-y-4">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
          Recent Ledger Activity
        </h4>

        {loadingStats ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 w-full bg-white/5 animate-pulse rounded-2xl"></div>
            ))}
          </div>
        ) : recentExpenses.length > 0 ? (
          <div className="glass-card rounded-2xl divide-y divide-white/5 overflow-hidden">
            {recentExpenses.map((exp) => {
              const dateStr = new Date(exp.created_at).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
              });

              const isPayer = exp.paid_by === profile?.id;
              const userSplit = exp.splits?.find(s => s.profile_id === profile?.id);
              const groupObj = groups.find(g => g.id === exp.group_id);

              return (
                <div
                  key={exp.id}
                  className="p-4 sm:p-5 flex items-center justify-between hover:bg-white/[0.02] transition-all group"
                >
                  <div className="flex items-center gap-3.5 truncate mr-2">
                    <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-purple-600/20 to-blue-600/20 flex items-center justify-center border border-purple-500/20 text-base flex-shrink-0">
                      {exp.title.toLowerCase().includes('dinner') || exp.title.toLowerCase().includes('food') ? '🍔' : 
                       exp.title.toLowerCase().includes('trip') || exp.title.toLowerCase().includes('flight') ? '✈️' : 
                       exp.title.toLowerCase().includes('settle') ? '🤝' : '⚡'}
                    </div>
                    <div className="truncate">
                      <span className="block text-sm font-semibold text-white truncate max-w-[180px] sm:max-w-md">
                        {exp.title}
                      </span>
                      <span className="block text-[10px] text-gray-400 truncate max-w-[200px] sm:max-w-md mt-0.5">
                        Paid by <strong className="text-gray-300 font-medium">{isPayer ? 'You' : exp.payer?.full_name || 'Member'}</strong>{' '}
                        in <span className="underline decoration-purple-500/30 font-medium">{groupObj?.name || 'Group'}</span>
                      </span>
                    </div>
                  </div>

                  <div className="text-right flex-shrink-0 flex items-center gap-3">
                    <div className="text-right">
                      {isPayer ? (
                        <>
                          <span className="block text-sm font-bold text-emerald-400">
                            +₹{(Number(exp.amount) - (userSplit?.amount || 0)).toFixed(2)}
                          </span>
                          <span className="block text-[9px] text-gray-500">You lent</span>
                        </>
                      ) : userSplit ? (
                        <>
                          <span className="block text-sm font-bold text-red-400">
                            -₹{Number(userSplit.amount).toFixed(2)}
                          </span>
                          <span className="block text-[9px] text-gray-500">You owe</span>
                        </>
                      ) : (
                        <>
                          <span className="block text-sm font-bold text-gray-400">₹0.00</span>
                          <span className="block text-[9px] text-gray-500">Not split</span>
                        </>
                      )}
                    </div>
                    {exp.receipt_url && (
                      <a
                        href={exp.receipt_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 bg-white/5 border border-white/10 hover:bg-white/10 text-gray-300 hover:text-white rounded-lg transition-colors cursor-pointer"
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
          /* Empty State Dashboard */
          <div className="glass-card rounded-3xl p-8 max-w-md mx-auto text-center space-y-6 my-10 relative overflow-hidden">
            <div className="mx-auto w-16 h-16 bg-gradient-to-tr from-purple-500/20 to-cyan-500/10 rounded-2xl border border-purple-500/20 flex items-center justify-center text-2xl">
              ✨
            </div>
            <div className="space-y-2">
              <h3 className="text-base font-semibold text-white">No active transaction structures</h3>
              <p className="text-xs text-gray-400 max-w-xs mx-auto">
                Select a group or create a new billing circle to start logging and tracking shared balances.
              </p>
            </div>
            <Link
              href="/groups"
              className="mx-auto bg-gradient-to-r from-[#7C3AED] to-[#3B82F6] hover:opacity-90 text-white text-xs font-medium px-5 py-2.5 rounded-xl transition-all active:scale-95 inline-flex items-center gap-1.5 shadow-md cursor-pointer"
            >
              Go to Circles
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}
      </div>

      {/* Group selector modal helper for creating expense from dashboard */}
      {isAddExpenseOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="glass-card w-full max-w-md rounded-3xl shadow-2xl p-6 space-y-5 relative">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-semibold text-white">Choose Group Circle</h3>
              <button
                onClick={() => setIsAddExpenseOpen(false)}
                className="p-1 text-gray-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1.5 uppercase">Circle Target</label>
                <select
                  value={selectedGroupId}
                  onChange={(e) => handleGroupSelectChange(e.target.value)}
                  className="glass-input w-full px-3 py-2.5 rounded-xl text-white text-xs bg-[#0B0F19]"
                >
                  {groups.map(g => (
                    <option key={g.id} value={g.id} className="bg-[#0B0F19]">
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => setIsAddExpenseOpen(false)}
                  className="w-1/3 py-2.5 rounded-xl border border-white/10 hover:bg-white/5 text-xs text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    setIsAddExpenseOpen(false);
                    setTimeout(() => {
                      const selected = groups.find(g => g.id === selectedGroupId);
                      if (selected) {
                        setActiveGroupMembers(selected.members || []);
                        setLaunchActualExpenseModal(true);
                      }
                    }, 200);
                  }}
                  className="w-2/3 py-2.5 bg-purple-600 hover:bg-purple-500 rounded-xl text-xs font-semibold text-white cursor-pointer"
                >
                  Select Group
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Actual expense creator modal target */}
      <AddExpenseModal
        isOpen={launchActualExpenseModal}
        onClose={() => setLaunchActualExpenseModal(false)}
        groupId={selectedGroupId}
        members={activeGroupMembers}
        onExpenseAdded={fetchDashboardData}
      />
    </div>
  );
}
