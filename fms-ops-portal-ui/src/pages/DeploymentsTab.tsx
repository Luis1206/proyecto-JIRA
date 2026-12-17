import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Plus, Search } from 'lucide-react';
import { apiClient, extractErrorMessage } from '../shared/api/client';

interface ChecklistItem {
  id: string;
  phase: 'PRE' | 'POST';
  label: string;
  checked: boolean;
}

interface DeploymentItem {
  id: string;
  areaCode: string;
  version: string;
  environment: 'DEV' | 'EDU' | 'PROD';
  description: string;
  ownerName: string | null;
  plannedDate: string;
  status: 'SCHEDULED' | 'IN_VALIDATION' | 'COMPLETED';
  readinessStatus: 'GREEN' | 'AMBER' | 'RED';
  readinessSummary: string;
  linkedCsrIds: string[];
  checklist: ChecklistItem[];
}

interface CsrOption {
  id: string;
  csrNumber: string;
  title: string;
  status: string;
}

const ENV_META: Record<string, { label: string; badge: string }> = {
  PROD: { label: 'Producción', badge: 'bg-purple-50 text-purple-800 border-purple-200' },
  EDU: { label: 'Educación / UAT', badge: 'bg-sky-50 text-sky-800 border-sky-200' },
  DEV: { label: 'Desarrollo', badge: 'bg-slate-100 text-slate-700 border-slate-200' },
};

const STATUS_LABELS: Record<string, string> = {
  SCHEDULED: 'Programado',
  IN_VALIDATION: 'En validación',
  COMPLETED: 'Completado',
};

export function DeploymentsTab({ areaCode }: { areaCode: string }) {
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<'ALL' | 'SCHEDULED' | 'IN_VALIDATION' | 'COMPLETED'>('ALL');
  const [envFilter, setEnvFilter] = useState<'ALL' | 'DEV' | 'EDU' | 'PROD'>('ALL');
  const [search, setSearch] = useState('');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [showNotesModal, setShowNotesModal] = useState(false);

  // New deployment modal state
  const [version, setVersion] = useState('');
  const [environment, setEnvironment] = useState<'DEV' | 'EDU' | 'PROD'>('EDU');
  const [plannedDate, setPlannedDate] = useState(new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [csrSearch, setCsrSearch] = useState('');
  const [selectedCsrIds, setSelectedCsrIds] = useState<string[]>([]);

  // Release Notes .docx preview options
  const [secSummary, setSecSummary] = useState(true);
  const [secCsrs, setSecCsrs] = useState(true);
  const [secTickets, setSecTickets] = useState(true);
  const [secUat, setSecUat] = useState(true);
  const [secRollback, setSecRollback] = useState(true);
  const [customNote, setCustomNote] = useState('Ventana de despliegue coordinada con monitoreo central (01:00 - 02:00 AM).');
  const [error, setError] = useState<string | null>(null);

  const { data: deployments = [] } = useQuery({
    queryKey: ['area-deployments', areaCode],
    queryFn: async () =>
      (await apiClient.get<{ deployments: DeploymentItem[] }>(`/areas/${areaCode}/deployments`)).data.deployments,
  });

  const { data: csrs = [] } = useQuery({
    queryKey: ['area-csrs', areaCode],
    queryFn: async () => (await apiClient.get<{ csrs: CsrOption[] }>(`/areas/${areaCode}/csrs`)).data.csrs,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['area-deployments', areaCode] });

  const createMutation = useMutation({
    mutationFn: async () => {
      await apiClient.post(`/areas/${areaCode}/deployments`, {
        version,
        environment,
        description,
        plannedDate,
        csrIds: selectedCsrIds,
      });
    },
    onSuccess: () => {
      setShowNewModal(false);
      setVersion('');
      setDescription('');
      setSelectedCsrIds([]);
      setCsrSearch('');
      setError(null);
      refresh();
    },
    onError: (err) => setError(extractErrorMessage(err, 'No se pudo crear el despliegue')),
  });

  const toggleCheckMutation = useMutation({
    mutationFn: async ({ depId, itemId }: { depId: string; itemId: string }) => {
      await apiClient.patch(`/deployments/${depId}/checklist/${itemId}/toggle`);
    },
    onSuccess: refresh,
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ depId, status }: { depId: string; status: string }) => {
      await apiClient.patch(`/deployments/${depId}/status`, { status });
    },
    onSuccess: refresh,
  });

  const downloadDocx = async (dep: DeploymentItem) => {
    const res = await apiClient.post(
      `/deployments/${dep.id}/release-notes/docx`,
      {
        includeSummary: secSummary,
        includeCsrs: secCsrs,
        includeTickets: secTickets,
        includeUat: secUat,
        includeRollback: secRollback,
        customNote,
      },
      { responseType: 'blob' }
    );
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const a = document.createElement('a');
    a.href = url;
    a.download = `ReleaseNotes_${dep.version}.docx`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const readyCount = deployments.filter((d) => d.readinessStatus === 'GREEN').length;
  const warnCount = deployments.filter((d) => d.readinessStatus === 'AMBER').length;
  const blockedCount = deployments.filter((d) => d.readinessStatus === 'RED').length;

  const filtered = deployments.filter((d) => {
    if (statusFilter !== 'ALL' && d.status !== statusFilter) return false;
    if (envFilter !== 'ALL' && d.environment !== envFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      if (!`${d.version} ${d.description} ${d.ownerName ?? ''}`.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const selected = deployments.find((d) => d.id === selectedId) ?? null;

  const readinessBadge = (d: DeploymentItem) => {
    if (d.readinessStatus === 'GREEN') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold text-[11px]">
          <span className="w-2 h-2 rounded-full bg-emerald-600" /> Listo · {d.linkedCsrIds.length} CSR
        </span>
      );
    }
    if (d.readinessStatus === 'RED') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-50 text-red-800 border border-red-200 font-semibold text-[11px]">
          <span className="w-2 h-2 rounded-full bg-red-600" /> Bloqueado · {d.linkedCsrIds.length} CSR
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-semibold text-[11px]">
        <span className="w-2 h-2 rounded-full bg-amber-500" /> Pendiente UAT/QA · {d.linkedCsrIds.length} CSR
      </span>
    );
  };

  const onCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    createMutation.mutate();
  };

  return (
    <div className="space-y-4 text-xs">
      {/* KPIs superiores */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <div className="bg-white border border-[#E2E6E3] rounded-lg px-3 py-1.5 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-600" />
          <span className="text-[#5F6C68]">Listos para salir:</span>
          <strong className="text-emerald-700">{readyCount}</strong>
        </div>
        <div className="bg-white border border-[#E2E6E3] rounded-lg px-3 py-1.5 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-amber-500" />
          <span className="text-[#5F6C68]">Pendiente UAT:</span>
          <strong className="text-amber-700">{warnCount}</strong>
        </div>
        <div className="bg-white border border-[#E2E6E3] rounded-lg px-3 py-1.5 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-red-600" />
          <span className="text-[#5F6C68]">Con bloqueos:</span>
          <strong className="text-red-700">{blockedCount}</strong>
        </div>
      </div>

      {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700">{error}</div>}

      {/* Tarjeta blanca principal */}
      <section className="bg-white border border-[#E2E6E3] rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#1A2421]">Despliegues</h2>
            <p className="text-[#5F6C68] mt-0.5">
              Haz clic sobre cualquier despliegue para revisar su semáforo de preparación, checklist y generar notas de versión (.docx).
            </p>
          </div>
          <button
            onClick={() => setShowNewModal(true)}
            className="self-start sm:self-auto px-4 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0A382B] text-white font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> Nuevo despliegue
          </button>
        </div>

        {/* Filtros por estado, entorno y búsqueda */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {[
              ['ALL', 'Todos', deployments.length],
              ['SCHEDULED', 'Programado', deployments.filter((d) => d.status === 'SCHEDULED').length],
              ['IN_VALIDATION', 'En validación', deployments.filter((d) => d.status === 'IN_VALIDATION').length],
              ['COMPLETED', 'Completado', deployments.filter((d) => d.status === 'COMPLETED').length],
            ].map(([key, label, count]) => (
              <button
                key={String(key)}
                onClick={() => setStatusFilter(key as typeof statusFilter)}
                className={
                  statusFilter === key
                    ? 'px-3 py-1.5 rounded-lg border border-[#0F4C3A] bg-[#EAF3F0]/60 text-[#0F4C3A] font-semibold'
                    : 'px-3 py-1.5 rounded-lg border border-[#E2E6E3] bg-white text-[#5F6C68] hover:bg-gray-50'
                }
              >
                {label} <strong className="ml-1">{count}</strong>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={envFilter}
              onChange={(e) => setEnvFilter(e.target.value as typeof envFilter)}
              className="px-3 py-1.5 rounded-lg border border-[#E2E6E3] bg-white"
            >
              <option value="ALL">Todos los entornos</option>
              <option value="DEV">Desarrollo</option>
              <option value="EDU">Educación / UAT</option>
              <option value="PROD">Producción</option>
            </select>

            <div className="relative min-w-[210px]">
              <Search className="w-3.5 h-3.5 text-[#5F6C68] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar versión o responsable..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#E2E6E3] bg-[#F8F9FA] focus:bg-white focus:outline-none focus:border-[#0F4C3A]"
              />
            </div>
          </div>
        </div>

        {/* Tabla enriquecida */}
        <div className="overflow-x-auto border-t border-[#E2E6E3]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E6E3] text-[#5F6C68] bg-[#F8F9FA]/60">
                <th className="py-3 px-3">Área</th>
                <th className="py-3 px-3">Versión</th>
                <th className="py-3 px-3">Entorno</th>
                <th className="py-3 px-3">Descripción</th>
                <th className="py-3 px-3">Responsable</th>
                <th className="py-3 px-3">Semáforo Release Readiness</th>
                <th className="py-3 px-3">Fecha</th>
                <th className="py-3 px-3 text-right">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1EF]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-[#5F6C68]">
                    No se encontraron despliegues con los filtros actuales.
                  </td>
                </tr>
              ) : (
                filtered.map((d) => {
                  const envMeta = ENV_META[d.environment] ?? ENV_META.DEV;
                  return (
                    <tr key={d.id} onClick={() => setSelectedId(d.id)} className="hover:bg-[#F8F9FA] cursor-pointer transition">
                      <td className="py-3 px-3 font-medium">{d.areaCode}</td>
                      <td className="py-3 px-3 font-bold text-[#1A2421]">{d.version}</td>
                      <td className="py-3 px-3">
                        <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${envMeta.badge}`}>
                          {envMeta.label}
                        </span>
                      </td>
                      <td className="py-3 px-3 max-w-md truncate">{d.description || '—'}</td>
                      <td className="py-3 px-3 text-[#5F6C68]">{d.ownerName ?? 'Equipo'}</td>
                      <td className="py-3 px-3">{readinessBadge(d)}</td>
                      <td className="py-3 px-3">{d.plannedDate}</td>
                      <td className="py-3 px-3 text-right font-semibold text-[#0F4C3A]">
                        {STATUS_LABELS[d.status] ?? d.status} ›
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* MODAL 1: DETALLE DEL DESPLIEGUE */}
      {selected && !showNotesModal && (
        <div className="fixed inset-0 bg-[#4A5552]/65 z-40 flex items-center justify-center p-4 overflow-y-auto" onClick={() => setSelectedId(null)}>
          <div className="bg-white rounded-2xl border border-[#E2E6E3] shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="px-6 py-4 border-b border-[#EEF1EF] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <h2 className="text-xl font-bold text-[#1A2421]">{selected.version}</h2>
                <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${(ENV_META[selected.environment] ?? ENV_META.DEV).badge}`}>
                  {(ENV_META[selected.environment] ?? ENV_META.DEV).label}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowNotesModal(true)}
                  className="px-3.5 py-1.5 rounded-lg bg-[#0F4C3A] hover:bg-[#0A382B] text-white font-semibold"
                >
                  Generar notas de la versión
                </button>
                <button onClick={() => setSelectedId(null)} className="px-3.5 py-1.5 rounded-lg border border-[#E2E6E3] hover:bg-gray-50">
                  Cerrar
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              {/* Banner Semáforo */}
              <div
                className={`rounded-xl p-3.5 border flex items-center justify-between gap-3 ${
                  selected.readinessStatus === 'GREEN'
                    ? 'border-emerald-200 bg-[#EAF3F0] text-[#0F4C3A]'
                    : selected.readinessStatus === 'RED'
                      ? 'border-red-200 bg-red-50 text-red-900'
                      : 'border-amber-200 bg-amber-50 text-amber-900'
                }`}
              >
                <div>
                  <strong className="block text-sm">Semáforo Release Readiness: {selected.readinessStatus}</strong>
                  <span>{selected.readinessSummary}</span>
                </div>
              </div>

              {/* Metadatos */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-[#F8F9FA] p-4 rounded-xl border border-[#E2E6E3]">
                <div>
                  <span className="block text-[#5F6C68] mb-1">Área</span>
                  <strong className="text-sm">{selected.areaCode}</strong>
                </div>
                <div>
                  <span className="block text-[#5F6C68] mb-1">Responsable</span>
                  <strong>{selected.ownerName ?? 'Equipo'}</strong>
                </div>
                <div>
                  <span className="block text-[#5F6C68] mb-1">Fecha</span>
                  <strong>{selected.plannedDate}</strong>
                </div>
                <div>
                  <span className="block text-[#5F6C68] mb-1">Estado</span>
                  <select
                    value={selected.status}
                    onChange={(e) => updateStatusMutation.mutate({ depId: selected.id, status: e.target.value })}
                    className="w-full px-2 py-1 rounded border border-[#0F4C3A] bg-white font-bold text-[#0F4C3A]"
                  >
                    <option value="SCHEDULED">Programado</option>
                    <option value="IN_VALIDATION">En validación</option>
                    <option value="COMPLETED">Completado</option>
                  </select>
                </div>
              </div>

              {/* Checklist Pre/Post */}
              <div className="border border-[#E2E6E3] rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold uppercase tracking-wider text-[#1A2421]">Checklist de control de salida (Pre-check & Post-check)</h3>
                  <span className="font-bold px-2.5 py-0.5 rounded-full bg-[#EAF3F0] text-[#0F4C3A]">
                    {selected.checklist.filter((c) => c.checked).length}/{selected.checklist.length} verificados
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {selected.checklist.map((item) => (
                    <label key={item.id} className="flex items-center gap-2.5 p-2.5 rounded-lg bg-[#F8F9FA] border border-[#E2E6E3] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.checked}
                        onChange={() => toggleCheckMutation.mutate({ depId: selected.id, itemId: item.id })}
                        className="accent-[#0F4C3A] w-4 h-4"
                      />
                      <span className={item.checked ? 'line-through text-[#5F6C68]' : 'font-medium text-[#1A2421]'}>
                        [{item.phase}] {item.label}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: NUEVO DESPLIEGUE */}
      {showNewModal && (
        <div className="fixed inset-0 bg-[#4A5552]/65 z-40 flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={onCreateSubmit} className="bg-white rounded-2xl border border-[#E2E6E3] shadow-2xl w-full max-w-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#EEF1EF] flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#1A2421]">Nuevo despliegue · {areaCode}</h2>
              <button type="button" onClick={() => setShowNewModal(false)} className="px-3 py-1 rounded-lg border border-[#E2E6E3]">Cerrar</button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Versión *</label>
                  <input
                    required
                    value={version}
                    onChange={(e) => setVersion(e.target.value)}
                    placeholder={`v2.15.0-${areaCode}`}
                    className="w-full px-3 py-2 rounded-lg border-2 border-[#0F4C3A] font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Entorno destino</label>
                  <select value={environment} onChange={(e) => setEnvironment(e.target.value as 'DEV' | 'EDU' | 'PROD')} className="w-full px-3 py-2 rounded-lg border border-[#E2E6E3] bg-white">
                    <option value="EDU">Educación / UAT</option>
                    <option value="PROD">Producción</option>
                    <option value="DEV">Desarrollo</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Fecha *</label>
                  <input type="date" value={plannedDate} onChange={(e) => setPlannedDate(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#E2E6E3]" />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Descripción</label>
                <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#E2E6E3]" />
              </div>

              <div className="border border-[#E2E6E3] rounded-xl p-3.5 bg-[#F8F9FA] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold">CSR por incluir ({selectedCsrIds.length})</span>
                  <input
                    value={csrSearch}
                    onChange={(e) => setCsrSearch(e.target.value)}
                    placeholder="Filtrar CSR..."
                    className="px-2.5 py-1 rounded border border-[#E2E6E3] bg-white w-48"
                  />
                </div>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {csrs
                    .filter((c) => !csrSearch.trim() || `${c.csrNumber} ${c.title}`.toLowerCase().includes(csrSearch.toLowerCase()))
                    .map((c) => (
                      <label key={c.id} className="flex items-center gap-2 p-2 rounded-lg bg-white border border-[#E2E6E3] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedCsrIds.includes(c.id)}
                          onChange={() =>
                            setSelectedCsrIds((prev) => (prev.includes(c.id) ? prev.filter((x) => x !== c.id) : [...prev, c.id]))
                          }
                          className="accent-[#0F4C3A]"
                        />
                        <span className="font-mono font-bold text-[#0F4C3A]">{c.csrNumber}</span>
                        <span className="truncate">{c.title}</span>
                      </label>
                    ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowNewModal(false)} className="px-4 py-2 rounded-lg border border-[#E2E6E3]">Cancelar</button>
                <button type="submit" disabled={createMutation.isPending} className="px-4 py-2 rounded-lg bg-[#0F4C3A] text-white font-semibold">
                  Guardar despliegue
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* SUB-MODAL 3: VISTA PREVIA NOTAS DE LA VERSIÓN (.DOCX) */}
      {selected && showNotesModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-[#E2E6E3] shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E2E6E3] bg-[#F8F9FA] flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 text-[11px] font-bold">WORD · .DOCX</span>
                <h2 className="text-base font-bold text-[#1A2421] mt-1">Vista previa: Notas de la versión · {selected.version}</h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => downloadDocx(selected)}
                  className="px-4 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0A382B] text-white font-semibold inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> Descargar .docx
                </button>
                <button onClick={() => setShowNotesModal(false)} className="px-3.5 py-2 rounded-lg border border-[#E2E6E3] bg-white">
                  Volver
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
              <div className="lg:col-span-4 p-5 border-r border-[#E2E6E3] bg-[#F8F9FA] space-y-3">
                <div className="font-bold uppercase tracking-wider">Secciones del documento</div>
                {[
                  ['1. Resumen ejecutivo', secSummary, setSecSummary],
                  ['2. Listado de CSRs incluidos', secCsrs, setSecCsrs],
                  ['3. Tiquetes operativos asociados', secTickets, setSecTickets],
                  ['4. Validaciones UAT / ETC', secUat, setSecUat],
                  ['5. Plan de reversión (Rollback)', secRollback, setSecRollback],
                ].map(([label, val, setter]) => (
                  <label key={String(label)} className="flex items-center gap-2.5 p-2.5 rounded-lg bg-white border border-[#E2E6E3] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(val)}
                      onChange={(e) => (setter as (v: boolean) => void)(e.target.checked)}
                      className="accent-[#0F4C3A] w-4 h-4"
                    />
                    <span className="font-semibold text-[#1A2421]">{String(label)}</span>
                  </label>
                ))}

                <div>
                  <label className="block font-bold uppercase tracking-wider mb-1">Nota operativa adicional</label>
                  <textarea rows={3} value={customNote} onChange={(e) => setCustomNote(e.target.value)} className="w-full p-2.5 rounded-lg border border-[#E2E6E3] bg-white" />
                </div>
              </div>

              <div className="lg:col-span-8 p-6 bg-[#E9ECEF] overflow-y-auto">
                <div className="bg-white shadow-md rounded-sm p-8 max-w-2xl mx-auto space-y-4 leading-relaxed">
                  <div className="border-b-2 border-[#0F4C3A] pb-3 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-[#C8102E]">LG CNS · BOGOTÁ FMS</p>
                      <h1 className="text-lg font-bold text-[#1A2421]">Notas de la Versión · {selected.version}</h1>
                    </div>
                    <div className="text-right text-[11px] text-[#5F6C68]">
                      <div><strong>Área:</strong> {selected.areaCode}</div>
                      <div><strong>Fecha:</strong> {selected.plannedDate}</div>
                    </div>
                  </div>

                  {secSummary && (
                    <div>
                      <h2 className="font-bold text-[#0F4C3A] uppercase tracking-wider mb-1">1. Resumen Ejecutivo</h2>
                      <p>{selected.description || 'Despliegue de mejoras operativas.'}</p>
                      {customNote && <p className="mt-1 italic text-[#5F6C68]">Nota operativa: {customNote}</p>}
                    </div>
                  )}
                  {secCsrs && (
                    <div>
                      <h2 className="font-bold text-[#0F4C3A] uppercase tracking-wider mb-1">2. CSRs Incluidos ({selected.linkedCsrIds.length})</h2>
                      <p className="text-[#5F6C68]">Se incluirán automáticamente los {selected.linkedCsrIds.length} CSR(s) vinculados en el archivo Word descargado.</p>
                    </div>
                  )}
                  {secTickets && (
                    <div>
                      <h2 className="font-bold text-[#0F4C3A] uppercase tracking-wider mb-1">3. Tiquetes Operativos Asociados</h2>
                      <p className="text-[#5F6C68]">Listado completo de tiquetes vinculados a los CSRs de esta liberación.</p>
                    </div>
                  )}
                  {secUat && (
                    <div>
                      <h2 className="font-bold text-[#0F4C3A] uppercase tracking-wider mb-1">4. Validaciones UAT / ETC</h2>
                      <p className="text-[#5F6C68]">Evidencia de conformidad UAT/ETC asociada a esta versión.</p>
                    </div>
                  )}
                  {secRollback && (
                    <div>
                      <h2 className="font-bold text-[#0F4C3A] uppercase tracking-wider mb-1">5. Plan de Reversión (Rollback)</h2>
                      <p className="text-[#5F6C68]">Ante anomalías durante el monitoreo post-despliegue, restaurar el artefacto previo del área {selected.areaCode}.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
