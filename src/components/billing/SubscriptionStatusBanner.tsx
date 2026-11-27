'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Clock, ExternalLink, Lock, Sparkles } from 'lucide-react';
import { billingApi } from '@/lib/api/endpoints';
import { setPaymentRequiredHandler } from '@/lib/api/http';
import { useAuth } from '@/lib/auth/AuthProvider';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { canManageShopSettings } from '@/lib/utils/permissions';

function formatShortDate(iso: string | null, locale: 'pt-BR' | 'en'): string | null {
  if (!iso) return null;
  try {
    return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return null;
  }
}

export function SubscriptionStatusBanner() {
  const { session } = useAuth();
  const { locale } = useI18n();
  const queryClient = useQueryClient();

  const isOwner = canManageShopSettings(session?.user.role);

  const subscriptionQuery = useQuery({
    queryKey: ['billing-subscription'],
    queryFn: () => billingApi.getSubscription(),
    enabled: Boolean(session),
    staleTime: 60_000,
    retry: false,
  });

  useEffect(() => {
    setPaymentRequiredHandler(() => {
      void queryClient.invalidateQueries({ queryKey: ['billing-subscription'] });
    });
    return () => setPaymentRequiredHandler(null);
  }, [queryClient]);

  const sub = subscriptionQuery.data;
  if (!sub || sub.billingExempt) {
    return null;
  }

  // 1. Expired / Soft Read-Only mode
  if (sub.readOnly || sub.status === 'EXPIRED') {
    return (
      <div className="no-print border-b border-rose-200 bg-rose-50 px-4 py-2.5 lg:px-6">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 text-xs text-rose-900">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 shrink-0 text-rose-600" />
            <span>
              <strong>
                {locale === 'en' ? 'Read-only mode active:' : 'Modo somente leitura ativo:'}
              </strong>{' '}
              {locale === 'en'
                ? 'Your data remains safe for viewing. Reactivate your plan to resume creating and editing orders.'
                : 'Seus dados continuam seguros para consulta. Regularize sua assinatura para voltar a cadastrar e editar.'}
            </span>
          </div>
          {isOwner && (
            <Link
              href="/settings?tab=billing"
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-rose-700"
            >
              {locale === 'en' ? 'Reactivate plan' : 'Reativar assinatura'}
            </Link>
          )}
        </div>
      </div>
    );
  }

  // 2. Past due (in grace period)
  if (sub.status === 'PAST_DUE') {
    const graceFormatted = formatShortDate(sub.gracePeriodEndsAt, locale);
    return (
      <div className="no-print border-b border-amber-200 bg-amber-50 px-4 py-2.5 lg:px-6">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <strong>{locale === 'en' ? 'Invoice overdue:' : 'Fatura em aberto:'}</strong>{' '}
              {graceFormatted
                ? locale === 'en'
                  ? `Please settle your invoice by ${graceFormatted} to avoid read-only mode.`
                  : `Regularize até ${graceFormatted} para evitar a entrada em modo somente leitura.`
                : locale === 'en'
                  ? 'Please settle your pending invoice to keep full access.'
                  : 'Regularize sua fatura pendente para manter o acesso completo.'}
            </span>
          </div>
          {isOwner &&
            (sub.latestInvoiceUrl ? (
              <a
                href={sub.latestInvoiceUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-amber-700"
              >
                {locale === 'en' ? 'Pay invoice' : 'Pagar fatura'}
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : (
              <Link
                href="/settings?tab=billing"
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-amber-700"
              >
                {locale === 'en' ? 'View billing' : 'Ver fatura'}
              </Link>
            ))}
        </div>
      </div>
    );
  }

  // 3. Trial ending soon (<= 4 days remaining)
  if (
    sub.status === 'TRIALING' &&
    sub.daysRemainingInTrial !== null &&
    sub.daysRemainingInTrial <= 4
  ) {
    const days = sub.daysRemainingInTrial;
    return (
      <div className="no-print border-b border-blue-200 bg-blue-50/90 px-4 py-2.5 lg:px-6">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 text-xs text-blue-950">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 shrink-0 text-blue-600" />
            <span>
              {locale === 'en'
                ? `Your free trial ends in ${days} day${days === 1 ? '' : 's'}. Pick a plan to keep working without interruption.`
                : days <= 1
                  ? 'Seu teste grátis termina hoje. Escolha o plano Solo ou Equipe para continuar sem interrupção.'
                  : `Seu teste grátis termina em ${days} dias. Escolha o plano Solo ou Equipe para continuar sem interrupção.`}
            </span>
          </div>
          {isOwner && (
            <Link
              href="/settings?tab=billing"
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
            >
              {locale === 'en' ? 'Choose plan' : 'Ver planos'}
            </Link>
          )}
        </div>
      </div>
    );
  }

  // 4. Canceled with remaining paid period
  if (sub.status === 'CANCELED' && sub.currentPeriodEnd) {
    const endFormatted = formatShortDate(sub.currentPeriodEnd, locale);
    return (
      <div className="no-print border-b border-slate-200 bg-slate-100 px-4 py-2 lg:px-6">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 shrink-0 text-slate-500" />
            <span>
              {locale === 'en'
                ? `Auto-renewal canceled — full access remains available until ${endFormatted}.`
                : `Renovação automática cancelada — acesso completo mantido até ${endFormatted}.`}
            </span>
          </div>
          {isOwner && (
            <Link
              href="/settings?tab=billing"
              className="text-xs font-semibold text-blue-600 hover:underline"
            >
              {locale === 'en' ? 'Reactivate' : 'Reativar'}
            </Link>
          )}
        </div>
      </div>
    );
  }

  return null;
}
