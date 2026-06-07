'use client';

import React, { useState } from 'react';
import { useApp } from '@/lib/context/AppContext';
import { useToast } from '@/components/ui/Toast';
import { Copy, Check, LogOut, User, Mail, Shield } from 'lucide-react';

export default function ProfilePage() {
  const { profile, logout } = useApp();
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .substring(0, 2);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      toast(`Expense ID: ${text} copied to clipboard!`, 'success');
      setTimeout(() => setCopied(false), 2000);
    });
  };

  if (!profile) {
    return (
      <div className="space-y-6 max-w-xl mx-auto select-none">
        <div>
          <h2 className="text-3xl font-semibold text-white tracking-tight">Profile Security Node</h2>
          <p className="text-xs text-gray-400 mt-1">Manage identifiers and routing addresses.</p>
        </div>

        <div className="glass-card rounded-3xl p-6 md:p-8 space-y-6 border border-red-500/20 bg-gradient-to-br from-red-950/5 to-transparent relative overflow-hidden">
          <div className="absolute -right-10 -top-10 w-24 h-24 bg-red-500/10 blur-2xl rounded-full"></div>
          
          <div className="space-y-3">
            <h3 className="text-lg font-semibold text-red-400">Database Tables Missing</h3>
            <p className="text-xs text-gray-300 leading-relaxed">
              We successfully established a connection to your Supabase endpoint, but the application cannot read your profile. This occurs because the database tables have not yet been created in your Supabase project.
            </p>
          </div>

          <div className="space-y-4 bg-white/5 border border-white/5 p-5 rounded-2xl">
            <h4 className="text-xs font-bold uppercase tracking-wider text-purple-300">How to Fix This:</h4>
            
            <ol className="text-xs text-gray-400 space-y-3 list-decimal list-inside">
              <li>
                Open your <a href="https://supabase.com/dashboard" target="_blank" rel="noopener noreferrer" className="text-cyan-400 hover:underline">Supabase Project Dashboard</a>.
              </li>
              <li>
                Select your project, and click the <strong className="text-white">SQL Editor</strong> icon <code className="text-purple-300 font-mono font-bold">&gt;_</code> on the left-hand navigation panel.
              </li>
              <li>
                Click <strong className="text-white">New Query</strong>.
              </li>
              <li>
                Open the migration file located locally in your workspace at:
                <div className="mt-1 bg-black/40 p-2.5 rounded-lg border border-white/5 font-mono text-[10px] text-cyan-300 select-all truncate">
                  supabase/migrations/20260607000000_init.sql
                </div>
              </li>
              <li>
                Copy the entire contents of that file, paste it into the Supabase SQL editor, and click the green <strong className="text-white">Run</strong> button in the bottom right.
              </li>
            </ol>
          </div>

          <div className="flex justify-end">
            <button
              onClick={logout}
              className="cursor-pointer bg-red-500/15 border border-red-500/25 hover:bg-red-500/20 text-red-400 hover:text-red-300 text-xs font-semibold px-4 py-2.5 rounded-xl transition-all"
            >
              Sign Out of Session
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-xl mx-auto select-none">
      <div>
        <h2 className="text-3xl font-semibold text-white tracking-tight">Profile Security Node</h2>
        <p className="text-xs text-gray-400 mt-1">Manage identifiers and routing addresses.</p>
      </div>

      <div className="glass-card rounded-3xl p-6 md:p-8 space-y-6 relative overflow-hidden bg-gradient-to-br from-white/[0.01] to-transparent">
        {/* Glow */}
        <div className="absolute -right-10 -top-10 w-24 h-24 bg-cyan-500/10 blur-2xl rounded-full"></div>

        {/* Profile Card Header */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between pb-6 border-b border-white/5">
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-[#7C3AED] to-[#06B6D4] flex items-center justify-center font-bold text-white text-xl shadow-lg">
              {getInitials(profile.full_name)}
            </div>
            <div>
              <h3 className="text-lg font-semibold text-white flex items-center gap-1.5">
                {profile.full_name}
              </h3>
              <span className="text-xs text-gray-400 flex items-center gap-1 mt-0.5">
                <Mail className="w-3.5 h-3.5 text-gray-500" />
                {profile.email}
              </span>
            </div>
          </div>
          <span className="text-[10px] uppercase font-semibold bg-emerald-500/10 text-emerald-400 px-3 py-1 rounded-full border border-emerald-500/20 self-start sm:self-auto flex items-center gap-1">
            <Shield className="w-3 h-3" />
            Active Node
          </span>
        </div>

        {/* Expense ID tag input block */}
        <div className="space-y-2.5">
          <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider">
            Public Core Indicator Tag (Expense ID)
          </label>
          <div className="flex gap-3">
            <input
              type="text"
              readOnly
              value={profile.expense_id}
              className="glass-input flex-1 px-4 py-3 rounded-xl text-sm font-mono text-cyan-300 font-bold bg-black/40 border-white/5 focus:ring-0 focus:border-white/5"
            />
            <button
              onClick={() => copyToClipboard(profile.expense_id)}
              className="px-5 py-3 cursor-pointer bg-white/5 border border-white/10 hover:bg-white/10 text-xs font-medium text-white rounded-xl transition-all active:scale-95 flex items-center gap-1.5"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  Copy ID
                </>
              )}
            </button>
          </div>
          <p className="text-[10px] text-gray-500 leading-normal">
            Provide this indicator sequence to external operators to automate line splits. Friends can use this code to add you to their billing circles directly.
          </p>
        </div>

        {/* Security Logout Card */}
        <div className="pt-4 border-t border-white/5 flex justify-end">
          <button
            onClick={logout}
            className="cursor-pointer bg-red-500/15 border border-red-500/25 hover:bg-red-500/20 text-red-400 hover:text-red-300 text-xs font-semibold px-5 py-3 rounded-xl transition-all flex items-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            Sign Out of Node
          </button>
        </div>
      </div>
    </div>
  );
}
