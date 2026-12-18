import { useState, type FormEvent } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { apiClient, extractErrorMessage } from '../shared/api/client';
import { AreaTicketsPage } from './AreaTicketsPage';
import { DeploymentsTab } from './DeploymentsTab';
import type { AreaTicketCard } from '../entities/ticket/model/types';

type AreaTab = 'tickets' | 'etc' | 'uat' | 'csr' | 'deployments';

interface CsrItem {
  id: string;
  areaCode: string;
  csrNumber: string;
  title: string;
  description: string;
  status: string;
  linkedTicketIds: string[];
  linkedWorkRequestIds: string[];
}

interface WorkRequestItem {
  id: string;
  areaCode: string;
  section: 'UAT' | 'ETC';
  code: string;
  title: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'APPROVED' | 'REJECTED';
  notes: string;
}

export function AreaWorkspacePage() {
  const { areaCode = 'FTS' } = useParams();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<AreaTab>('tickets');
  const [error, setError] = useState<string | null>(null);

  // CSR form state
  const [editingCsrCode, setEditingCsrCode] = useState<string | null>(null);
  const [csrNumber, setCsrNumber] = useState('');
  const [csrTitle, setCsrTitle] = useState('');
  const [csrDesc, setCsrDesc] = useState('');
  const [selectedTicketIds, setSelectedTicketIds] = useState<string[]>([]);
  const [selectedRequestIds, setSelectedRequestIds] = useState<string[]>([]);

  // UAT / ETC form state
  const [reqTitle, setReqTitle] = useState('');
  const [reqNotes, setReqNotes] = useState('');

  const { data: csrs = [] } = useQuery({
    queryKey: ['area-csrs', areaCode],
    queryFn: async () => (await apiClient.get<{ csrs: CsrItem[] }>(`/areas/${areaCode}/csrs`)).data.csrs,
    enabled: tab === 'csr',
  });

  const { data: areaTickets = [] } = useQuery({
    queryKey: ['area-tickets', areaCode],
    queryFn: async () =>
      (await apiClient.get<{ tickets: AreaTicketCard[] }>(`/areas/${areaCode}/tickets`)).data.tickets,
    enabled: tab === 'csr',
  });

  const { data: uatList = [] } = useQuery({
    queryKey: ['area-requests', areaCode, 'UAT'],
    queryFn: async () =>
      (await apiClient.get<{ requests: WorkRequestItem[] }>(`/areas/${areaCode}/work-requests?section=UAT`)).data.requests,
    enabled: tab === 'uat' || tab === 'csr',
  });

  const { data: etcList = [] } = useQuery({
    queryKey: ['area-requests', areaCode, 'ETC'],
    queryFn: async () =>
      (await apiClient.get<{ requests: WorkRequestItem[] }>(`/areas/${areaCode}/work-requests?section=ETC`)).data.requests,
    enabled: tab === 'etc' || tab === 'csr',
  });

  const activeSection = tab === 'uat' ? 'UAT' : 'ETC';
  const workRequests = tab === 'uat' ? uatList : etcList;
  const allWorkRequests = [...uatList, ...etcList];

  const createCsrMutation = useMutation({
    mutationFn: async () => {
      await apiClient.post(`/areas/${areaCode}/csrs`, {
        csrNumber,
        title: csrTitle,
        description: csrDesc,
        status: 'OPEN',
        ticketIds: selectedTicketIds,
        workRequestIds: selectedRequestIds,
      });
    },
    onSuccess: () => {
      setEditingCsrCode(null);
      setCsrNumber('');
      setCsrTitle('');
      setCsrDesc('');
      setSelectedTicketIds([]);
      setSelectedRequestIds([]);
      setError(null);
      queryClient.invalidateQueries({ queryKey: ['area-csrs', areaCode] });
    },
    onError: (err) => setError(extractErrorMessage(err, t('areaWorkspace.errSaveCsr'))),
  });

  const createReqMutation = useMutation({
    mutationFn: async () => {
      await apiClient.post(`/areas/${areaCode}/work-requests`, {
        section: activeSection,
        title: reqTitle,
        notes: reqNotes,
      });
    },
    onSuccess: () => {
      setReqTitle('');
      setReqNotes('');
      setError(null);
      queryClient.invalidateQueries({ queryKey: ['area-requests', areaCode, activeSection] });
    },
    onError: (err) => setError(extractErrorMessage(err, t('areaWorkspace.errCreateReq'))),
  });

  const updateReqStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      await apiClient.patch(`/work-requests/${id}/status`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['area-requests', areaCode, activeSection] });
    },
  });

  const tabClass = (id: AreaTab) =>
    tab === id
      ? 'pb-2.5 font-semibold text-[#1A2421] border-b-2 border-[#0F4C3A] whitespace-nowrap'
      : 'pb-2.5 text-[#5F6C68] hover:text-[#1A2421] border-b-2 border-transparent whitespace-nowrap transition';

  const onSaveCsr = (e: FormEvent) => {
    e.preventDefault();
    createCsrMutation.mutate();
  };

  const onCreateReq = (e: FormEvent) => {
    e.preventDefault();
    createReqMutation.mutate();
  };

  const toggleId = (list: string[], id: string, setter: (next: string[]) => void) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  return (
    <div className="space-y-4">
      <div>
        <Link to="/" className="text-xs text-[#5F6C68] hover:text-[#0F4C3A]">
          {t('areaWorkspace.backToOverview')}
        </Link>
        <h1 className="text-2xl font-bold text-[#1A2421]">{areaCode}</h1>
      </div>

      {/* Subpestañas Nivel 2 fieles a los mockups */}
      <div className="border-b border-[#E2E6E3] flex items-center gap-6 text-xs sm:text-[13px] overflow-x-auto">
        <button onClick={() => setTab('tickets')} className={tabClass('tickets')}>{t('areaWorkspace.tabTickets')}</button>
        <button onClick={() => setTab('etc')} className={tabClass('etc')}>ETC</button>
        <button onClick={() => setTab('uat')} className={tabClass('uat')}>UAT</button>
        <button onClick={() => setTab('csr')} className={tabClass('csr')}>CSR</button>
        <button onClick={() => setTab('deployments')} className={tabClass('deployments')}>{t('areaWorkspace.tabDeployments')}</button>
      </div>

      {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

      {tab === 'tickets' && <AreaTicketsPage />}

      {(tab === 'uat' || tab === 'etc') && (
        <section className="bg-white border border-[#E2E6E3] rounded-xl p-5 space-y-4 text-xs">
          <div>
            <h2 className="text-base font-bold text-[#1A2421]">
              {t('areaWorkspace.requestsTitle', { section: activeSection, area: areaCode })}
            </h2>
            <p className="text-[#5F6C68]">
              {t('areaWorkspace.requestsSubtitle', { section: activeSection })}
            </p>
          </div>

          <form onSubmit={onCreateReq} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <input
              required
              value={reqTitle}
              onChange={(e) => setReqTitle(e.target.value)}
              placeholder={t('areaWorkspace.reqTitlePlaceholder', { section: activeSection })}
              className="sm:col-span-2 px-3 py-2 rounded-lg border border-[#E2E6E3]"
            />
            <input
              value={reqNotes}
              onChange={(e) => setReqNotes(e.target.value)}
              placeholder={t('areaWorkspace.reqNotesPlaceholder')}
              className="px-3 py-2 rounded-lg border border-[#E2E6E3]"
            />
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0A382B] text-white font-semibold">
              {t('areaWorkspace.registerReq', { section: activeSection })}
            </button>
          </form>

          <div className="overflow-x-auto border-t border-[#E2E6E3] pt-2">
            <table className="w-full text-left">
              <thead>
                <tr className="text-[#5F6C68] border-b border-[#E2E6E3]">
                  <th className="py-2 px-3">{t('areaWorkspace.colCode')}</th>
                  <th className="py-2 px-3">{t('areaWorkspace.colTitle')}</th>
                  <th className="py-2 px-3">{t('areaWorkspace.colNotes')}</th>
                  <th className="py-2 px-3">{t('areaWorkspace.colStatus')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1EF]">
                {workRequests.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 px-3 font-mono font-bold text-[#0F4C3A]">{r.code}</td>
                    <td className="py-2.5 px-3 font-medium">{r.title}</td>
                    <td className="py-2.5 px-3 text-[#5F6C68]">{r.notes || '—'}</td>
                    <td className="py-2.5 px-3">
                      <select
                        value={r.status}
                        onChange={(e) => updateReqStatusMutation.mutate({ id: r.id, status: e.target.value })}
                        className="px-2 py-1 rounded border border-[#E2E6E3] bg-white font-semibold"
                      >
                        <option value="PENDING">{t('areaWorkspace.statusPending')}</option>
                        <option value="IN_PROGRESS">{t('areaWorkspace.statusInProgress')}</option>
                        <option value="APPROVED">{t('areaWorkspace.statusApproved')}</option>
                        <option value="REJECTED">{t('areaWorkspace.statusRejected')}</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'csr' && (
        <section className="bg-white border border-[#E2E6E3] rounded-xl p-5 space-y-4 text-xs">
          <div>
            <h2 className="text-base font-bold text-[#1A2421]">CSRs · {areaCode}</h2>
            <p className="text-[#5F6C68]">{t('areaWorkspace.csrSubtitle')}</p>
          </div>

          <form onSubmit={onSaveCsr} className="space-y-3">
            {editingCsrCode && (
              <div className="p-2.5 rounded-lg bg-[#EAF3F0] border border-[#0F4C3A]/30 flex items-center justify-between text-[#0F4C3A]">
                <span>
                  {t('areaWorkspace.editingCsr')} <strong className="font-mono">{editingCsrCode}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setEditingCsrCode(null);
                    setCsrNumber('');
                    setCsrTitle('');
                    setCsrDesc('');
                    setSelectedTicketIds([]);
                    setSelectedRequestIds([]);
                  }}
                  className="underline font-semibold"
                >
                  {t('areaWorkspace.cancelEdit')}
                </button>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <input
                required
                value={csrNumber}
                onChange={(e) => setCsrNumber(e.target.value)}
                placeholder={t('areaWorkspace.csrCodePlaceholder')}
                className="px-3 py-2 rounded-lg border border-[#E2E6E3] font-mono"
              />
              <input
                required
                value={csrTitle}
                onChange={(e) => setCsrTitle(e.target.value)}
                placeholder={t('areaWorkspace.csrTitlePlaceholder')}
                className="px-3 py-2 rounded-lg border border-[#E2E6E3]"
              />
              <input
                value={csrDesc}
                onChange={(e) => setCsrDesc(e.target.value)}
                placeholder={t('areaWorkspace.csrDescPlaceholder')}
                className="px-3 py-2 rounded-lg border border-[#E2E6E3]"
              />
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0A382B] text-white font-semibold">
                {editingCsrCode
                  ? t('areaWorkspace.saveChangesCsr', { code: editingCsrCode })
                  : t('areaWorkspace.saveCsr')}
              </button>
            </div>

            {/* Selector interactivo de Tiquetes del área */}
            <div className="p-3 rounded-lg bg-[#F7F8F7] border border-[#E2E6E3] space-y-2">
              <div className="font-semibold text-[#1A2421]">
                {t('areaWorkspace.linkTicketsTitle', { area: areaCode, count: selectedTicketIds.length })}
              </div>
              {areaTickets.length === 0 ? (
                <p className="text-[11px] text-[#5F6C68] italic">
                  {t('areaWorkspace.noTicketsInArea', { area: areaCode })}
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {areaTickets.map((item) => {
                    const active = selectedTicketIds.includes(item.ticketId);
                    return (
                      <button
                        key={item.ticketId}
                        type="button"
                        onClick={() => toggleId(selectedTicketIds, item.ticketId, setSelectedTicketIds)}
                        className={
                          active
                            ? 'px-2.5 py-1 rounded-full bg-[#0F4C3A] text-white font-semibold text-[11px]'
                            : 'px-2.5 py-1 rounded-full border border-[#E2E6E3] bg-white text-[#5F6C68] hover:border-[#0F4C3A] text-[11px]'
                        }
                      >
                        {active ? '✓ ' : '+ '}
                        {item.ticketNumber} · {item.subject.slice(0, 28)}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Selector interactivo de Solicitudes UAT/ETC */}
            <div className="p-3 rounded-lg bg-[#F7F8F7] border border-[#E2E6E3] space-y-2">
              <div className="font-semibold text-[#1A2421]">
                {t('areaWorkspace.linkRequestsTitle', { count: selectedRequestIds.length })}
              </div>
              {allWorkRequests.length === 0 ? (
                <p className="text-[11px] text-[#5F6C68] italic">
                  {t('areaWorkspace.noRequestsInArea', { area: areaCode })}
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {allWorkRequests.map((r) => {
                    const active = selectedRequestIds.includes(r.id);
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => toggleId(selectedRequestIds, r.id, setSelectedRequestIds)}
                        className={
                          active
                            ? 'px-2.5 py-1 rounded-full bg-[#0F4C3A] text-white font-semibold text-[11px]'
                            : 'px-2.5 py-1 rounded-full border border-[#E2E6E3] bg-white text-[#5F6C68] hover:border-[#0F4C3A] text-[11px]'
                        }
                      >
                        {active ? '✓ ' : '+ '}
                        {r.code} ({r.status})
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </form>

          <div className="overflow-x-auto border-t border-[#E2E6E3] pt-2">
            <table className="w-full text-left">
              <thead>
                <tr className="text-[#5F6C68] border-b border-[#E2E6E3]">
                  <th className="py-2 px-3">CSR</th>
                  <th className="py-2 px-3">{t('areaWorkspace.colTitle')}</th>
                  <th className="py-2 px-3">{t('areaWorkspace.colStatus')}</th>
                  <th className="py-2 px-3">{t('areaWorkspace.colLinks')}</th>
                  <th className="py-2 px-3 text-right">{t('areaWorkspace.colAction')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1EF]">
                {csrs.map((c) => (
                  <tr key={c.id} className="hover:bg-[#F7F8F7]">
                    <td className="py-2.5 px-3 font-mono font-bold text-[#0F4C3A]">{c.csrNumber}</td>
                    <td className="py-2.5 px-3 font-medium">{c.title}</td>
                    <td className="py-2.5 px-3">{c.status}</td>
                    <td className="py-2.5 px-3 text-[#5F6C68]">
                      {t('areaWorkspace.csrLinksSummary', {
                        tickets: c.linkedTicketIds.length,
                        requests: c.linkedWorkRequestIds.length,
                      })}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCsrCode(c.csrNumber);
                          setCsrNumber(c.csrNumber);
                          setCsrTitle(c.title);
                          setCsrDesc(c.description);
                          setSelectedTicketIds(c.linkedTicketIds);
                          setSelectedRequestIds(c.linkedWorkRequestIds);
                        }}
                        className="px-2.5 py-1 rounded-lg border border-[#0F4C3A] text-[#0F4C3A] hover:bg-[#EAF3F0] font-semibold"
                      >
                        {t('areaWorkspace.editLink')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'deployments' && <DeploymentsTab areaCode={areaCode} />}
    </div>
  );
}
