'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Compass, MapPin, RefreshCw, Sparkles, Store, Users } from 'lucide-react';
import { CustomerOriginsMap } from '@/components/customers/CustomerOriginsMap';
import { Button, Card, EmptyState, Spinner } from '@/components/ui/Primitives';
import { useToast } from '@/components/ui/ToastProvider';
import { customersApi } from '@/lib/api/endpoints';
import { ApiError } from '@/lib/api/http';
import { useI18n } from '@/lib/i18n/I18nProvider';

export function CustomerOriginsPanel() {
  const { locale, t } = useI18n();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [focusedRegion, setFocusedRegion] = useState<{
    lat: number;
    lng: number;
    label: string;
  } | null>(null);

  const originsQuery = useQuery({
    queryKey: ['customers', 'origins'],
    queryFn: () => customersApi.getOrigins(),
  });

  const geocodeMutation = useMutation({
    mutationFn: () => customersApi.geocodeMissing(),
    onSuccess: async (res) => {
      await queryClient.invalidateQueries({ queryKey: ['customers'] });
      if (res.geocodedCount > 0) {
        toast.success(
          locale === 'en'
            ? `${res.geocodedCount} customer(s) pinned on the map!`
            : `${res.geocodedCount} cliente(s) localizado(s) no mapa!`
        );
      } else {
        toast.info(
          locale === 'en'
            ? 'No new coordinates resolved. Try adding city or ZIP code.'
            : 'Nenhuma nova coordenada encontrada. Tente informar cidade ou CEP no cliente.'
        );
      }
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : t.common.errorGeneric);
    },
  });

  if (originsQuery.isLoading) {
    return <Spinner label={t.common.loading} />;
  }

  const data = originsQuery.data;
  if (!data) {
    return <EmptyState title={t.common.errorGeneric} />;
  }

  const coveragePct =
    data.totalCustomers > 0
      ? Math.round((data.customersWithAddress / data.totalCustomers) * 100)
      : 0;
  const topNeighborhood = data.neighborhoods[0] ?? null;

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Users className="h-3.5 w-3.5 text-blue-600" />
            {locale === 'en' ? 'Customers with Address' : 'Clientes com Endereço'}
          </p>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {data.customersWithAddress}
            </span>
            <span className="text-xs font-medium text-slate-500">
              / {data.totalCustomers} ({coveragePct}%)
            </span>
          </div>
        </Card>

        <Card className="p-4">
          <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <MapPin className="h-3.5 w-3.5 text-emerald-600" />
            {locale === 'en' ? 'Neighborhoods Reached' : 'Bairros Atendidos'}
          </p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {data.neighborhoods.length}
          </p>
        </Card>

        <Card className="p-4">
          <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            {locale === 'en' ? 'Top Neighborhood' : 'Bairro Líder (Marketing)'}
          </p>
          <p className="mt-1 truncate font-display text-lg font-bold text-slate-900">
            {topNeighborhood
              ? `${topNeighborhood.neighborhood} (${topNeighborhood.customerCount})`
              : '—'}
          </p>
        </Card>
      </div>

      {/* Interactive Map + Rankings */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Map Column */}
        <Card className="p-4 space-y-3 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
                <Compass className="h-4 w-4 text-blue-600" />
                {locale === 'en' ? 'Customer Origin Map' : 'Mapa de Origem dos Clientes'}
              </h2>
              <p className="text-xs text-slate-500">
                {locale === 'en'
                  ? `${data.mappedCustomers} customer(s) plotted · Larger circles show higher concentration`
                  : `${data.mappedCustomers} cliente(s) no mapa · Círculos maiores indicam maior concentração`}
              </p>
            </div>

            {data.unmappedWithAddress > 0 && (
              <Button
                variant="outline"
                size="sm"
                loading={geocodeMutation.isPending}
                onClick={() => geocodeMutation.mutate()}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {locale === 'en'
                  ? `Pin ${data.unmappedWithAddress} on map`
                  : `Localizar ${data.unmappedWithAddress} no mapa`}
              </Button>
            )}
          </div>

          <CustomerOriginsMap
            points={data.points}
            neighborhoods={data.neighborhoods}
            workshop={data.workshop}
            focusedRegion={focusedRegion}
            locale={locale}
          />

          {/* Map Legend & Workshop Reference Status */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              {data.workshop?.latitude != null && data.workshop?.longitude != null ? (
                <button
                  type="button"
                  onClick={() => {
                    if (data.workshop?.latitude != null && data.workshop?.longitude != null) {
                      setFocusedRegion({
                        lat: data.workshop.latitude,
                        lng: data.workshop.longitude,
                        label: '__workshop__',
                      });
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-2.5 py-1 font-semibold text-orange-800 transition-colors hover:bg-orange-100"
                >
                  <Store className="h-3.5 w-3.5 text-orange-600" />
                  {locale === 'en' ? 'Your workshop' : 'Sua oficina'}
                </button>
              ) : (
                <Link
                  href="/settings"
                  className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-orange-300 bg-orange-50/60 px-2.5 py-1 font-medium text-orange-800 transition-colors hover:bg-orange-100"
                >
                  <Store className="h-3.5 w-3.5 text-orange-600" />
                  {data.workshop?.address
                    ? locale === 'en'
                      ? 'Workshop address not found — check city/ZIP in Settings'
                      : 'Endereço da oficina não localizado — confira cidade/CEP em Configurações'
                    : locale === 'en'
                      ? 'Add workshop address in Settings to pin your reference'
                      : 'Cadastre o endereço da oficina em Configurações para vê-la no mapa'}
                </Link>
              )}

              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <span className="h-2.5 w-2.5 rounded-full border-2 border-white bg-blue-600 shadow-sm ring-1 ring-blue-300" />
                {locale === 'en' ? 'Customers' : 'Clientes'}
              </span>
            </div>
          </div>
        </Card>

        {/* Rankings Column */}
        <div className="space-y-4 lg:col-span-5">
          <Card className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
                <MapPin className="h-4 w-4 text-blue-600" />
                {locale === 'en' ? 'Top Neighborhoods' : 'Ranking por Bairro'}
              </h3>
              <span className="text-[11px] text-slate-400">
                {locale === 'en' ? 'Click to focus map' : 'Clique para focar no mapa'}
              </span>
            </div>

            {data.neighborhoods.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                {locale === 'en'
                  ? 'Fill in the neighborhood or ZIP code on customers to see where your demand comes from.'
                  : 'Preencha o bairro ou CEP no cadastro de clientes para descobrir de onde vêm seus serviços.'}
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
                {data.neighborhoods.map((item) => {
                  const canFocus = item.centerLat != null && item.centerLng != null;
                  const isFocused = focusedRegion?.label === item.neighborhood;
                  return (
                    <button
                      key={`${item.neighborhood}-${item.city ?? ''}-${item.state ?? ''}`}
                      type="button"
                      disabled={!canFocus}
                      onClick={() => {
                        if (item.centerLat != null && item.centerLng != null) {
                          setFocusedRegion({
                            lat: item.centerLat,
                            lng: item.centerLng,
                            label: item.neighborhood,
                          });
                        }
                      }}
                      className={`w-full rounded-xl border p-2.5 text-left transition-colors ${
                        isFocused
                          ? 'border-blue-500 bg-blue-50/70'
                          : canFocus
                            ? 'border-slate-200 bg-white hover:border-blue-300 hover:bg-slate-50'
                            : 'border-slate-100 bg-slate-50/60 cursor-default'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <span className="font-bold text-slate-900">{item.neighborhood}</span>
                          {item.city && (
                            <span className="ml-1.5 text-slate-500">
                              · {item.city}
                              {item.state ? `-${item.state}` : ''}
                            </span>
                          )}
                        </div>
                        <span className="shrink-0 font-mono font-bold text-blue-700">
                          {item.customerCount}{' '}
                          <span className="font-normal text-slate-500">
                            ({item.sharePercent.toFixed(0)}%)
                          </span>
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-blue-600"
                          style={{ width: `${Math.min(100, Math.max(6, item.sharePercent))}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </Card>

          <Card className="p-4 space-y-3">
            <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
              <Building2 className="h-4 w-4 text-slate-500" />
              {locale === 'en' ? 'By City' : 'Por Cidade'}
            </h3>
            {data.cities.length === 0 ? (
              <p className="text-xs text-slate-500">
                {locale === 'en' ? 'No cities recorded yet.' : 'Nenhuma cidade cadastrada ainda.'}
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {data.cities.map((c) => (
                  <span
                    key={`${c.city}-${c.state ?? ''}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700"
                  >
                    {c.city}
                    {c.state ? ` - ${c.state}` : ''}
                    <span className="rounded-full bg-blue-600 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                      {c.customerCount}
                    </span>
                  </span>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
