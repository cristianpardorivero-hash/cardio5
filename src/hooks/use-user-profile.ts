
'use client';

import { useMemo } from 'react';
import { doc } from 'firebase/firestore';
import { useFirestore, useUser, useDoc } from '@/firebase';
import type { UserProfile } from '@/lib/types';

/**
 * Hook to fetch the current user's profile from Firestore.
 * Useful for checking roles and permissions.
 */
export function useUserProfile() {
  const { user, isUserLoading: isAuthLoading } = useUser();
  const firestore = useFirestore();

  const userDocRef = useMemo(() => {
    if (!firestore || !user) return null;
    return doc(firestore, 'users', user.uid);
  }, [firestore, user]);

  const { data: profile, isLoading: isProfileLoading } = useDoc<UserProfile>(userDocRef);

  return {
    profile,
    isLoading: isAuthLoading || isProfileLoading,
    isAdmin: profile?.role === 'admin',
    isClinico: profile?.role === 'clinico',
  };
}
