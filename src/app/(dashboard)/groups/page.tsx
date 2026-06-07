'use client';

import React, { useState } from 'react';
import { useApp } from '@/lib/context/AppContext';
import CreateGroupModal from '@/components/CreateGroupModal';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Users, Plus, ArrowRight, TrendingUp, TrendingDown } from 'lucide-react';
import { supabase } from '@/lib/supabase';

export default function GroupsPage() {
  const { groups, profile } = useApp();
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [groupBalances, setGroupBalances] = useState<Record<string, number>>({});
  const [loadingBalances, setLoadingBalances] = useState(true);

  React.useEffect(() => {
    const fetchAllBalances = async () => {
      if (!groups || groups.length === 0 || !profile) {
        setLoadingBalances(false);
        return;
      }

      try {
        const balancesMap: Record<string, number> = {};

        await Promise.all(
          groups.map(async (group) => {
            const { data: expenses, error: expError } = await supabase
              .from('expenses')
              .select('id, paid_by, amount')
              .eq('group_id', group.id);

            if (expError) throw expError;

            let balance = 0;

            if (expenses && expenses.length > 0) {
              const expenseIds = expenses.map(e => e.id);

              const { data: splits, error: splitError } = await supabase
                .from('expense_splits')
                .select('expense_id, amount')
                .in('expense_id', expenseIds)
                .eq('profile_id', profile.id);

              if (splitError) throw splitError;

              expenses.forEach((exp) => {
                if (exp.paid_by === profile.id) {
                  balance += Number(exp.amount);
                }
              });

              splits?.forEach((split) => {
                balance -= Number(split.amount);
              });
            }

            balancesMap[group.id] = Math.round(balance * 100) / 100;
          })
        );

        setGroupBalances(balancesMap);
      } catch (err) {
        console.error('Error fetching group balances:', err);
      } finally {
        setLoadingBalances(false);
      }
    };

    fetchAllBalances();
  }, [groups, profile]);

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.08
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0 }
  };

  return (
    <div className="space-y-8 select-none">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-semibold text-white tracking-tight">Your Dynamic Circles</h2>
          <p className="text-xs text-gray-400 mt-1">Active transaction frameworks and shared hubs.</p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="bg-gradient-to-r from-[#7C3AED] to-[#3B82F6] cursor-pointer hover:opacity-90 text-white text-xs font-medium px-4 py-2.5 rounded-xl transition-all flex items-center gap-1.5 shadow-lg shadow-purple-900/20"
        >
          <Plus className="w-4 h-4" />
          Create Group
        </button>
      </div>

      {/* Roster Grid */}
      {groups.length > 0 ? (
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {groups.map((group) => {
            const balance = groupBalances[group.id] ?? 0;
            const hasPositiveBalance = balance > 0.01;
            const hasNegativeBalance = balance < -0.01;

            return (
              <motion.div key={group.id} variants={itemVariants}>
                <Link
                  href={`/groups/${group.id}`}
                  className="glass-card p-6 rounded-2xl flex flex-col justify-between h-48 relative group hover:border-purple-500/40 hover:scale-[1.01] transition-all duration-300 block bg-gradient-to-br from-white/[0.01] to-transparent"
                >
                  <div>
                    <div className="flex justify-between items-start">
                      <h3 className="font-semibold text-white text-base group-hover:text-cyan-400 transition-colors truncate max-w-[170px]">
                        🚀 {group.name}
                      </h3>
                      <span className="text-[10px] bg-purple-500/10 text-purple-300 border border-purple-500/20 px-2.5 py-0.5 rounded-full font-medium flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" />
                        {group.members?.length || 1} Members
                      </span>
                    </div>
                    <p className="text-xs text-gray-400 mt-2 line-clamp-2">
                      {group.description || 'No description provided for this circle.'}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-white/5 flex justify-between items-center">
                    <div>
                      <span className="text-[10px] uppercase text-gray-500 tracking-wider block">Your Balance</span>
                      {loadingBalances ? (
                        <div className="h-5 w-16 bg-white/5 animate-pulse rounded mt-0.5"></div>
                      ) : hasPositiveBalance ? (
                        <span className="text-sm font-bold text-emerald-400 flex items-center gap-0.5">
                          <TrendingUp className="w-3.5 h-3.5" />
                          +₹{balance.toFixed(2)}
                        </span>
                      ) : hasNegativeBalance ? (
                        <span className="text-sm font-bold text-red-400 flex items-center gap-0.5">
                          <TrendingDown className="w-3.5 h-3.5" />
                          -₹{Math.abs(balance).toFixed(2)}
                        </span>
                      ) : (
                        <span className="text-sm font-bold text-gray-400">Settled</span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-gray-400 group-hover:text-white transition-colors">
                      Enter
                      <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                    </div>
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </motion.div>
      ) : (
        // Empty State
        <div className="glass-card rounded-3xl p-12 max-w-md mx-auto text-center space-y-6 my-12 relative overflow-hidden">
          <div className="mx-auto w-16 h-16 bg-gradient-to-tr from-purple-500/20 to-cyan-500/10 rounded-2xl border border-purple-500/20 flex items-center justify-center text-2xl relative">
            👥
          </div>
          <div className="space-y-2">
            <h3 className="text-lg font-medium text-white">No billing circles yet</h3>
            <p className="text-xs text-gray-400 max-w-xs mx-auto">
              Create a group and add friends using their unique Expense IDs to start dividing bills.
            </p>
          </div>
          <button
            onClick={() => setIsModalOpen(true)}
            className="mx-auto cursor-pointer bg-gradient-to-r from-[#7C3AED] to-[#3B82F6] hover:opacity-90 text-white text-xs font-medium px-5 py-2.5 rounded-xl transition-all active:scale-95 flex items-center gap-1.5 shadow-md"
          >
            Create Your First Circle
          </button>
        </div>
      )}

      <CreateGroupModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
    </div>
  );
}
