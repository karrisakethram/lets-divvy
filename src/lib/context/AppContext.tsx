'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { supabase, Profile, Group } from '@/lib/supabase';
import { useRouter, usePathname } from 'next/navigation';

interface AppContextType {
  user: any;
  profile: Profile | null;
  groups: Group[];
  loading: boolean;
  refreshProfile: () => Promise<void>;
  refreshGroups: () => Promise<void>;
  logout: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  
  const router = useRouter();
  const pathname = usePathname();

  const fetchGroups = useCallback(async (userId: string) => {
    try {
      // First get user group relationships
      const { data: memberRelations, error: relationError } = await supabase
        .from('group_members')
        .select('group_id')
        .eq('profile_id', userId);

      if (relationError) throw relationError;

      if (!memberRelations || memberRelations.length === 0) {
        setGroups([]);
        return;
      }

      const groupIds = memberRelations.map(r => r.group_id);

      // Fetch groups matching groupIds
      const { data: groupsData, error: groupsError } = await supabase
        .from('groups')
        .select('*')
        .in('id', groupIds)
        .order('created_at', { ascending: false });

      if (groupsError) throw groupsError;

      // For each group, fetch members
      const detailedGroups: Group[] = await Promise.all(
        (groupsData || []).map(async (grp) => {
          const { data: memsData, error: memsError } = await supabase
            .from('group_members')
            .select('profile_id')
            .eq('group_id', grp.id);

          if (memsError) throw memsError;

          const memIds = memsData.map(m => m.profile_id);

          const { data: profsData, error: profsError } = await supabase
            .from('profiles')
            .select('*')
            .in('id', memIds);

          if (profsError) throw profsError;

          return {
            ...grp,
            members: profsData || []
          };
        })
      );

      setGroups(detailedGroups);
    } catch (err) {
      console.error('Error fetching groups:', err);
    }
  }, []);

  const fetchProfile = useCallback(async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (error) {
        // If profile row is missing (PGRST116), attempt client-side self-healing insert
        if (error.code === 'PGRST116') {
          console.log('Profile row is missing. Attempting client-side self-healing insert...');
          const { data: { session } } = await supabase.auth.getSession();
          const authUser = session?.user;
          
          if (authUser && authUser.id === userId) {
            const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
            let generatedId = 'SF-';
            for (let i = 0; i < 6; i++) {
              generatedId += chars.charAt(Math.floor(Math.random() * chars.length));
            }

            const { data: newProfile, error: insertError } = await supabase
              .from('profiles')
              .insert({
                id: userId,
                full_name: authUser.user_metadata?.full_name || authUser.email?.split('@')[0] || 'User',
                email: authUser.email || '',
                expense_id: generatedId,
              })
              .select()
              .single();

            if (!insertError && newProfile) {
              console.log('Self-healing profile created:', newProfile);
              setProfile(newProfile);
              return;
            } else if (insertError) {
              // If the profile already exists in the database but select was blocked (due to RLS misconfiguration)
              if (insertError.message.includes('duplicate key') || insertError.code === '23505') {
                console.warn('Profile row exists in DB, but read is blocked by RLS policies. Falling back to session metadata.');
                setProfile({
                  id: userId,
                  full_name: authUser.user_metadata?.full_name || authUser.email?.split('@')[0] || 'User',
                  email: authUser.email || '',
                  expense_id: 'SF-FIX-RLS', // Custom identifier indicating RLS needs re-run
                  created_at: new Date().toISOString(),
                });
                return;
              }
              console.error('Self-healing profile insert error:', insertError.message);
            }
          }
        }
        throw error;
      }
      setProfile(data);
    } catch (err) {
      console.error('Error fetching profile:', err);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (user) {
      await fetchProfile(user.id);
    }
  }, [user, fetchProfile]);

  const refreshGroups = useCallback(async () => {
    if (user) {
      await fetchGroups(user.id);
    }
  }, [user, fetchGroups]);

  useEffect(() => {
    // Check current session
    const getInitialSession = async () => {
      setLoading(true);
      const { data: { session } } = await supabase.auth.getSession();
      
      if (session?.user) {
        setUser(session.user);
        await fetchProfile(session.user.id);
        await fetchGroups(session.user.id);
      } else {
        setUser(null);
        setProfile(null);
        setGroups([]);
        if (pathname !== '/auth') {
          router.push('/auth');
        }
      }
      setLoading(false);
    };

    getInitialSession();

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session?.user) {
        setUser(session.user);
        await fetchProfile(session.user.id);
        await fetchGroups(session.user.id);
        if (pathname === '/auth') {
          router.push('/');
        }
      } else {
        setUser(null);
        setProfile(null);
        setGroups([]);
        if (pathname !== '/auth') {
          router.push('/auth');
        }
      }
      setLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [router, pathname, fetchProfile, fetchGroups]);

  const logout = async () => {
    setLoading(true);
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
    setGroups([]);
    router.push('/auth');
    setLoading(false);
  };

  return (
    <AppContext.Provider
      value={{
        user,
        profile,
        groups,
        loading,
        refreshProfile,
        refreshGroups,
        logout
      }}
    >
      {children}
    </AppContext.Provider>
  );
};
