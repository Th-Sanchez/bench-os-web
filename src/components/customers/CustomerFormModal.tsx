'use client';

import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2, MapPin } from 'lucide-react';
import { Button, Field, Modal, inputClassName } from '@/components/ui/Primitives';
import { useToast } from '@/components/ui/ToastProvider';
import { customersApi } from '@/lib/api/endpoints';
import { ApiError } from '@/lib/api/http';
import { useI18n } from '@/lib/i18n/I18nProvider';
import type { CustomerResponse } from '@/lib/types/api';
import { lookupViaCep, maskCepBR } from '@/lib/utils/address';
import { maskCpfCnpj, maskPhoneBR, unmaskCpfCnpj, unmaskDigits } from '@/lib/utils/masks';

function CustomerFormInner({
  onClose,
  customer,
  onSaved,
}: {
  onClose: () => void;
  customer?: CustomerResponse | null;
  onSaved?: (saved: CustomerResponse) => void;
}) {
  const { locale, t } = useI18n();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [name, setName] = useState(customer?.name ?? '');
  const [phone, setPhone] = useState(customer?.phone ? maskPhoneBR(customer.phone) : '');
  const [document, setDocument] = useState(customer?.document ? maskCpfCnpj(customer.document) : '');
  const [notes, setNotes] = useState(customer?.notes ?? '');
  const [zipCode, setZipCode] = useState(customer?.zipCode ? maskCepBR(customer.zipCode) : '');
  const [street, setStreet] = useState(customer?.street ?? '');
  const [streetNumber, setStreetNumber] = useState(customer?.streetNumber ?? '');
  const [addressComplement, setAddressComplement] = useState(customer?.addressComplement ?? '');
  const [neighborhood, setNeighborhood] = useState(customer?.neighborhood ?? '');
  const [city, setCity] = useState(customer?.city ?? '');
  const [stateUf, setStateUf] = useState(customer?.state ?? '');
  const [lookingUpCep, setLookingUpCep] = useState(false);

  async function handleCepChange(rawValue: string) {
    const masked = maskCepBR(rawValue);
    setZipCode(masked);
    const digits = unmaskDigits(masked);
    if (digits.length === 8) {
      setLookingUpCep(true);
      const result = await lookupViaCep(digits);
      setLookingUpCep(false);
      if (result) {
        if (result.street) setStreet(result.street);
        if (result.neighborhood) setNeighborhood(result.neighborhood);
        if (result.city) setCity(result.city);
        if (result.state) setStateUf(result.state);
      }
    }
  }

  const mutation = useMutation({
    mutationFn: () => {
      const payload = {
        name: name.trim(),
        phone: unmaskDigits(phone),
        document: unmaskCpfCnpj(document) || undefined,
        notes: notes.trim() || undefined,
        zipCode: unmaskDigits(zipCode) || undefined,
        street: street.trim() || undefined,
        streetNumber: streetNumber.trim() || undefined,
        addressComplement: addressComplement.trim() || undefined,
        neighborhood: neighborhood.trim() || undefined,
        city: city.trim() || undefined,
        state: stateUf.trim().toUpperCase().slice(0, 2) || undefined,
      };
      return customer ? customersApi.update(customer.id, payload) : customersApi.create(payload);
    },
    onSuccess: async (saved) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['customers'] }),
        queryClient.invalidateQueries({ queryKey: ['customer', saved.id] }),
      ]);
      toast.success(
        customer
          ? locale === 'en'
            ? 'Customer updated'
            : 'Cliente atualizado'
          : locale === 'en'
            ? 'Customer created'
            : 'Cliente cadastrado'
      );
      onSaved?.(saved);
      onClose();
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : t.common.errorGeneric);
    },
  });

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim() || unmaskDigits(phone).length < 10) {
      toast.warning(
        locale === 'en'
          ? 'Please enter name and valid phone number'
          : 'Informe nome e telefone válido (com DDD)'
      );
      return;
    }
    mutation.mutate();
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={
        customer
          ? locale === 'en'
            ? 'Edit Customer'
            : 'Editar Cliente'
          : locale === 'en'
            ? 'New Customer'
            : 'Novo Cliente'
      }
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            {t.common.cancel}
          </Button>
          <Button
            variant="primary"
            loading={mutation.isPending}
            onClick={() => mutation.mutate()}
            disabled={!name.trim() || unmaskDigits(phone).length < 10}
          >
            {t.common.save}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label={locale === 'en' ? 'Full name' : 'Nome completo'} required>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Maria Oliveira"
            className={inputClassName}
          />
        </Field>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label={locale === 'en' ? 'Phone / WhatsApp' : 'Telefone / WhatsApp'} required>
            <input
              type="text"
              required
              value={phone}
              onChange={(e) => setPhone(maskPhoneBR(e.target.value))}
              placeholder="(11) 99999-9999"
              className={`${inputClassName} font-mono`}
            />
          </Field>
          <Field label={`CPF / CNPJ (${t.common.optional})`}>
            <input
              type="text"
              value={document}
              onChange={(e) => setDocument(maskCpfCnpj(e.target.value))}
              placeholder="000.000.000-00"
              className={`${inputClassName} font-mono`}
            />
          </Field>
        </div>

        {/* Optional Address Section (Origin & Marketing Map) */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <MapPin className="h-3.5 w-3.5 text-blue-600" />
              {locale === 'en'
                ? 'Address / Origin (optional)'
                : 'Endereço / Bairro (opcional · mapa de marketing)'}
            </p>
            {lookingUpCep && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600">
                <Loader2 className="h-3 w-3 animate-spin" />
                {locale === 'en' ? 'Looking up ZIP...' : 'Buscando CEP...'}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-4">
              <Field label="CEP">
                <input
                  type="text"
                  inputMode="numeric"
                  value={zipCode}
                  onChange={(e) => void handleCepChange(e.target.value)}
                  placeholder="00000-000"
                  maxLength={9}
                  className={`${inputClassName} font-mono bg-white`}
                />
              </Field>
            </div>
            <div className="sm:col-span-8">
              <Field label={locale === 'en' ? 'Neighborhood' : 'Bairro'}>
                <input
                  type="text"
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  placeholder={locale === 'en' ? 'e.g. Downtown' : 'Ex: Centro, Moema...'}
                  maxLength={100}
                  className={`${inputClassName} bg-white`}
                />
              </Field>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-9">
              <Field label={locale === 'en' ? 'Street' : 'Rua / Avenida'}>
                <input
                  type="text"
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  placeholder={locale === 'en' ? 'Street name' : 'Rua das Flores'}
                  maxLength={160}
                  className={`${inputClassName} bg-white`}
                />
              </Field>
            </div>
            <div className="sm:col-span-3">
              <Field label={locale === 'en' ? 'Number' : 'Número'}>
                <input
                  type="text"
                  value={streetNumber}
                  onChange={(e) => setStreetNumber(e.target.value)}
                  placeholder="123"
                  maxLength={24}
                  className={`${inputClassName} font-mono bg-white`}
                />
              </Field>
            </div>
          </div>

          <Field
            label={
              locale === 'en'
                ? `Complement / Apt (${t.common.optional})`
                : `Complemento (${t.common.optional})`
            }
          >
            <input
              type="text"
              value={addressComplement}
              onChange={(e) => setAddressComplement(e.target.value)}
              placeholder={
                locale === 'en' ? 'e.g. Apt 4B, Suite 200...' : 'Ex: Apto 42, Bloco B, Fundos...'
              }
              maxLength={120}
              className={`${inputClassName} bg-white`}
            />
          </Field>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-9">
              <Field label={locale === 'en' ? 'City' : 'Cidade'}>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="São Paulo"
                  maxLength={100}
                  className={`${inputClassName} bg-white`}
                />
              </Field>
            </div>
            <div className="sm:col-span-3">
              <Field label="UF">
                <input
                  type="text"
                  value={stateUf}
                  onChange={(e) => setStateUf(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2))}
                  placeholder="SP"
                  maxLength={2}
                  className={`${inputClassName} font-mono uppercase bg-white`}
                />
              </Field>
            </div>
          </div>
        </div>

        <Field label={locale === 'en' ? 'Notes' : 'Observações'}>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={
              locale === 'en'
                ? 'Preferred contact time or notes...'
                : 'Referência, horário preferido ou observações...'
            }
            className={inputClassName}
          />
        </Field>
      </form>
    </Modal>
  );
}

export function CustomerFormModal({
  open,
  onClose,
  customer,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  customer?: CustomerResponse | null;
  onSaved?: (saved: CustomerResponse) => void;
}) {
  if (!open) return null;
  return (
    <CustomerFormInner
      key={customer?.id ?? 'new'}
      onClose={onClose}
      customer={customer}
      onSaved={onSaved}
    />
  );
}
