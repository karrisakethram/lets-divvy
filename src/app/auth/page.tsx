'use client';

import React, { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/components/ui/Toast';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { Copy, Check, Lock, Mail, User, ArrowRight, Eye, EyeOff } from 'lucide-react';

export default function AuthPage() {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('saketh@splitflow.io');
  const [password, setPassword] = useState('password123');
  const [fullName, setFullName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [registeredId, setRegisteredId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const { toast } = useToast();
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast('Please enter both email and password', 'error');
      return;
    }
    setLoading(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      toast('Logged in successfully!', 'success');
      router.push('/');
    } catch (err: any) {
      toast(err.message || 'Authentication failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password || !fullName) {
      toast('All fields are required', 'error');
      return;
    }
    setLoading(true);

    try {
      // 1. Sign up user
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
          },
        },
      });

      if (error) throw error;

      const user = data.user;
      if (!user) {
        toast('Registration succeeded! Please check your email verification.', 'info');
        return;
      }

      // 2. Retrieve generated expense_id from profiles (triggers can take a few ms)
      let expenseId = '';
      for (let attempt = 0; attempt < 5; attempt++) {
        const { data: profileData, error: profileError } = await supabase
          .from('profiles')
          .select('expense_id')
          .eq('id', user.id)
          .single();

        if (profileData?.expense_id) {
          expenseId = profileData.expense_id;
          break;
        }
        // Wait 300ms before retrying
        await new Promise((resolve) => setTimeout(resolve, 300));
      }

      if (expenseId) {
        setRegisteredId(expenseId);
        toast('Account created and logged in!', 'success');
      } else {
        // Fallback if trigger was delayed
        toast('Account created! Fetching your ID...', 'success');
        router.push('/');
      }
    } catch (err: any) {
      toast(err.message || 'Registration failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      toast('Expense ID copied to clipboard!', 'success');
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 sm:p-6 relative z-10 select-none">
      <div className="mb-8 text-center">
        <span className="text-xs font-semibold tracking-widest text-cyan-400 uppercase">Saketh Presents</span>
        <h1 className="text-4xl font-bold tracking-tight bg-gradient-to-r from-white via-slate-200 to-gray-400 bg-clip-text text-transparent">
          Let's Divvy
        </h1>
      </div>

      <div className="w-full max-w-md relative">
        <AnimatePresence mode="wait">
          {registeredId ? (
            // Success ID Frame Screen
            <motion.div
              key="success-card"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-card w-full p-8 rounded-3xl shadow-2xl space-y-6 border border-emerald-500/20"
            >
              <div className="space-y-2 text-center">
                <div className="w-12 h-12 bg-emerald-500/20 text-emerald-400 rounded-full flex items-center justify-center mx-auto border border-emerald-500/30">
                  <Check className="w-6 h-6" />
                </div>
                <h2 className="text-xl font-medium text-white">Instance Created!</h2>
                <p className="text-xs text-gray-400">
                  Your profile has been created and your unique public identifier generated.
                </p>
              </div>

              <div className="bg-white/5 rounded-2xl p-4 flex items-center justify-between border border-white/10">
                <div>
                  <span className="block text-[10px] uppercase text-gray-400 tracking-wider">Your Expense ID</span>
                  <code className="text-base font-mono text-cyan-300 font-bold">{registeredId}</code>
                </div>
                <button
                  onClick={() => copyToClipboard(registeredId)}
                  className="p-2.5 cursor-pointer hover:bg-white/10 active:scale-95 rounded-xl text-gray-300 transition-all border border-white/5"
                  title="Copy ID"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>

              <button
                onClick={() => router.push('/')}
                className="w-full cursor-pointer bg-gradient-to-r from-[#7C3AED] to-[#3B82F6] hover:opacity-90 active:scale-[0.98] transition-all text-white font-medium py-3 rounded-xl text-sm flex items-center justify-center gap-2 shadow-lg shadow-purple-900/30"
              >
                Enter Workspace
                <ArrowRight className="w-4 h-4" />
              </button>
            </motion.div>
          ) : isLogin ? (
            // Login view
            <motion.div
              key="login-card"
              initial={{ opacity: 0, x: -30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 30 }}
              className="glass-card w-full p-8 rounded-3xl shadow-2xl space-y-6"
            >
              <div className="space-y-1">
                <h2 className="text-xl font-medium text-white">Welcome back</h2>
                <p className="text-xs text-gray-400">
                  Enter your credentials to access the shared finance dashboard.
                </p>
              </div>

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1.5 uppercase tracking-wider">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-4 top-3.5 h-4.5 w-4.5 text-gray-500" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="glass-input w-full pl-11 pr-4 py-3 rounded-xl text-white text-sm"
                      placeholder="email@example.com"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1.5 uppercase tracking-wider">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-3.5 h-4.5 w-4.5 text-gray-500" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="glass-input w-full pl-11 pr-12 py-3 rounded-xl text-white text-sm"
                      placeholder="••••••••"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-3.5 text-gray-500 hover:text-white cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full cursor-pointer bg-gradient-to-r from-[#7C3AED] to-[#3B82F6] hover:opacity-90 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none transition-all text-white font-medium py-3 rounded-xl text-sm shadow-lg shadow-purple-900/30 flex items-center justify-center gap-2"
                >
                  {loading ? 'Signing In...' : 'Sign In'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              <div className="text-center pt-2">
                <p className="text-xs text-gray-400">
                  New to Let's Divvy?{' '}
                  <button
                    onClick={() => {
                      setIsLogin(false);
                      setEmail('');
                      setPassword('');
                    }}
                    className="text-cyan-400 hover:underline font-medium cursor-pointer"
                  >
                    Create Account Layout
                  </button>
                </p>
              </div>
            </motion.div>
          ) : (
            // Signup View
            <motion.div
              key="signup-card"
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -30 }}
              className="glass-card w-full p-8 rounded-3xl shadow-2xl space-y-6"
            >
              <div className="space-y-1">
                <h2 className="text-xl font-medium text-white">Get Started</h2>
                <p className="text-xs text-gray-400">Set up your shared ledger account.</p>
              </div>

              <form onSubmit={handleSignup} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1.5 uppercase tracking-wider">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="absolute left-4 top-3.5 h-4.5 w-4.5 text-gray-500" />
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="glass-input w-full pl-11 pr-4 py-3 rounded-xl text-white text-sm"
                      placeholder="Saketh"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1.5 uppercase tracking-wider">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-4 top-3.5 h-4.5 w-4.5 text-gray-500" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="glass-input w-full pl-11 pr-4 py-3 rounded-xl text-white text-sm"
                      placeholder="saketh@splitflow.io"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-300 mb-1.5 uppercase tracking-wider">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-3.5 h-4.5 w-4.5 text-gray-500" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="glass-input w-full pl-11 pr-12 py-3 rounded-xl text-white text-sm"
                      placeholder="••••••••"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-3.5 text-gray-500 hover:text-white cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full cursor-pointer bg-gradient-to-r from-[#7C3AED] to-[#06B6D4] hover:opacity-90 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none transition-all text-white font-medium py-3 rounded-xl text-sm shadow-lg flex items-center justify-center gap-2"
                >
                  {loading ? 'Creating...' : 'Create Account & Log In'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              <div className="text-center pt-2">
                <button
                  onClick={() => {
                    setIsLogin(true);
                    setEmail('saketh@splitflow.io');
                    setPassword('password123');
                  }}
                  className="text-xs text-gray-400 hover:text-white cursor-pointer underline"
                >
                  Back to standard sign-in
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
