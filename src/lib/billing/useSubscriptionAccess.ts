'use client';

import { useQuery } from '@tanstack/react-query';
import { billingApi } from '@/lib/api/endpoints';
import { useAuth } from '@/lib/auth/AuthProvider';

/**
 * Shares the cached `['billing-subscription']` query so pages can visually disable
 * write CTAs (New Order, status transitions, etc.) while in soft read-only mode.
 */
export function useSubscriptionAccess() {
  const { session } = useAuth();

  const query = useQuery({
    queryKey: ['billing-subscription'],
    queryFn: () => billingApi.getSubscription(),
    enabled: Boolean(session),
    staleTime: 60_000,
    retry: false,
  });

  const subscription = query.data;
  const isReadOnly = Boolean(
    subscription &&
      !subscription.billingExempt &&
      (subscription.readOnly || subscription.status === 'EXPIRED')
  );

  return {
    subscription,
    isReadOnly,
  };
}
