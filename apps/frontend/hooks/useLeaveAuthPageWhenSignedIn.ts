'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

/**
 * Someone who opens the login or sign-up page while already signed in is not
 * shown the form: an account still waiting for its name gets the page's
 * "choose a name" modal, anyone else goes to the home page.
 *
 * Only the arrival is checked. A sign-in that happens on the page moves on
 * through the page's own handler (home, or the first lesson after sign-up),
 * and a second navigation from here would race it.
 */
export function useLeaveAuthPageWhenSignedIn(showModal: boolean, setShowModal: (open: boolean) => void) {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const checked = useRef(false);

  useEffect(() => {
    if (isLoading || checked.current) return;
    checked.current = true;
    if (!user || showModal) return;
    if (user.googleProfilePending) setShowModal(true);
    else router.replace('/');
  }, [isLoading, user, showModal, setShowModal, router]);
}
