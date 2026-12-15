import { useState, type FormEvent } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, extractErrorMessage } from '../shared/api/client';
import { AreaTicketsPage } from './AreaTicketsPage';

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
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<AreaTab>('tickets');
  const [error, setError] = useState<string | null>(null);

  // CSR form state
  const [csrNumber, setCsrNumber] = useState('');
  const [csrTitle, setCsrTitle] = useState('');
  const [csrDesc, setCsrDesc] = useState('');

  // UAT / ETC form state
  const [reqTitle, setReqTitle] = useState('');
  const [reqNotes, setReqNotes] = useState('');

  const { data: csrs = [] } = useQuery({
    queryKey: ['area-csrs', areaCode],
    queryFn: async () => (await apiClient.get<{ csrs: CsrItem[] }>(`/areas/${areaCode}/csrs`)).data.csrs,
    enabled: tab === 'csr',
  });

  const activeSection = tab === 'uat' ? 'UAT' : 'ETC';
  const { data: workRequests = [] } = useQuery({
    queryKey: ['area-requests', areaCode, activeSection],
    queryFn: async () =>
      (await apiClient.get<{ requests: WorkRequestItem[] }>(`/areas/${areaCode}/work-requests?section=${activeSection}`)).data.requests,
    enabled: tab === 'uat' || tab === 'etc',
  });

  const createCsrMutation = useMutation({
    mutationFn: async () => {
      await apiClient.post(`/areas/${areaCode}/csrs`, {
        csrNumber,
        title: csrTitle,
        description: csrDesc,
        status: 'OPEN',
      });
    },
    onSuccess: () => {
      setCsrNumber('');
      setCsrTitle('');
      setCsrDesc('');
      setError(null);
      queryClient.invalidateQueries({ queryKey: ['area-csrs', areaCode] });
    },
    onError: (err) => setError(extractErrorMessage(err, 'No se pudo guardar el CSR')),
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
    onError: (err) => setError(extractErrorMessage(err, 'No se pudo crear la solicitud')),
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

  return (
    <div className="space-y-4">
      <div>
        <Link to="/" className="text-xs text-[#5F6C68] hover:text-[#0F4C3A]">
          ← Vista general
        </Link>
        <h1 className="text-2xl font-bold text-[#1A2421]">{areaCode}</h1>
      </div>

      {/* Subpestañas Nivel 2 fieles a los mockups */}
      <div className="border-b border-[#E2E6E3] flex items-center gap-6 text-xs sm:text-[13px] overflow-x-auto">
        <button onClick={() => setTab('tickets')} className={tabClass('tickets')}>Tiquetes</button>
        <button onClick={() => setTab('etc')} className={tabClass('etc')}>ETC</button>
        <button onClick={() => setTab('uat')} className={tabClass('uat')}>UAT</button>
        <button onClick={() => setTab('csr')} className={tabClass('csr')}>CSR</button>
        <button onClick={() => setTab('deployments')} className={tabClass('deployments')}>Despliegues</button>
      </div>

      {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

      {tab === 'tickets' && <AreaTicketsPage />}

      {(tab === 'uat' || tab === 'etc') && (
        <section className="bg-white border border-[#E2E6E3] rounded-xl p-5 space-y-4 text-xs">
          <div>
            <h2 className="text-base font-bold text-[#1A2421]">Solicitudes {activeSection} · {areaCode}</h2>
            <p className="text-[#5F6C68]">Registra y aprueba validaciones {activeSection} que alimentan el semáforo de Despliegues.</p>
          </div>

          <form onSubmit={onCreateReq} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <input
              required
              value={reqTitle}
              onChange={(e) => setReqTitle(e.target.value)}
              placeholder={`Título de solicitud ${activeSection} *`}
              className="sm:col-span-2 px-3 py-2 rounded-lg border border-[#E2E6E3]"
            />
            <input
              value={reqNotes}
              onChange={(e) => setReqNotes(e.target.value)}
              placeholder="Notas / ambiente (opcional)"
              className="px-3 py-2 rounded-lg border border-[#E2E6E3]"
            />
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0A382B] text-white font-semibold">
              + Registrar {activeSection}
            </button>
          </form>

          <div className="overflow-x-auto border-t border-[#E2E6E3] pt-2">
            <table className="w-full text-left">
              <thead>
                <tr className="text-[#5F6C68] border-b border-[#E2E6E3]">
                  <th className="py-2 px-3">Código</th>
                  <th className="py-2 px-3">Título</th>
                  <th className="py-2 px-3">Notas</th>
                  <th className="py-2 px-3">Estado</th>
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
                        <option value="PENDING">Pendiente</option>
                        <option value="IN_PROGRESS">En validación</option>
                        <option value="APPROVED">Aprobado</option>
                        <option value="REJECTED">Rechazado</option>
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
            <p className="text-[#5F6C68]">Registra CSRs locales o sincronízalos desde GitLab API v4.</p>
          </div>

          <form onSubmit={onSaveCsr} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <input
              required
              value={csrNumber}
              onChange={(e) => setCsrNumber(e.target.value)}
              placeholder="Código CSR (ej. CSR-OP-0128)"
              className="px-3 py-2 rounded-lg border border-[#E2E6E3] font-mono"
            />
            <input
              required
              value={csrTitle}
              onChange={(e) => setCsrTitle(e.target.value)}
              placeholder="Título del CSR *"
              className="px-3 py-2 rounded-lg border border-[#E2E6E3]"
            />
            <input
              value={csrDesc}
              onChange={(e) => setCsrDesc(e.target.value)}
              placeholder="Descripción breve"
              className="px-3 py-2 rounded-lg border border-[#E2E6E3]"
            />
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0A382B] text-white font-semibold">
              + Guardar CSR
            </button>
          </form>

          <div className="overflow-x-auto border-t border-[#E2E6E3] pt-2">
            <table className="w-full text-left">
              <thead>
                <tr className="text-[#5F6C68] border-b border-[#E2E6E3]">
                  <th className="py-2 px-3">CSR</th>
                  <th className="py-2 px-3">Título</th>
                  <th className="py-2 px-3">Estado</th>
                  <th className="py-2 px-3">Vinculaciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1EF]">
                {csrs.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2.5 px-3 font-mono font-bold text-[#0F4C3A]">{c.csrNumber}</td>
                    <td className="py-2.5 px-3 font-medium">{c.title}</td>
                    <td className="py-2.5 px-3">{c.status}</td>
                    <td className="py-2.5 px-3 text-[#5F6C68]">
                      {c.linkedTicketIds.length} tiquetes · {c.linkedWorkRequestIds.length} UAT/ETC
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'deployments' && (
        <section className="bg-white border border-[#E2E6E3] rounded-xl p-6 text-xs text-[#5F6C68]">
          El módulo de <strong>Despliegues, Semáforo Release Readiness y Notas de Versión (.docx)</strong> se implementa en la <strong>Fase 4</strong>.
        </section>
      )}
    </div>
  );
}
