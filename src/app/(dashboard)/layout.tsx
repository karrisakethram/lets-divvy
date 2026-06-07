'use client';

import React from 'react';
import { useApp } from '@/lib/context/AppContext';
import Sidebar from '@/components/Sidebar';
import MobileNav from '@/components/MobileNav';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { loading, user } = useApp();

  if (loading || !user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center relative overflow-hidden bg-[#0B0F19]">
        <div className="absolute top-1/4 left-1/4 w-72 h-72 bg-purple-500/10 blur-3xl rounded-full"></div>
        <div className="absolute bottom-1/4 right-1/4 w-72 h-72 bg-cyan-500/10 blur-3xl rounded-full"></div>
        
        <div className="glass-card p-8 rounded-3xl flex flex-col items-center gap-4 border border-white/10 relative z-10 max-w-xs w-full text-center">
          <div className="relative w-12 h-12">
            <div className="absolute inset-0 rounded-full border-2 border-purple-500/20"></div>
            <div className="absolute inset-0 rounded-full border-2 border-t-purple-500 border-r-cyan-400 animate-spin"></div>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Let's Divvy</h3>
            <p className="text-xs text-gray-400 mt-1">Connecting to workspace...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex">
      {/* Sidebar for Desktop */}
      <Sidebar />

      {/* Main Layout Area */}
      <div className="flex-1 md:ml-64 flex flex-col min-h-screen relative">
        <main className="flex-1 p-4 sm:p-8 md:p-12 pb-28 md:pb-12 max-w-7xl mx-auto w-full space-y-10 z-10">
          {children}
        </main>
      </div>

      {/* Navigation bar for Mobile */}
      <MobileNav />
    </div>
  );
}
