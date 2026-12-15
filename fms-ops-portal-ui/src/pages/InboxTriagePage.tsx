import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  Inbox,
  PlusCircle,
  RefreshCw,
  Search,
  UploadCloud,
  X,
} from 'lucide-react';
import { apiClient, extractErrorMessage } from '../shared/api/client';
import type { Area } from '../entities/member/model/types';
import type { ImportPreviewResult, InboxTicket } from '../entities/ticket/model/types';

export function InboxTriagePage() {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [encoding, setEncoding] = useState('utf-8');
  const [preview, setPreview] = useState<ImportPreviewResult | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unassigned' | 'absent'>('all');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: tickets = [] } = useQuery({
    queryKey: ['inbox-tickets'],
    queryFn: async () => (await apiClient.get<{ tickets: InboxTicket[] }>('/tickets/inbox')).data.tickets,
  });

  const { data: areas = [] } = useQuery({
    queryKey: ['areas'],
    queryFn: async () => (await apiClient.get<{ areas: Area[] }>('/areas')).data.areas,
  });

  const previewMutation = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error('Selecciona primero un archivo CSV o Excel (.xlsx).');
      const form = new FormData();
      form.append('file', file);
      form.append('encoding', encoding);
      return (await apiClient.post<ImportPreviewResult>('/tickets/imports/preview', form)).data;
    },
    onSuccess: (data) => {
      setPreview(data);
      setError(null);
      setMessage(null);
    },
    onError: (err) => setError(extractErrorMessage(err, 'No se pudo analizar el archivo seleccionado.')),
  });

  const confirmMutation = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error('Selecciona primero un archivo CSV o Excel (.xlsx).');
      const form = new FormData();
      form.append('file', file);
      form.append('encoding', encoding);
      return (await apiClient.post('/tickets/imports/confirm', form)).data;
    },
    onSuccess: (res) => {
      setPreview(null);
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setError(null);
      setMessage(
        `Carga completada: ${res.addedCount} nuevos, ${res.updatedCount} actualizados y ${res.closedByAbsenceCount} cerrados por ausencia.`
      );
      queryClient.invalidateQueries({ queryKey: ['inbox-tickets'] });
    },
    onError: (err) => setError(extractErrorMessage(err, 'No se pudo confirmar la importación.')),
  });

  const routeMutation = useMutation({
    mutationFn: async ({ ticketId, areaCode }: { ticketId: string; areaCode: string }) => {
      await apiClient.post(`/tickets/${ticketId}/route`, { areaCode });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inbox-tickets'] });
    },
    onError: (err) => setError(extractErrorMessage(err, 'No se pudo asignar el tiquete al área.')),
  });

  const handlePickedFile = (picked: File | null) => {
    if (!picked) return;
    setFile(picked);
    setPreview(null);
    setError(null);
    setMessage(null);
  };

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    handlePickedFile(e.target.files?.[0] ?? null);
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    handlePickedFile(e.dataTransfer.files?.[0] ?? null);
  };

  const clearSelectedFile = () => {
    setFile(null);
    setPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const unassignedCount = tickets.filter((t) => !t.closedByAbsence && t.assignedAreas.length === 0).length;
  const absentCount = tickets.filter((t) => t.closedByAbsence).length;
  const activeCount = tickets.length - absentCount;

  const filteredTickets = tickets.filter((t) => {
    if (statusFilter === 'unassigned' && (t.closedByAbsence || t.assignedAreas.length > 0)) return false;
    if (statusFilter === 'absent' && !t.closedByAbsence) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return `${t.ticketNumber} ${t.subject} ${t.externalStatus} ${t.assignedAreas.join(' ')}`
      .toLowerCase()
      .includes(q);
  });

  return (
    <div className="space-y-5">
      {/* Encabezado y KPIs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#1A2421]">
            Bandeja de Tiquetes e Importación
          </h1>
          <p className="text-xs sm:text-[13px] text-[#5F6C68] mt-0.5">
            Adjunta el reporte del cliente (CSV o Excel), revisa el impacto antes de guardar y distribuye cada caso a una o más áreas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="bg-white border border-[#E2E6E3] rounded-lg px-3 py-1.5">
            Activos: <strong className="text-[#1A2421]">{activeCount}</strong>
          </div>
          <div className="bg-white border border-[#E2E6E3] rounded-lg px-3 py-1.5">
            Sin área: <strong className="text-amber-700">{unassignedCount}</strong>
          </div>
          <div className="bg-white border border-[#E2E6E3] rounded-lg px-3 py-1.5">
            Cerrados por ausencia: <strong className="text-[#5F6C68]">{absentCount}</strong>
          </div>
        </div>
      </div>

      {/* Tarjeta de Carga con Dropzone */}
      <section className="bg-white border border-[#E2E6E3] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#1A2421]">Importar reporte de tiquetes</h2>
            <p className="text-xs text-[#5F6C68]">
              Paso 1: Adjunta el archivo · Paso 2: Revisa los cambios detectados · Paso 3: Confirma la carga.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="encoding-select" className="text-[#5F6C68] font-medium">
              Codificación:
            </label>
            <select
              id="encoding-select"
              value={encoding}
              onChange={(e) => setEncoding(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-[#E2E6E3] bg-[#F7F8F7] text-[#1A2421] font-medium focus:outline-none focus:border-[#0F4C3A]"
            >
              <option value="utf-8">UTF-8 (Estándar)</option>
              <option value="windows-1252">Windows-1252 (Excel ES)</option>
              <option value="euc-kr">EUC-KR (Coreano)</option>
            </select>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {message && (
          <div className="p-3 rounded-lg bg-[#EAF3F0] border border-[#0F4C3A]/25 text-xs text-[#0F4C3A] font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{message}</span>
          </div>
        )}

        {/* Dropzone interactivo */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.xlsx"
          onChange={onFileChange}
          className="hidden"
        />

        {!file ? (
          <div
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={onDrop}
            className={`cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition flex flex-col items-center justify-center gap-2 ${
              isDragging
                ? 'border-[#0F4C3A] bg-[#EAF3F0]/70'
                : 'border-[#CBD5D0] bg-[#F7F8F7]/70 hover:border-[#0F4C3A] hover:bg-[#EAF3F0]/35'
            }`}
          >
            <div className="w-11 h-11 rounded-full bg-white border border-[#E2E6E3] flex items-center justify-center text-[#0F4C3A] shadow-2xs">
              <UploadCloud className="w-5 h-5" />
            </div>
            <div className="text-xs sm:text-sm font-semibold text-[#1A2421]">
              Arrastra tu archivo de tiquetes aquí o{' '}
              <span className="text-[#0F4C3A] underline">haz clic para seleccionarlo</span>
            </div>
            <p className="text-[11px] text-[#5F6C68]">
              Formatos compatibles: <strong>.CSV</strong> y <strong>.XLSX</strong> · Debe incluir columnas de Número de Tiquete y Asunto.
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-[#0F4C3A]/30 bg-[#EAF3F0]/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-lg bg-white border border-[#0F4C3A]/20 flex items-center justify-center text-[#0F4C3A] shrink-0">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-bold text-[#1A2421] truncate">{file.name}</div>
                <div className="text-[11px] text-[#5F6C68]">
                  {(file.size / 1024).toFixed(1)} KB · Codificación: {encoding.toUpperCase()}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs shrink-0">
              <button
                type="button"
                onClick={clearSelectedFile}
                className="px-2.5 py-1.5 rounded-lg border border-[#E2E6E3] bg-white hover:bg-gray-50 text-[#5F6C68] inline-flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                Quitar
              </button>
              <button
                type="button"
                disabled={previewMutation.isPending}
                onClick={() => previewMutation.mutate()}
                className="px-4 py-1.5 rounded-lg bg-[#0F4C3A] hover:bg-[#0A382B] disabled:opacity-50 text-white font-semibold inline-flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${previewMutation.isPending ? 'animate-spin' : ''}`} />
                {previewMutation.isPending ? 'Analizando...' : 'Analizar cambios (Preview)'}
              </button>
            </div>
          </div>
        )}

        {/* Panel de Previsualización de Diff */}
        {preview && (
          <div className="p-4 rounded-xl bg-[#F7F8F7] border border-[#0F4C3A]/30 space-y-3 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="font-bold text-[#0F4C3A] text-sm">
                  Resumen de impacto antes de importar
                </div>
                <p className="text-[11px] text-[#5F6C68]">
                  El progreso interno de los tiquetes en cada área (estado Kanban, responsable, subtareas y comentarios) se conservará intacto.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => setPreview(null)}
                  className="px-3 py-1.5 rounded-lg border border-[#E2E6E3] bg-white hover:bg-gray-50 text-[#5F6C68] font-medium"
                >
                  Cancelar
                </button>
                <button
                  disabled={confirmMutation.isPending}
                  onClick={() => confirmMutation.mutate()}
                  className="px-4 py-1.5 rounded-lg bg-[#0F4C3A] hover:bg-[#0A382B] disabled:opacity-50 text-white font-semibold inline-flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {confirmMutation.isPending ? 'Guardando...' : 'Confirmar importación'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="bg-white p-3 rounded-lg border border-emerald-200 space-y-1">
                <div className="font-bold text-emerald-800 flex items-center gap-1.5">
                  <PlusCircle className="w-3.5 h-3.5" />
                  Nuevos ({preview.toAdd.length})
                </div>
                {preview.toAdd.length === 0 ? (
                  <p className="text-[11px] text-[#5F6C68] italic">Sin tiquetes nuevos.</p>
                ) : (
                  preview.toAdd.map((i) => (
                    <div key={i.ticketNumber} className="truncate text-[11px]">
                      <span className="font-mono font-bold text-[#0F4C3A]">{i.ticketNumber}</span> · {i.subject}
                    </div>
                  ))
                )}
              </div>

              <div className="bg-white p-3 rounded-lg border border-[#E2E6E3] space-y-1">
                <div className="font-bold text-[#1A2421] flex items-center gap-1.5">
                  <RefreshCw className="w-3.5 h-3.5 text-[#5F6C68]" />
                  Se mantienen ({preview.toKeep.length})
                </div>
                {preview.toKeep.length === 0 ? (
                  <p className="text-[11px] text-[#5F6C68] italic">Ninguno existente.</p>
                ) : (
                  preview.toKeep.map((i) => (
                    <div key={i.ticketNumber} className="truncate text-[11px]">
                      <span className="font-mono font-bold">{i.ticketNumber}</span> · {i.subject}
                    </div>
                  ))
                )}
              </div>

              <div className="bg-white p-3 rounded-lg border border-amber-200 space-y-1">
                <div className="font-bold text-amber-800 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Cerrados por ausencia ({preview.toCloseByAbsence.length})
                </div>
                {preview.toCloseByAbsence.length === 0 ? (
                  <p className="text-[11px] text-[#5F6C68] italic">Ningún tiquete ausente.</p>
                ) : (
                  preview.toCloseByAbsence.map((i) => (
                    <div key={i.ticketNumber} className="truncate text-[11px]">
                      <span className="font-mono font-bold">{i.ticketNumber}</span> · {i.subject}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Tabla de Triaje Multi-área */}
      <section className="bg-white border border-[#E2E6E3] rounded-xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              onClick={() => setStatusFilter('all')}
              className={
                statusFilter === 'all'
                  ? 'px-3 py-1.5 rounded-lg border border-[#0F4C3A] bg-[#EAF3F0]/60 text-[#0F4C3A] font-semibold'
                  : 'px-3 py-1.5 rounded-lg border border-[#E2E6E3] bg-white text-[#5F6C68] hover:bg-gray-50'
              }
            >
              Todos ({tickets.length})
            </button>
            <button
              onClick={() => setStatusFilter('unassigned')}
              className={
                statusFilter === 'unassigned'
                  ? 'px-3 py-1.5 rounded-lg border border-[#0F4C3A] bg-[#EAF3F0]/60 text-[#0F4C3A] font-semibold'
                  : 'px-3 py-1.5 rounded-lg border border-[#E2E6E3] bg-white text-[#5F6C68] hover:bg-gray-50'
              }
            >
              Pendientes de asignar ({unassignedCount})
            </button>
            <button
              onClick={() => setStatusFilter('absent')}
              className={
                statusFilter === 'absent'
                  ? 'px-3 py-1.5 rounded-lg border border-[#0F4C3A] bg-[#EAF3F0]/60 text-[#0F4C3A] font-semibold'
                  : 'px-3 py-1.5 rounded-lg border border-[#E2E6E3] bg-white text-[#5F6C68] hover:bg-gray-50'
              }
            >
              Cerrados por ausencia ({absentCount})
            </button>
          </div>

          <div className="relative w-full md:w-72 text-xs">
            <Search className="w-3.5 h-3.5 text-[#5F6C68] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por número, asunto o área..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#E2E6E3] bg-[#F7F8F7] focus:bg-white focus:outline-none focus:border-[#0F4C3A]"
            />
          </div>
        </div>

        {filteredTickets.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-[#E2E6E3] rounded-xl bg-[#F7F8F7]/50 space-y-2">
            <Inbox className="w-8 h-8 text-[#5F6C68]/60 mx-auto" />
            <p className="text-xs font-semibold text-[#1A2421]">No hay tiquetes para mostrar</p>
            <p className="text-[11px] text-[#5F6C68]">
              Adjunta un archivo CSV o Excel arriba para comenzar a gestionar los casos del cliente.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto border-t border-[#E2E6E3] pt-2">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-[#5F6C68] border-b border-[#E2E6E3]">
                  <th className="py-2.5 px-3">Tiquete</th>
                  <th className="py-2.5 px-3">Asunto</th>
                  <th className="py-2.5 px-3">Estado del reporte</th>
                  <th className="py-2.5 px-3">Asignación a áreas (clic para agregar)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1EF]">
                {filteredTickets.map((t) => (
                  <tr key={t.id} className={t.closedByAbsence ? 'bg-gray-50/70 text-[#5F6C68]' : 'hover:bg-[#F7F8F7]/60'}>
                    <td className="py-3 px-3 font-mono font-bold text-[#0F4C3A] whitespace-nowrap">
                      {t.ticketNumber}
                      {t.closedByAbsence && (
                        <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-gray-200 text-gray-700 font-sans font-semibold">
                          Ausente en CSV
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 font-medium text-[#1A2421]">{t.subject}</td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-full bg-[#F7F8F7] border border-[#E2E6E3] text-[11px]">
                        {t.externalStatus}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {areas.map((a) => {
                          const assigned = t.assignedAreas.includes(a.code);
                          return (
                            <button
                              key={a.code}
                              disabled={assigned || routeMutation.isPending}
                              onClick={() => routeMutation.mutate({ ticketId: t.id, areaCode: a.code })}
                              className={
                                assigned
                                  ? 'px-2.5 py-0.5 rounded-full bg-[#0F4C3A] text-white font-semibold text-[11px]'
                                  : 'px-2.5 py-0.5 rounded-full border border-[#E2E6E3] bg-white hover:border-[#0F4C3A] hover:text-[#0F4C3A] text-[#5F6C68] text-[11px] transition'
                              }
                            >
                              {assigned ? `✓ ${a.code}` : `+ ${a.code}`}
                            </button>
                          );
                        })}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
