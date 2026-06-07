'use client';

import React, { useState } from 'react';
import { supabase, Profile } from '@/lib/supabase';
import { useApp } from '@/lib/context/AppContext';
import { useToast } from '@/components/ui/Toast';
import { X, Search, Check, Plus, Trash2 } from 'lucide-react';

interface CreateGroupModalProps {
  isOpen: boolean;
  onClose: () => void;
}

// Helper function to generate UUID in all browser environments (including non-secure HTTP contexts)
function generateUUID(): string {
  if (typeof window !== 'undefined' && window.crypto && window.crypto.randomUUID) {
    return window.crypto.randomUUID();
  }
  // RFC4122 version 4 compliant fallback UUID generator
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export default function CreateGroupModal({ isOpen, onClose }: CreateGroupModalProps) {
  const { profile, refreshGroups } = useApp();
  const { toast } = useToast();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [searchId, setSearchId] = useState('');
  const [searching, setSearching] = useState(false);
  const [members, setMembers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSearchMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchId.trim()) return;
    
    // Check if member already added
    if (members.some(m => m.expense_id === searchId.trim().toUpperCase())) {
      toast('Member already added', 'info');
      return;
    }

    // Check if adding yourself
    if (profile && profile.expense_id === searchId.trim().toUpperCase()) {
      toast('You are automatically included in the group', 'info');
      return;
    }

    setSearching(true);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('expense_id', searchId.trim().toUpperCase())
        .single();

      if (error || !data) {
        toast('No user found with this Expense ID', 'error');
      } else {
        setMembers((prev) => [...prev, data]);
        setSearchId('');
        toast(`Added ${data.full_name} to queue`, 'success');
      }
    } catch (err) {
      toast('User lookup failed', 'error');
    } finally {
      setSearching(false);
    }
  };

  const removeQueuedMember = (id: string) => {
    setMembers((prev) => prev.filter(m => m.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast('Group name is required', 'error');
      return;
    }
    if (!profile) return;

    setLoading(true);
    try {
      // Generate group ID client-side to avoid RLS select-during-insert failure
      const newGroupId = generateUUID();

      // 1. Create group (without .select().single() to bypass RLS SELECT policies)
      const { error: groupError } = await supabase
        .from('groups')
        .insert({
          id: newGroupId,
          name: name.trim(),
          description: description.trim(),
          created_by: profile.id
        });

      if (groupError) throw groupError;

      // 2. Add members (Self + added friends)
      const memberInserts = [
        { group_id: newGroupId, profile_id: profile.id }, // Add yourself
        ...members.map(m => ({ group_id: newGroupId, profile_id: m.id })) // Add others
      ];

      const { error: membersError } = await supabase
        .from('group_members')
        .insert(memberInserts);

      if (membersError) throw membersError;

      toast(`Group circle "${name}" created!`, 'success');
      await refreshGroups();
      
      // Reset state
      setName('');
      setDescription('');
      setMembers([]);
      onClose();
    } catch (err: any) {
      console.error('Error creating group:', err);
      toast(err.message || 'Failed to create group circle', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-50 flex items-center justify-center p-4">
      <div className="glass-card w-full max-w-lg rounded-3xl shadow-2xl p-6 md:p-8 space-y-6 relative overflow-hidden">
        {/* Decorative glows */}
        <div className="absolute -right-10 -top-10 w-24 h-24 bg-purple-500/10 blur-2xl rounded-full"></div>

        <div className="flex justify-between items-center">
          <h2 className="text-xl font-semibold text-white tracking-tight">Create Group Circle</h2>
          <button
            onClick={onClose}
            className="p-1.5 cursor-pointer rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-gray-300 mb-1.5 uppercase tracking-wide">
              Group Circle Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Kyoto Trip Group, Apartment 4B..."
              className="glass-input w-full px-4 py-2.5 rounded-xl text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-300 mb-1.5 uppercase tracking-wide">
              Description (Optional)
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Shared hosting, monthly utilities, grocery bills..."
              rows={2}
              className="glass-input w-full px-4 py-2.5 rounded-xl text-sm resize-none"
            />
          </div>
        </form>

        {/* Member Search Node */}
        <div className="space-y-3 pt-2">
          <label className="block text-xs font-medium text-gray-300 uppercase tracking-wide">
            Add Members via Expense ID
          </label>
          
          <form onSubmit={handleSearchMember} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-3 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={searchId}
                onChange={(e) => setSearchId(e.target.value)}
                placeholder="SF-7X2KD9"
                className="glass-input w-full pl-10 pr-4 py-2.5 rounded-xl text-sm font-mono uppercase"
              />
            </div>
            <button
              type="submit"
              disabled={searching}
              className="px-4 py-2.5 bg-white/5 border border-white/10 hover:bg-white/10 text-xs font-medium text-white rounded-xl transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {searching ? 'Verifying...' : 'Add'}
            </button>
          </form>

          {/* Member Queue list */}
          <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
            {members.length > 0 ? (
              members.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 border border-white/5"
                >
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 bg-purple-500/20 text-purple-300 rounded-lg text-xs font-bold flex items-center justify-center">
                      {m.full_name[0].toUpperCase()}
                    </div>
                    <div>
                      <span className="text-xs font-medium text-white">{m.full_name}</span>
                      <span className="text-[10px] font-mono text-cyan-400 ml-2">({m.expense_id})</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeQueuedMember(m.id)}
                    className="p-1 cursor-pointer text-gray-500 hover:text-red-400 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            ) : (
              <p className="text-[10px] text-gray-500 italic">No external members added yet (you are automatically included).</p>
            )}
          </div>
        </div>

        <div className="pt-4 flex gap-3">
          <button
            onClick={onClose}
            type="button"
            className="w-1/3 cursor-pointer glass-card hover:bg-white/10 text-white py-3 rounded-xl text-xs font-medium transition-all"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading}
            type="button"
            className="w-2/3 cursor-pointer bg-gradient-to-r from-[#7C3AED] to-[#3B82F6] hover:opacity-90 disabled:opacity-50 text-white py-3 rounded-xl text-xs font-medium transition-all shadow-lg shadow-purple-900/30 flex items-center justify-center gap-2"
          >
            {loading ? 'Creating...' : 'Create Group'}
          </button>
        </div>
      </div>
    </div>
  );
}
