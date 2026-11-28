'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Check,
  CreditCard,
  ExternalLink,
  FileText,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { Button, Card, ConfirmDialog, Spinner } from '@/components/ui/Primitives';
import { useToast } from '@/components/ui/ToastProvider';
import { billingApi } from '@/lib/api/endpoints';
import { ApiError } from '@/lib/api/http';
import { useI18n } from '@/lib/i18n/I18nProvider';
import type { BillingMethod, PlanCode, SubscriptionStatus } from '@/lib/types/api';
import { formatBRL } from '@/lib/utils/masks';

interface PlanCardMeta {
  code: 'SOLO' | 'TEAM';
  name: string;
  priceMonthly: string;
  tagline: string;
  badge?: string;
  maxUsers: number;
  features: string[];
}

const PLAN_CARDS_PT: PlanCardMeta[] = [
  {
    code: 'SOLO',
    name: 'Solo',
    priceMonthly: 'R$ 39',
    tagline: 'Para técnico autônomo ou oficina tocada pelo dono.',
    maxUsers: 1,
    features: [
      '1 usuário ativo (Dono / Técnico)',
      'OS ilimitadas com vários aparelhos por nota',
      'App Android + Painel Web sincronizados',
      'Link /track com aprovação e múltiplas opções de orçamento',
      'QR Code Pix nativo (zero taxa) + Caixa e margem real',
      'Fila de compras de peças, recibo PDF e Google 5★',
    ],
  },
  {
    code: 'TEAM',
    name: 'Equipe',
    priceMonthly: 'R$ 59',
    badge: 'Mais escolhido',
    tagline: 'Para assistências com balcão, técnicos e controle de comissões.',
    maxUsers: 5,
    features: [
      'Até 5 usuários ativos (Dono, Atendentes e Técnicos)',
      'Tudo do plano Solo incluído',
      'Técnico responsável por aparelho e fechamento de comissões',
      'Painel de indicadores (aprovação, SLA, ticket e garantia)',
      'Logo, endereço, horário e termo de garantia personalizado',
      'Suporte prioritário na implantação',
    ],
  },
];

const PLAN_CARDS_EN: PlanCardMeta[] = [
  {
    code: 'SOLO',
    name: 'Solo',
    priceMonthly: 'R$ 39',
    tagline: 'For independent technicians or single-owner shops.',
    maxUsers: 1,
    features: [
      '1 active user (Owner / Technician)',
      'Unlimited multi-appliance service orders',
      'Android App + Web Dashboard synced in real time',
      'Public /track link with multi-option quote approval',
      'Direct Pix QR Code (zero fee) + Cashflow & net profit',
      'Parts shopping queue, PDF receipts & Google 5★ reviews',
    ],
  },
  {
    code: 'TEAM',
    name: 'Team',
    priceMonthly: 'R$ 59',
    badge: 'Most popular',
    tagline: 'For workshops with front desk, technicians and commissions.',
    maxUsers: 5,
    features: [
      'Up to 5 active users (Owner, Attendants & Technicians)',
      'Everything in Solo included',
      'Assigned technician per item & monthly commission closing',
      'Workshop Analytics (approval rate, SLA, average ticket)',
      'Custom workshop logo, address, hours & warranty terms',
      'Priority onboarding support',
    ],
  },
];

function formatDate(iso: string | null | undefined, locale: 'pt-BR' | 'en'): string {
  if (!iso) return '—';
  try {
    const normalized = iso.length === 10 ? `${iso}T12:00:00` : iso;
    return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date(normalized));
  } catch {
    return iso;
  }
}

function statusBadgeMeta(
  status: SubscriptionStatus,
  billingExempt: boolean,
  daysRemaining: number | null,
  locale: 'pt-BR' | 'en'
): { label: string; className: string } {
  if (billingExempt) {
    return {
      label: locale === 'en' ? 'Founder / Exempt' : 'Fundador / Isenta',
      className: 'border-indigo-200 bg-indigo-50 text-indigo-800',
    };
  }
  switch (status) {
    case 'TRIALING':
      return {
        label:
          daysRemaining !== null
            ? locale === 'en'
              ? `Free Trial · ${daysRemaining}d left`
              : `Teste Grátis · ${daysRemaining} dia(s)`
            : locale === 'en'
              ? 'Free Trial'
              : 'Teste Grátis',
        className: 'border-blue-200 bg-blue-50 text-blue-800',
      };
    case 'ACTIVE':
      return {
        label: locale === 'en' ? 'Active' : 'Ativa',
        className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
      };
    case 'PAST_DUE':
      return {
        label: locale === 'en' ? 'Past due' : 'Fatura em aberto',
        className: 'border-amber-200 bg-amber-50 text-amber-800',
      };
    case 'CANCELED':
      return {
        label: locale === 'en' ? 'Canceled' : 'Cancelada',
        className: 'border-slate-200 bg-slate-100 text-slate-700',
      };
    case 'EXPIRED':
      return {
        label: locale === 'en' ? 'Read-Only (Expired)' : 'Somente Leitura (Expirada)',
        className: 'border-rose-200 bg-rose-50 text-rose-800',
      };
  }
}

function invoiceStatusBadge(status: string | null, locale: 'pt-BR' | 'en') {
  const upper = (status ?? '').toUpperCase();
  if (upper === 'RECEIVED' || upper === 'CONFIRMED' || upper === 'RECEIVED_IN_CASH') {
    return {
      label: locale === 'en' ? 'Paid' : 'Pago',
      className: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    };
  }
  if (upper === 'OVERDUE') {
    return {
      label: locale === 'en' ? 'Overdue' : 'Vencida',
      className: 'border-rose-200 bg-rose-50 text-rose-700',
    };
  }
  if (upper === 'PENDING') {
    return {
      label: locale === 'en' ? 'Pending' : 'Pendente',
      className: 'border-amber-200 bg-amber-50 text-amber-800',
    };
  }
  return {
    label: status ?? '—',
    className: 'border-slate-200 bg-slate-100 text-slate-600',
  };
}

function billingTypeLabel(raw: string | null, locale: 'pt-BR' | 'en'): string {
  switch ((raw ?? '').toUpperCase()) {
    case 'PIX':
      return 'Pix';
    case 'CREDIT_CARD':
      return locale === 'en' ? 'Credit Card' : 'Cartão de Crédito';
    case 'BOLETO':
      return 'Boleto';
    case 'UNDEFINED':
      return locale === 'en' ? 'Flexible (Pix/Card/Boleto)' : 'Pix / Cartão / Boleto';
    default:
      return raw || '—';
  }
}

export function BillingSettingsPanel() {
  const { locale, t } = useI18n();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [preferredMethod, setPreferredMethod] = useState<BillingMethod>('UNDEFINED');
  const [confirmPlanChange, setConfirmPlanChange] = useState<'SOLO' | 'TEAM' | null>(null);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);

  const subscriptionQuery = useQuery({
    queryKey: ['billing-subscription'],
    queryFn: () => billingApi.getSubscription(),
  });

  const invoicesQuery = useQuery({
    queryKey: ['billing-invoices'],
    queryFn: () => billingApi.listInvoices(),
    enabled: Boolean(subscriptionQuery.data && !subscriptionQuery.data.billingExempt),
  });

  const invalidateBilling = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['billing-subscription'] }),
      queryClient.invalidateQueries({ queryKey: ['billing-invoices'] }),
    ]);
  };

  const checkoutMutation = useMutation({
    mutationFn: (planCode: PlanCode) =>
      billingApi.startCheckout({ planCode, billingMethod: preferredMethod }),
    onSuccess: async (res) => {
      await invalidateBilling();
      if (res.checkoutUrl) {
        window.open(res.checkoutUrl, '_blank', 'noopener,noreferrer');
        toast.success(
          locale === 'en' ? 'Invoice opened in new tab' : 'Fatura gerada!',
          locale === 'en'
            ? 'Complete payment on the hosted page. Your plan activates automatically.'
            : 'Conclua o pagamento na nova aba. O plano é ativado automaticamente assim que confirmar.'
        );
      } else {
        toast.success(
          locale === 'en' ? 'Subscription created' : 'Assinatura criada!',
          locale === 'en'
            ? 'Check the invoices table below to access your payment link.'
            : 'Confira a tabela de faturas abaixo para acessar o link de pagamento.'
        );
      }
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : t.common.errorGeneric);
    },
  });

  const changePlanMutation = useMutation({
    mutationFn: (planCode: PlanCode) =>
      billingApi.changePlan({ planCode, billingMethod: preferredMethod }),
    onSuccess: async () => {
      setConfirmPlanChange(null);
      await invalidateBilling();
      toast.success(
        locale === 'en' ? 'Plan updated' : 'Plano atualizado com sucesso!'
      );
    },
    onError: (err) => {
      setConfirmPlanChange(null);
      toast.error(err instanceof ApiError ? err.message : t.common.errorGeneric);
    },
  });

  const cancelMutation = useMutation({
    mutationFn: () => billingApi.cancelSubscription(),
    onSuccess: async () => {
      setConfirmCancelOpen(false);
      await invalidateBilling();
      toast.success(
        locale === 'en' ? 'Auto-renewal canceled' : 'Renovação automática cancelada',
        locale === 'en'
          ? 'Your access remains active until the end of the current paid period.'
          : 'Seu acesso continua ativo até o fim do período já pago.'
      );
    },
    onError: (err) => {
      setConfirmCancelOpen(false);
      toast.error(err instanceof ApiError ? err.message : t.common.errorGeneric);
    },
  });

  if (subscriptionQuery.isLoading) {
    return (
      <Card className="p-8">
        <Spinner label={t.common.loading} />
      </Card>
    );
  }

  const sub = subscriptionQuery.data;
  if (!sub) {
    return (
      <Card className="p-6 text-sm text-slate-600">
        {locale === 'en'
          ? 'Could not load subscription status.'
          : 'Não foi possível carregar os dados da assinatura.'}
      </Card>
    );
  }

  const badge = statusBadgeMeta(sub.status, sub.billingExempt, sub.daysRemainingInTrial, locale);
  const planCards = locale === 'en' ? PLAN_CARDS_EN : PLAN_CARDS_PT;
  const planDisplayName =
    sub.planCode === 'SOLO'
      ? 'Solo (R$ 39/mês)'
      : sub.planCode === 'TEAM'
        ? locale === 'en'
          ? 'Team (R$ 59/mês)'
          : 'Equipe (R$ 59/mês)'
        : sub.planCode === 'CUSTOM'
          ? locale === 'en'
            ? 'Custom'
            : 'Personalizado'
          : locale === 'en'
            ? '14-Day Free Trial'
            : 'Teste Grátis (14 dias)';

  const usagePercent = Math.min(
    100,
    Math.round((sub.activeUsersCount / Math.max(1, sub.maxActiveUsers)) * 100)
  );
  const hasActiveGatewaySub =
    !sub.billingExempt &&
    (sub.status === 'ACTIVE' || sub.status === 'PAST_DUE') &&
    sub.gatewayProvider !== 'MANUAL';

  const handlePlanAction = (targetCode: 'SOLO' | 'TEAM') => {
    if (hasActiveGatewaySub) {
      setConfirmPlanChange(targetCode);
    } else {
      checkoutMutation.mutate(targetCode);
    }
  };

  return (
    <div className="space-y-5">
      {/* Current Subscription Overview */}
      <Card className="p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
                <CreditCard className="h-4 w-4 text-blue-600" />
                {locale === 'en' ? 'Current Plan & Subscription' : 'Plano Atual & Assinatura'}
              </h2>
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badge.className}`}
              >
                {badge.label}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              {locale === 'en'
                ? 'Monthly recurring billing without lock-in. Cancel anytime with 1 click.'
                : 'Assinatura mensal sem fidelidade. Troque de plano ou cancele quando quiser.'}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            loading={subscriptionQuery.isFetching || invoicesQuery.isFetching}
            onClick={() => void invalidateBilling()}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {locale === 'en' ? 'Refresh status' : 'Atualizar status'}
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {locale === 'en' ? 'Active Plan' : 'Plano Atual'}
            </p>
            <p className="mt-1 font-display text-lg font-bold text-slate-900">{planDisplayName}</p>
            {sub.pendingPlanCode && (
              <p className="mt-1 text-xs font-medium text-blue-700">
                {locale === 'en'
                  ? `Awaiting payment for ${sub.pendingPlanCode}`
                  : `Aguardando pagamento (${sub.pendingPlanCode === 'TEAM' ? 'Equipe' : 'Solo'})`}
              </p>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <span>{locale === 'en' ? 'Active Users' : 'Usuários Ativos'}</span>
              <Users className="h-3.5 w-3.5 text-slate-400" />
            </div>
            <p className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
              {sub.activeUsersCount} / {sub.maxActiveUsers}
            </p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className={`h-full rounded-full transition-all ${
                  usagePercent >= 100 ? 'bg-amber-500' : 'bg-blue-600'
                }`}
                style={{ width: `${usagePercent}%` }}
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {sub.billingExempt
                ? locale === 'en'
                  ? 'Billing'
                  : 'Cobrança'
                : sub.status === 'TRIALING'
                  ? locale === 'en'
                    ? 'Trial ends on'
                    : 'Fim do teste grátis'
                  : sub.status === 'PAST_DUE'
                    ? locale === 'en'
                      ? 'Grace period until'
                      : 'Carência até'
                    : locale === 'en'
                      ? 'Current period ends'
                      : 'Renovação / Fim do ciclo'}
            </p>
            <p className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
              {sub.billingExempt
                ? locale === 'en'
                  ? 'Exempt'
                  : 'Isenta'
                : sub.status === 'TRIALING'
                  ? formatDate(sub.trialEndsAt, locale)
                  : sub.status === 'PAST_DUE'
                    ? formatDate(sub.gracePeriodEndsAt, locale)
                    : formatDate(sub.currentPeriodEnd, locale)}
            </p>
          </div>
        </div>

        {/* Pending checkout / overdue invoice shortcut */}
        {!sub.billingExempt && sub.latestInvoiceUrl && (sub.pendingPlanCode || sub.status === 'PAST_DUE' || sub.readOnly) && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3">
            <div className="flex items-start gap-2.5 text-xs text-blue-950">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
              <div>
                <p className="font-semibold">
                  {sub.status === 'PAST_DUE'
                    ? locale === 'en'
                      ? 'You have an open invoice ready for payment'
                      : 'Você possui uma fatura em aberto pronta para pagamento'
                    : locale === 'en'
                      ? 'Your checkout invoice is ready (Pix, Card or Boleto)'
                      : 'Sua fatura de assinatura está pronta (Pix, Cartão ou Boleto)'}
                </p>
                <p className="text-blue-800/80">
                  {locale === 'en'
                    ? 'As soon as payment confirms, your workshop plan updates automatically.'
                    : 'Assim que o pagamento for confirmado, seu plano é liberado automaticamente.'}
                </p>
              </div>
            </div>
            <a
              href={sub.latestInvoiceUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
            >
              {locale === 'en' ? 'Open invoice' : 'Abrir fatura'}
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        )}

        {/* Founder / Exempt notice */}
        {sub.billingExempt && (
          <div className="flex items-start gap-3 rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 text-xs text-indigo-950">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
            <div className="space-y-0.5">
              <p className="font-semibold">
                {locale === 'en'
                  ? 'Courtesy / Founder account active'
                  : 'Conta Fundador / Cortesia ativa'}
              </p>
              <p className="text-indigo-900/80">
                {locale === 'en'
                  ? 'This workshop is exempt from recurring billing and has full access to all Team features.'
                  : 'Esta oficina possui isenção de cobrança ativa e acesso completo a todos os recursos do plano Equipe.'}
              </p>
            </div>
          </div>
        )}
      </Card>

      {/* Plans Comparison & Checkout (hidden for exempt accounts) */}
      {!sub.billingExempt && (
        <Card className="p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                {locale === 'en' ? 'Choose or Switch Plan' : 'Escolher ou Trocar de Plano'}
              </h3>
              <p className="text-xs text-slate-500">
                {locale === 'en'
                  ? 'Pay securely via hosted invoice (Pix, Credit Card or Boleto). No card data stored here.'
                  : 'Pagamento seguro em página hospedada (Pix, Cartão ou Boleto). Sem fidelidade.'}
              </p>
            </div>

            {/* Preferred billing method pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'UNDEFINED' as BillingMethod, pt: 'Escolher na fatura', en: 'Choose on invoice' },
                  { id: 'PIX' as BillingMethod, pt: 'Pix', en: 'Pix' },
                  { id: 'CREDIT_CARD' as BillingMethod, pt: 'Cartão', en: 'Card' },
                  { id: 'BOLETO' as BillingMethod, pt: 'Boleto', en: 'Boleto' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPreferredMethod(opt.id)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    preferredMethod === opt.id
                      ? 'border-blue-600 bg-blue-50 text-blue-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {locale === 'en' ? opt.en : opt.pt}
                </button>
              ))}
            </div>
          </div>

          {!sub.gatewayConfigured && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>
                {locale === 'en'
                  ? 'Payment gateway is not configured in this environment yet.'
                  : 'O gateway de pagamento (Asaas) ainda não foi configurado neste ambiente. Configure ASAAS_API_KEY e ASAAS_WEBHOOK_TOKEN no servidor para ativar o checkout.'}
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {planCards.map((card) => {
              const isCurrentActive =
                sub.status === 'ACTIVE' && sub.planCode === card.code;
              const isDowngradeBlocked =
                card.code === 'SOLO' && sub.activeUsersCount > card.maxUsers;
              const isBusy =
                (checkoutMutation.isPending && checkoutMutation.variables === card.code) ||
                (changePlanMutation.isPending && changePlanMutation.variables === card.code);

              return (
                <div
                  key={card.code}
                  className={`flex flex-col justify-between rounded-2xl border p-5 transition-colors ${
                    card.code === 'TEAM'
                      ? 'border-blue-600 bg-white ring-1 ring-blue-600/20'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-display text-lg font-bold text-slate-900">{card.name}</h4>
                      {isCurrentActive ? (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                          {locale === 'en' ? 'Current plan' : 'Plano atual'}
                        </span>
                      ) : card.badge ? (
                        <span className="rounded-full bg-blue-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                          {card.badge}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{card.tagline}</p>

                    <div className="mt-4 flex items-baseline gap-1">
                      <span className="font-display text-3xl font-bold text-slate-900">
                        {card.priceMonthly}
                      </span>
                      <span className="text-xs font-medium text-slate-500">
                        {locale === 'en' ? '/month' : '/mês'}
                      </span>
                    </div>

                    <ul className="mt-4 space-y-2 border-t border-slate-100 pt-4">
                      {card.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2 text-xs text-slate-700">
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-5 space-y-2">
                    {isDowngradeBlocked && (
                      <p className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800">
                        {locale === 'en'
                          ? `You have ${sub.activeUsersCount} active users. Deactivate extra operators in Team first.`
                          : `Você possui ${sub.activeUsersCount} usuários ativos. Desative os operadores excedentes em Equipe para usar o Solo.`}
                      </p>
                    )}

                    <Button
                      variant={card.code === 'TEAM' ? 'primary' : 'outline'}
                      size="md"
                      className="w-full"
                      loading={isBusy}
                      disabled={
                        isCurrentActive ||
                        isDowngradeBlocked ||
                        !sub.gatewayConfigured ||
                        checkoutMutation.isPending ||
                        changePlanMutation.isPending
                      }
                      onClick={() => handlePlanAction(card.code)}
                    >
                      {isCurrentActive
                        ? locale === 'en'
                          ? 'Active Plan'
                          : 'Plano Ativo'
                        : hasActiveGatewaySub
                          ? card.code === 'TEAM'
                            ? locale === 'en'
                              ? 'Upgrade to Team'
                              : 'Fazer upgrade para Equipe'
                            : locale === 'en'
                              ? 'Switch to Solo'
                              : 'Migrar para Solo'
                          : locale === 'en'
                            ? `Subscribe ${card.name}`
                            : `Assinar ${card.name}`}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Recent Invoices */}
      {!sub.billingExempt && (
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-blue-600" />
              <h3 className="font-display text-base font-bold text-slate-900">
                {locale === 'en' ? 'Recent Invoices' : 'Faturas Recentes'}
              </h3>
            </div>
          </div>

          {invoicesQuery.isLoading ? (
            <div className="p-6">
              <Spinner />
            </div>
          ) : (invoicesQuery.data ?? []).length === 0 ? (
            <p className="px-5 py-6 text-xs text-slate-500">
              {locale === 'en'
                ? 'No invoices generated yet. Invoices will appear here once you subscribe to a plan.'
                : 'Nenhuma fatura emitida ainda. Assim que você contratar um plano, suas faturas aparecerão aqui.'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">{locale === 'en' ? 'Due date' : 'Vencimento'}</th>
                    <th className="px-4 py-3">{locale === 'en' ? 'Description' : 'Descrição'}</th>
                    <th className="px-4 py-3">{locale === 'en' ? 'Method' : 'Forma'}</th>
                    <th className="px-4 py-3 text-right">{locale === 'en' ? 'Amount' : 'Valor'}</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">{t.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {(invoicesQuery.data ?? []).map((inv) => {
                    const st = invoiceStatusBadge(inv.status, locale);
                    return (
                      <tr key={inv.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono text-xs text-slate-700">
                          {formatDate(inv.dueDate, locale)}
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-slate-900">
                          {inv.description || 'BenchOS Assinatura Mensal'}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {billingTypeLabel(inv.billingType, locale)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          {formatBRL(inv.value)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-semibold ${st.className}`}
                          >
                            {st.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {inv.invoiceUrl ? (
                            <a
                              href={inv.invoiceUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                            >
                              {locale === 'en' ? 'Open' : 'Abrir'}
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Cancel Subscription Card */}
      {hasActiveGatewaySub && (
        <Card className="flex flex-wrap items-center justify-between gap-4 border-slate-200 p-5">
          <div className="space-y-0.5">
            <h3 className="text-sm font-bold text-slate-900">
              {locale === 'en' ? 'Cancel auto-renewal' : 'Cancelar renovação automática'}
            </h3>
            <p className="text-xs text-slate-500">
              {locale === 'en'
                ? 'No cancellation fees. You keep full access until the end of your current paid period and your data is never deleted.'
                : 'Sem multa nem fidelidade. Você mantém acesso completo até o fim do período já pago e seus dados nunca são apagados.'}
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="text-red-600 hover:bg-red-50"
            onClick={() => setConfirmCancelOpen(true)}
          >
            {locale === 'en' ? 'Cancel subscription' : 'Cancelar assinatura'}
          </Button>
        </Card>
      )}

      {/* Confirm Plan Change Dialog */}
      <ConfirmDialog
        open={Boolean(confirmPlanChange)}
        onClose={() => setConfirmPlanChange(null)}
        onConfirm={() => {
          if (confirmPlanChange) {
            changePlanMutation.mutate(confirmPlanChange);
          }
        }}
        loading={changePlanMutation.isPending}
        title={
          confirmPlanChange === 'TEAM'
            ? locale === 'en'
              ? 'Upgrade to Team (R$ 59/mo)?'
              : 'Fazer upgrade para o plano Equipe (R$ 59/mês)?'
            : locale === 'en'
              ? 'Switch to Solo (R$ 39/mo)?'
              : 'Migrar para o plano Solo (R$ 39/mês)?'
        }
        description={
          confirmPlanChange === 'TEAM'
            ? locale === 'en'
              ? 'Team features (up to 5 users, commissions, analytics & branding) unlock immediately and your next recurring invoice updates to R$ 59/month.'
              : 'Os recursos do plano Equipe (até 5 usuários, comissões, indicadores e identidade visual) são liberados na hora e sua assinatura recorrente passa para R$ 59/mês.'
            : locale === 'en'
              ? 'Your recurring subscription updates to R$ 39/month (1 active user). Historical data is preserved.'
              : 'Sua assinatura recorrente passa para R$ 39/mês (1 usuário ativo). Nenhum dado histórico é apagado.'
        }
        confirmLabel={locale === 'en' ? 'Confirm change' : 'Confirmar alteração'}
      />

      {/* Confirm Cancel Dialog */}
      <ConfirmDialog
        open={confirmCancelOpen}
        onClose={() => setConfirmCancelOpen(false)}
        onConfirm={() => cancelMutation.mutate()}
        loading={cancelMutation.isPending}
        danger
        title={
          locale === 'en' ? 'Cancel recurring subscription?' : 'Cancelar assinatura recorrente?'
        }
        description={
          locale === 'en'
            ? 'No future charges will be billed. You will keep access until the end of the current paid period, after which your workshop switches to safe read-only mode.'
            : 'Nenhuma nova cobrança será gerada. Você continua com acesso completo até o fim do período atual; depois disso a oficina entra em modo somente leitura sem apagar seus dados.'
        }
        confirmLabel={locale === 'en' ? 'Yes, cancel renewal' : 'Sim, cancelar renovação'}
      />
    </div>
  );
}
