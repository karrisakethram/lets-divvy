'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useApp } from '@/lib/context/AppContext';
import { useToast } from '@/components/ui/Toast';
import { LayoutDashboard, Users, ReceiptText, UserSquare, Copy, LogOut } from 'lucide-react';

export default function Sidebar() {
  const pathname = usePathname();
  const { profile, logout } = useApp();
  const { toast } = useToast();

  const menuItems = [
    { name: 'Dashboard', href: '/', icon: LayoutDashboard },
    { name: 'Groups Matrix', href: '/groups', icon: Users },
    { name: 'Expenses State', href: '/expenses', icon: ReceiptText },
    { name: 'Profile Hub', href: '/profile', icon: UserSquare },
  ];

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
      toast(`Copied ID: ${text} successfully!`, 'success');
    }).catch((err) => {
      console.error('Failed copying Expense ID', err);
      toast('Failed to copy ID', 'error');
    });
  };

  return (
    <aside className="hidden md:flex flex-col w-64 glass-card border-y-0 border-l-0 fixed h-screen p-6 justify-between z-30">
      <div className="space-y-8">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-[#7C3AED] to-[#06B6D4] flex items-center justify-center font-bold text-white shadow-md transition-transform group-hover:scale-105">
            LD
          </div>
          <span className="font-bold text-lg text-white tracking-tight">Let's Divvy</span>
        </Link>
        
        <nav className="space-y-1.5">
          {menuItems.map((item) => {
            const Icon = item.icon;
            // Match home page exactly, or subpaths for others
            const isActive = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left font-medium text-sm transition-all cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-r from-purple-600/20 to-blue-600/10 text-white border border-purple-500/30'
                    : 'text-gray-400 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                <Icon className="w-5 h-5" />
                {item.name}
              </Link>
            );
          })}
        </nav>
      </div>
      
      {profile && (
        <div className="space-y-3">
          <div className="flex items-center gap-3 p-2.5 bg-white/5 rounded-2xl border border-white/5">
            <div className="h-10 w-10 rounded-xl bg-purple-500 flex items-center justify-center font-bold text-white text-sm">
              {getInitials(profile.full_name)}
            </div>
            <div className="truncate flex-1">
              <span className="block text-sm font-medium text-white truncate">{profile.full_name}</span>
              <span className="block text-xs font-mono text-cyan-400">{profile.expense_id}</span>
            </div>
            <button
              onClick={() => copyToClipboard(profile.expense_id)}
              className="p-1.5 cursor-pointer hover:bg-white/10 active:scale-95 rounded-lg text-gray-400 hover:text-white transition-all"
              title="Copy ID"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
          </div>
          
          <button
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-white/5 hover:bg-red-500/10 hover:border-red-500/20 text-xs font-medium text-red-400 hover:text-red-300 transition-all cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      )}
    </aside>
  );
}
