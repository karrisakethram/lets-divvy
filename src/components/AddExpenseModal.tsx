'use client';

import React, { useState, useEffect } from 'react';
import { supabase, Profile, ExpenseSplit } from '@/lib/supabase';
import { useApp } from '@/lib/context/AppContext';
import { useToast } from '@/components/ui/Toast';
import ReceiptUpload from './ReceiptUpload';
import { X, IndianRupee, Calculator, Percent, Check, AlertCircle } from 'lucide-react';

interface AddExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  groupId: string;
  members: Profile[];
  onExpenseAdded: () => void;
}

export default function AddExpenseModal({
  isOpen,
  onClose,
  groupId,
  members,
  onExpenseAdded,
}: AddExpenseModalProps) {
  const { profile } = useApp();
  const { toast } = useToast();

  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [paidBy, setPaidBy] = useState('');
  const [splitMethod, setSplitMethod] = useState<'equal' | 'exact' | 'percentage'>('equal');
  const [notes, setNotes] = useState('');
  const [receiptUrl, setReceiptUrl] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [loading, setLoading] = useState(false);

  // Split-specific states: record of profileId to value (boolean, exact amount, or percentage)
  const [selectedEqualMembers, setSelectedEqualMembers] = useState<Record<string, boolean>>({});
  const [exactAmounts, setExactAmounts] = useState<Record<string, string>>({});
  const [percentageShares, setPercentageShares] = useState<Record<string, string>>({});
  const [validationError, setValidationError] = useState<string | null>(null);

  // Initialize form defaults when open
  useEffect(() => {
    if (isOpen) {
      setTitle('');
      setAmount('');
      setPaidBy(profile?.id || (members[0]?.id || ''));
      setSplitMethod('equal');
      setNotes('');
      setReceiptUrl('');
      setValidationError(null);

      // Default equal splits: check everyone
      const equalDefault: Record<string, boolean> = {};
      const exactDefault: Record<string, string> = {};
      const percentageDefault: Record<string, string> = {};

      members.forEach((m) => {
        equalDefault[m.id] = true;
        exactDefault[m.id] = '';
        percentageDefault[m.id] = '';
      });

      setSelectedEqualMembers(equalDefault);
      setExactAmounts(exactDefault);
      setPercentageShares(percentageDefault);
    }
  }, [isOpen, members, profile]);

  // Dynamic Validation Effect
  useEffect(() => {
    if (!amount || Number(amount) <= 0) {
      setValidationError(null);
      return;
    }

    const totalVal = Number(amount);

    if (splitMethod === 'equal') {
      const selectedCount = Object.values(selectedEqualMembers).filter(Boolean).length;
      if (selectedCount === 0) {
        setValidationError('Select at least one member to split equal shares');
      } else {
        setValidationError(null);
      }
    } else if (splitMethod === 'exact') {
      let sum = 0;
      members.forEach((m) => {
        sum += Number(exactAmounts[m.id] || 0);
      });
      const roundedSum = Math.round(sum * 100) / 100;
      const roundedTotal = Math.round(totalVal * 100) / 100;
      
      if (roundedSum !== roundedTotal) {
        setValidationError(`Sum of exact splits (₹${roundedSum}) must equal total amount (₹${roundedTotal})`);
      } else {
        setValidationError(null);
      }
    } else if (splitMethod === 'percentage') {
      let pctSum = 0;
      members.forEach((m) => {
        pctSum += Number(percentageShares[m.id] || 0);
      });
      if (pctSum !== 100) {
        setValidationError(`Sum of percentages (${pctSum}%) must equal exactly 100%`);
      } else {
        setValidationError(null);
      }
    }
  }, [amount, splitMethod, selectedEqualMembers, exactAmounts, percentageShares, members]);

  if (!isOpen) return null;

  const handleEqualCheckboxChange = (id: string, checked: boolean) => {
    setSelectedEqualMembers((prev) => ({ ...prev, [id]: checked }));
  };

  const handleExactAmountChange = (id: string, val: string) => {
    setExactAmounts((prev) => ({ ...prev, [id]: val }));
  };

  const handlePercentageChange = (id: string, val: string) => {
    setPercentageShares((prev) => ({ ...prev, [id]: val }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (validationError) {
      toast(validationError, 'error');
      return;
    }
    if (!title.trim()) {
      toast('Title is required', 'error');
      return;
    }
    const numAmount = Number(amount);
    if (!amount || numAmount <= 0) {
      toast('Please enter a valid amount', 'error');
      return;
    }
    if (isUploading) {
      toast('Please wait for receipt upload to complete', 'info');
      return;
    }

    setLoading(true);

    try {
      // 1. Calculate split shares for each member
      const finalSplits: { profile_id: string; amount: number; pct?: number; share?: number }[] = [];

      if (splitMethod === 'equal') {
        const checkedList = Object.keys(selectedEqualMembers).filter(id => selectedEqualMembers[id]);
        const shareVal = numAmount / checkedList.length;
        const roundedShareVal = Math.round(shareVal * 100) / 100;
        
        // Distribute remainder if any to the first user
        let currentSum = roundedShareVal * checkedList.length;
        let remainder = numAmount - currentSum;

        checkedList.forEach((id, idx) => {
          let userAmount = roundedShareVal;
          if (idx === 0) {
            userAmount += remainder; // Add rounding difference to first member
          }
          finalSplits.push({
            profile_id: id,
            amount: Math.round(userAmount * 100) / 100,
          });
        });
      } else if (splitMethod === 'exact') {
        members.forEach((m) => {
          const splitVal = Number(exactAmounts[m.id] || 0);
          if (splitVal > 0) {
            finalSplits.push({
              profile_id: m.id,
              amount: splitVal,
              share: splitVal,
            });
          }
        });
      } else if (splitMethod === 'percentage') {
        members.forEach((m) => {
          const pctVal = Number(percentageShares[m.id] || 0);
          if (pctVal > 0) {
            const splitVal = (pctVal / 100) * numAmount;
            finalSplits.push({
              profile_id: m.id,
              amount: Math.round(splitVal * 100) / 100,
              pct: pctVal,
            });
          }
        });
      }

      // 2. Insert expense
      const { data: expenseData, error: expenseError } = await supabase
        .from('expenses')
        .insert({
          group_id: groupId,
          title: title.trim(),
          amount: numAmount,
          paid_by: paidBy,
          notes: notes.trim() || null,
          receipt_url: receiptUrl || null,
          split_method: splitMethod,
        })
        .select()
        .single();

      if (expenseError) throw expenseError;

      // 3. Insert splits
      const splitInserts = finalSplits.map((s) => ({
        expense_id: expenseData.id,
        profile_id: s.profile_id,
        amount: s.amount,
        split_percentage: s.pct || null,
        split_share: s.share || null,
      }));

      const { error: splitsError } = await supabase
        .from('expense_splits')
        .insert(splitInserts);

      if (splitsError) throw splitsError;

      toast('Expense recorded successfully!', 'success');
      onExpenseAdded();
      onClose();
    } catch (err: any) {
      console.error('Error adding expense:', err);
      toast(err.message || 'Failed to record expense', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-50 flex items-center justify-center p-4">
      <div className="glass-card w-full max-w-lg rounded-3xl shadow-2xl p-6 md:p-8 space-y-5 relative overflow-hidden max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center">
          <h2 className="text-xl font-semibold text-white tracking-tight">Create Pool Expense</h2>
          <button
            onClick={onClose}
            className="p-1.5 cursor-pointer rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Amount Box */}
          <div className="text-center py-4 bg-white/5 rounded-2xl border border-white/5">
            <span className="text-[10px] uppercase font-semibold text-purple-400 tracking-wider block">
              Transaction Amount
            </span>
            <div className="flex items-center justify-center mt-1">
              <IndianRupee className="w-5 h-5 text-gray-400 mr-1" />
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="bg-transparent text-3xl font-mono font-bold text-white max-w-[180px] text-center outline-none placeholder-gray-600 focus:text-cyan-400 transition-colors"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5 uppercase tracking-wide">
                Paid By
              </label>
              <select
                value={paidBy}
                onChange={(e) => setPaidBy(e.target.value)}
                className="glass-input w-full px-3 py-2.5 rounded-xl text-white text-xs bg-[#0B0F19]"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id} className="bg-[#0B0F19] text-white">
                    {m.id === profile?.id ? `You (${m.full_name})` : m.full_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5 uppercase tracking-wide">
                Split Method
              </label>
              <div className="grid grid-cols-3 gap-1 bg-white/5 p-1 rounded-xl border border-white/5 text-center text-[10px]">
                <button
                  type="button"
                  onClick={() => setSplitMethod('equal')}
                  className={`py-1.5 rounded-lg font-medium cursor-pointer transition-all ${
                    splitMethod === 'equal' ? 'bg-purple-600 text-white shadow-sm' : 'text-gray-400 hover:text-white'
                  }`}
                >
                  Equal
                </button>
                <button
                  type="button"
                  onClick={() => setSplitMethod('exact')}
                  className={`py-1.5 rounded-lg font-medium cursor-pointer transition-all ${
                    splitMethod === 'exact' ? 'bg-purple-600 text-white shadow-sm' : 'text-gray-400 hover:text-white'
                  }`}
                >
                  Exact
                </button>
                <button
                  type="button"
                  onClick={() => setSplitMethod('percentage')}
                  className={`py-1.5 rounded-lg font-medium cursor-pointer transition-all ${
                    splitMethod === 'percentage' ? 'bg-purple-600 text-white shadow-sm' : 'text-gray-400 hover:text-white'
                  }`}
                >
                  Pct %
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-400 mb-1.5 uppercase tracking-wide">
              Expense Description
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Flight tickets, grocery bills, sushi dinner..."
              className="glass-input w-full px-4 py-2.5 rounded-xl text-sm"
            />
          </div>

          {/* Dynamic Split Share Settings */}
          <div className="space-y-2 border-t border-white/5 pt-4">
            <span className="block text-xs font-medium text-gray-300 uppercase tracking-wide">
              Split Breakdown details
            </span>

            <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
              {members.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 border border-white/5"
                >
                  <div className="flex items-center gap-2 truncate">
                    <div className="w-6 h-6 bg-cyan-500/20 text-cyan-300 rounded-lg text-[10px] font-bold flex items-center justify-center">
                      {m.full_name[0].toUpperCase()}
                    </div>
                    <span className="text-xs font-medium text-white truncate max-w-[140px]">
                      {m.id === profile?.id ? 'You' : m.full_name}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {splitMethod === 'equal' && (
                      <input
                        type="checkbox"
                        checked={selectedEqualMembers[m.id] ?? false}
                        onChange={(e) => handleEqualCheckboxChange(m.id, e.target.checked)}
                        className="w-4 h-4 rounded border-gray-600 bg-white/5 text-purple-600 focus:ring-purple-500 cursor-pointer"
                      />
                    )}

                    {splitMethod === 'exact' && (
                      <div className="flex items-center glass-card px-2.5 py-1 rounded-lg border border-white/10 max-w-[110px]">
                        <span className="text-[10px] text-gray-500 mr-1 font-mono">₹</span>
                        <input
                          type="number"
                          step="0.01"
                          placeholder="0.00"
                          value={exactAmounts[m.id] ?? ''}
                          onChange={(e) => handleExactAmountChange(m.id, e.target.value)}
                          className="bg-transparent text-xs font-mono text-white w-full outline-none text-right"
                        />
                      </div>
                    )}

                    {splitMethod === 'percentage' && (
                      <div className="flex items-center glass-card px-2.5 py-1 rounded-lg border border-white/10 max-w-[90px]">
                        <input
                          type="number"
                          placeholder="0"
                          value={percentageShares[m.id] ?? ''}
                          onChange={(e) => handlePercentageChange(m.id, e.target.value)}
                          className="bg-transparent text-xs font-mono text-white w-full outline-none text-right"
                        />
                        <Percent className="w-3 h-3 text-gray-500 ml-1" />
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Live split amounts helper indicators */}
            {amount && Number(amount) > 0 && splitMethod === 'equal' && (
              <div className="p-2.5 bg-white/5 border border-white/5 rounded-xl text-center">
                <span className="text-[10px] text-gray-400 font-medium">
                  Each selected pays: ₹
                  {(Number(amount) / (Object.values(selectedEqualMembers).filter(Boolean).length || 1)).toFixed(2)}
                </span>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-400 mb-1.5 uppercase tracking-wide">
              Context Notes
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Store locations, time, additional info..."
              className="glass-input w-full px-4 py-2.5 rounded-xl text-sm"
            />
          </div>

          <ReceiptUpload
            onUploadSuccess={(url) => setReceiptUrl(url)}
            onUploadStart={() => setIsUploading(true)}
            onUploadEnd={() => setIsUploading(false)}
          />

          {validationError && (
            <div className="flex items-center gap-1.5 text-xs text-red-400 bg-red-950/20 border border-red-500/25 p-3 rounded-xl">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{validationError}</span>
            </div>
          )}

          <div className="pt-2 flex gap-3">
            <button
              onClick={onClose}
              type="button"
              className="w-1/3 cursor-pointer glass-card hover:bg-white/10 text-white py-3 rounded-xl text-xs font-medium transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !!validationError || isUploading}
              className="w-2/3 cursor-pointer bg-gradient-to-r from-[#7C3AED] to-[#3B82F6] hover:opacity-90 disabled:opacity-50 text-white py-3 rounded-xl text-xs font-medium transition-all shadow-lg shadow-purple-900/30 flex items-center justify-center gap-1.5"
            >
              {loading ? 'Processing...' : 'Commit Balance'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
