import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, FileText, Plus } from 'lucide-react';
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
}

export function DeploymentsTab({ areaCode }: { areaCode: string }) {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [version, setVersion] = useState('');
  const [environment, setEnvironment] = useState<'DEV' | 'EDU' | 'PROD'>('PROD');
  const [plannedDate, setPlannedDate] = useState(new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [selectedCsrIds, setSelectedCsrIds] = useState<string[]>([]);
  const [customNote, setCustomNote] = useState('Ventana de despliegue coordinada con monitoreo central.');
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
      setVersion('');
      setDescription('');
      setSelectedCsrIds([]);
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
        includeSummary: true,
        includeCsrs: true,
        includeTickets: true,
        includeUat: true,
        includeRollback: true,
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

  const readinessBadge = (status: DeploymentItem['readinessStatus']) => {
    if (status === 'GREEN') return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    if (status === 'RED') return 'bg-red-50 text-red-800 border-red-200';
    return 'bg-amber-50 text-amber-800 border-amber-200';
  };

  const selected = deployments.find((d) => d.id === selectedId) ?? null;

  const onCreate = (e: FormEvent) => {
    e.preventDefault();
    createMutation.mutate();
  };

  return (
    <div className="space-y-4 text-xs">
      {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700">{error}</div>}

      <section className="bg-white border border-[#E2E6E3] rounded-xl p-5 space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#1A2421]">Despliegues & Release Readiness · {areaCode}</h2>
          <p className="text-[#5F6C68]">
            El semáforo se recalcula automáticamente al resolver tiquetes, aprobar UAT o completar el checklist Pre-despliegue.
          </p>
        </div>

        <form onSubmit={onCreate} className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
          <input
            required
            value={version}
            onChange={(e) => setVersion(e.target.value)}
            placeholder={`Versión (ej. v2.14.0-${areaCode})`}
            className="px-3 py-2 rounded-lg border border-[#E2E6E3] font-semibold"
          />
          <select
            value={environment}
            onChange={(e) => setEnvironment(e.target.value as 'DEV' | 'EDU' | 'PROD')}
            className="px-3 py-2 rounded-lg border border-[#E2E6E3] bg-white"
          >
            <option value="DEV">Desarrollo</option>
            <option value="EDU">Educación / UAT</option>
            <option value="PROD">Producción</option>
          </select>
          <input
            type="date"
            value={plannedDate}
            onChange={(e) => setPlannedDate(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E2E6E3]"
          />
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Descripción del alcance"
            className="px-3 py-2 rounded-lg border border-[#E2E6E3]"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0A382B] text-white font-semibold inline-flex items-center justify-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Nuevo despliegue
          </button>
        </form>

        {csrs.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[11px] font-semibold text-[#5F6C68]">CSRs a incluir:</span>
            {csrs.map((c) => {
              const active = selectedCsrIds.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() =>
                    setSelectedCsrIds((prev) =>
                      prev.includes(c.id) ? prev.filter((x) => x !== c.id) : [...prev, c.id]
                    )
                  }
                  className={
                    active
                      ? 'px-2.5 py-0.5 rounded-full bg-[#0F4C3A] text-white font-semibold text-[11px]'
                      : 'px-2.5 py-0.5 rounded-full border border-[#E2E6E3] bg-[#F7F8F7] text-[#5F6C68] text-[11px]'
                  }
                >
                  {c.csrNumber}
                </button>
              );
            })}
          </div>
        )}

        <div className="overflow-x-auto border-t border-[#E2E6E3] pt-2">
          <table className="w-full text-left">
            <thead>
              <tr className="text-[#5F6C68] border-b border-[#E2E6E3]">
                <th className="py-2 px-3">Versión</th>
                <th className="py-2 px-3">Entorno</th>
                <th className="py-2 px-3">Semáforo Release Readiness</th>
                <th className="py-2 px-3">Fecha</th>
                <th className="py-2 px-3">Estado</th>
                <th className="py-2 px-3 text-right">Notas (.docx)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1EF]">
              {deployments.map((d) => (
                <tr key={d.id} onClick={() => setSelectedId(d.id)} className="hover:bg-[#F7F8F7] cursor-pointer">
                  <td className="py-2.5 px-3 font-bold text-[#1A2421]">{d.version}</td>
                  <td className="py-2.5 px-3">{d.environment}</td>
                  <td className="py-2.5 px-3">
                    <span className={`px-2.5 py-0.5 rounded-full border font-semibold text-[11px] ${readinessBadge(d.readinessStatus)}`}>
                      {d.readinessStatus} · {d.linkedCsrIds.length} CSR
                    </span>
                  </td>
                  <td className="py-2.5 px-3">{d.plannedDate}</td>
                  <td className="py-2.5 px-3" onClick={(e) => e.stopPropagation()}>
                    <select
                      value={d.status}
                      onChange={(e) => updateStatusMutation.mutate({ depId: d.id, status: e.target.value })}
                      className="px-2 py-1 rounded border border-[#E2E6E3] bg-white font-semibold"
                    >
                      <option value="SCHEDULED">Programado</option>
                      <option value="IN_VALIDATION">En validación</option>
                      <option value="COMPLETED">Completado</option>
                    </select>
                  </td>
                  <td className="py-2.5 px-3 text-right" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => downloadDocx(d)}
                      className="px-2.5 py-1 rounded-lg border border-[#0F4C3A] text-[#0F4C3A] hover:bg-[#EAF3F0] font-semibold inline-flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" /> .docx
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {selected && (
        <section className="bg-white border border-[#0F4C3A]/30 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#1A2421] flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#0F4C3A]" />
                Detalle de {selected.version} ({selected.environment})
              </h3>
              <p className="text-[#5F6C68] mt-0.5">{selected.readinessSummary}</p>
            </div>
            <button
              onClick={() => downloadDocx(selected)}
              className="px-4 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0A382B] text-white font-semibold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Descargar Notas de Versión (.docx)
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {selected.checklist.map((item) => (
              <label
                key={item.id}
                className="flex items-center gap-2.5 p-2.5 rounded-lg bg-[#F7F8F7] border border-[#E2E6E3] cursor-pointer"
              >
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

          <div>
            <label className="block font-semibold text-[#1A2421] mb-1">Nota operativa para el archivo Word (.docx)</label>
            <input
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#E2E6E3]"
            />
          </div>
        </section>
      )}
    </div>
  );
}
