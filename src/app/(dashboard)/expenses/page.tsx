'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useApp } from '@/lib/context/AppContext';
import { supabase, Expense } from '@/lib/supabase';
import { useToast } from '@/components/ui/Toast';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Calendar, FileText, ArrowRight, Filter, Receipt } from 'lucide-react';

export default function ExpensesPage() {
  const { profile, groups } = useApp();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [filter, setFilter] = useState<'all' | 'paid' | 'owed'>('all');

  const fetchExpenses = useCallback(async () => {
    if (!profile || !groups || groups.length === 0) {
      setExpenses([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const groupIds = groups.map(g => g.id);

      // 1. Fetch all expenses
      const { data: expData, error: expError } = await supabase
        .from('expenses')
        .select('*')
        .in('group_id', groupIds)
        .order('created_at', { ascending: false });

      if (expError) throw expError;

      if (!expData || expData.length === 0) {
        setExpenses([]);
        return;
      }

      const expenseIds = expData.map(e => e.id);

      // 2. Fetch splits
      const { data: splitsData, error: splitsError } = await supabase
        .from('expense_splits')
        .select('*')
        .in('expense_id', expenseIds);

      if (splitsError) throw splitsError;

      // 3. Assemble
      const assembled: Expense[] = expData.map((exp) => {
        const expSplits = (splitsData || []).filter(s => s.expense_id === exp.id);
        const parentGroup = groups.find(g => g.id === exp.group_id);
        const payer = parentGroup?.members?.find(m => m.id === exp.paid_by);

        return {
          ...exp,
          splits: expSplits,
          payer
        };
      });

      setExpenses(assembled);
    } catch (err) {
      console.error('Error fetching expenses:', err);
      toast('Failed to load expense history', 'error');
    } finally {
      setLoading(false);
    }
  }, [profile, groups, toast]);

  useEffect(() => {
    fetchExpenses();
  }, [fetchExpenses]);

  // Filtering logic
  const filteredExpenses = expenses.filter((exp) => {
    if (filter === 'all') return true;
    if (filter === 'paid') return exp.paid_by === profile?.id;
    if (filter === 'owed') {
      // You owe if you didn't pay but are in the splits
      const isPayer = exp.paid_by === profile?.id;
      const inSplits = exp.splits?.some(s => s.profile_id === profile?.id);
      return !isPayer && inSplits;
    }
    return true;
  });

  return (
    <div className="space-y-8 select-none">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-semibold text-white tracking-tight">Expenses State</h2>
          <p className="text-xs text-gray-400 mt-1">Audit timeline of all shared ledger transactions.</p>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1.5 bg-white/5 p-1.5 rounded-xl border border-white/5 self-start sm:self-auto">
          <button
            onClick={() => setFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
              filter === 'all' ? 'bg-purple-600 text-white shadow' : 'text-gray-400 hover:text-white'
            }`}
          >
            All Ledger
          </button>
          <button
            onClick={() => setFilter('paid')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
              filter === 'paid' ? 'bg-purple-600 text-white shadow' : 'text-gray-400 hover:text-white'
            }`}
          >
            Paid by You
          </button>
          <button
            onClick={() => setFilter('owed')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
              filter === 'owed' ? 'bg-purple-600 text-white shadow' : 'text-gray-400 hover:text-white'
            }`}
          >
            Owed by You
          </button>
        </div>
      </div>

      {/* Main Ledger Checklist */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 w-full bg-white/5 animate-pulse rounded-2xl"></div>
          ))}
        </div>
      ) : filteredExpenses.length > 0 ? (
        <div className="glass-card rounded-2xl divide-y divide-white/5 overflow-hidden bg-gradient-to-br from-white/[0.01] to-transparent">
          {filteredExpenses.map((exp) => {
            const dateStr = new Date(exp.created_at).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
              year: 'numeric'
            });

            const isPayer = exp.paid_by === profile?.id;
            const splitRecord = exp.splits?.find(s => s.profile_id === profile?.id);
            const parentGroup = groups.find(g => g.id === exp.group_id);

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
                    <span className="block text-sm font-semibold text-white truncate max-w-[180px] sm:max-w-md">
                      {exp.title}
                    </span>
                    <span className="block text-[10px] text-gray-400 flex items-center gap-1 mt-0.5">
                      Paid by{' '}
                      <strong className="text-gray-300 font-medium">
                        {isPayer ? 'You' : exp.payer?.full_name || 'Member'}
                      </strong>{' '}
                      in{' '}
                      <Link
                        href={`/groups/${exp.group_id}`}
                        className="underline decoration-purple-500/30 hover:text-purple-300 transition-colors font-medium"
                      >
                        {parentGroup?.name || 'Group'}
                      </Link>
                      <span className="mx-1 text-gray-600">•</span>
                      <Calendar className="w-3 h-3 text-gray-500" />
                      {dateStr}
                    </span>
                    <span className="block text-[10px] text-gray-500 mt-1">
                      Total: <strong className="text-gray-300 font-mono">₹{Number(exp.amount).toFixed(2)}</strong>
                    </span>
                  </div>
                </div>

                <div className="text-right flex-shrink-0 flex items-center gap-4">
                  <div>
                    {isPayer ? (
                      <>
                        <span className="block text-sm font-bold text-emerald-400">
                          +₹{(Number(exp.amount) - (splitRecord?.amount || 0)).toFixed(2)}
                        </span>
                        <span className="block text-[9px] text-gray-500">You lent</span>
                      </>
                    ) : splitRecord ? (
                      <>
                        <span className="block text-sm font-bold text-red-400">
                          -₹{Number(splitRecord.amount).toFixed(2)}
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
        /* Empty State */
        <div className="glass-card rounded-3xl p-12 max-w-md mx-auto text-center space-y-6 my-10 relative overflow-hidden">
          <div className="mx-auto w-16 h-16 bg-gradient-to-tr from-purple-500/20 to-cyan-500/10 rounded-2xl border border-purple-500/20 flex items-center justify-center text-2xl">
            <Receipt className="w-6 h-6 text-purple-400" />
          </div>
          <div className="space-y-2">
            <h3 className="text-base font-semibold text-white">No expenses matching criteria</h3>
            <p className="text-xs text-gray-400 max-w-xs mx-auto">
              {filter === 'all' 
                ? 'Your global ledger is empty. Go ahead and log your first transaction inside a group.'
                : `No expenses found matching the "${filter}" filter type.`}
            </p>
          </div>
          <Link
            href="/"
            className="mx-auto bg-gradient-to-r from-[#7C3AED] to-[#3B82F6] hover:opacity-90 text-white text-xs font-medium px-5 py-2.5 rounded-xl transition-all active:scale-95 inline-flex items-center gap-1.5 shadow-md cursor-pointer"
          >
            Return to Dashboard Stream
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      )}
    </div>
  );
}
