import { useState, type FormEvent } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, extractErrorMessage } from '../shared/api/client';
import type { Member } from '../entities/member/model/types';
import type {
  AreaTicketCard,
  AreaTicketDetail,
  TicketPriority,
  TicketWorkflowState,
} from '../entities/ticket/model/types';

const COLUMNS: { id: TicketWorkflowState; title: string; dot: string }[] = [
  { id: 'TO_DO', title: 'Por hacer', dot: 'bg-slate-400' },
  { id: 'IN_ANALYSIS', title: 'En análisis', dot: 'bg-amber-500' },
  { id: 'IN_PROGRESS', title: 'En progreso', dot: 'bg-blue-600' },
  { id: 'IN_QA', title: 'En revisión / QA', dot: 'bg-purple-600' },
  { id: 'BLOCKED', title: 'Bloqueado', dot: 'bg-red-600' },
  { id: 'RESOLVED', title: 'Resuelto', dot: 'bg-emerald-600' },
];

export function AreaTicketsPage() {
  const { areaCode = 'FTS' } = useParams();
  const queryClient = useQueryClient();

  const [view, setView] = useState<'kanban' | 'list'>('kanban');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [newSubject, setNewSubject] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newPriority, setNewPriority] = useState<TicketPriority>('MEDIUM');
  const [subtaskTitle, setSubtaskTitle] = useState('');
  const [commentBody, setCommentBody] = useState('');
  const [error, setError] = useState<string | null>(null);

  const { data: tickets = [] } = useQuery({
    queryKey: ['area-tickets', areaCode],
    queryFn: async () =>
      (await apiClient.get<{ tickets: AreaTicketCard[] }>(`/areas/${areaCode}/tickets`)).data.tickets,
  });

  const { data: members = [] } = useQuery({
    queryKey: ['members'],
    queryFn: async () => (await apiClient.get<{ members: Member[] }>('/members')).data.members,
  });

  const { data: detail } = useQuery({
    queryKey: ['ticket-detail', selectedId],
    queryFn: async () =>
      (await apiClient.get<AreaTicketDetail>(`/ticket-assignments/${selectedId}`)).data,
    enabled: Boolean(selectedId),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['area-tickets', areaCode] });
    if (selectedId) queryClient.invalidateQueries({ queryKey: ['ticket-detail', selectedId] });
  };

  const transitionMutation = useMutation({
    mutationFn: async ({
      assignmentId,
      targetState,
      blockedReason,
    }: {
      assignmentId: string;
      targetState: TicketWorkflowState;
      blockedReason?: string;
    }) => {
      await apiClient.patch(`/ticket-assignments/${assignmentId}/transition`, {
        targetState,
        blockedReason,
      });
    },
    onSuccess: () => {
      setError(null);
      refresh();
    },
    onError: (err) => setError(extractErrorMessage(err, 'Transición no permitida')),
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      await apiClient.post(`/areas/${areaCode}/tickets`, {
        subject: newSubject,
        description: newDesc,
        priority: newPriority,
      });
    },
    onSuccess: () => {
      setNewSubject('');
      setNewDesc('');
      setShowNewModal(false);
      refresh();
    },
    onError: (err) => setError(extractErrorMessage(err, 'No se pudo crear el tiquete')),
  });

  const updateMutation = useMutation({
    mutationFn: async (payload: { assignmentId: string; assigneeId?: string; clearAssignee?: boolean; priority?: TicketPriority }) => {
      await apiClient.patch(`/ticket-assignments/${payload.assignmentId}`, payload);
    },
    onSuccess: refresh,
  });

  const addSubtaskMutation = useMutation({
    mutationFn: async () => {
      if (!selectedId || !subtaskTitle.trim()) return;
      await apiClient.post(`/ticket-assignments/${selectedId}/subtasks`, { title: subtaskTitle });
    },
    onSuccess: () => {
      setSubtaskTitle('');
      refresh();
    },
  });

  const toggleSubtaskMutation = useMutation({
    mutationFn: async (subtaskId: string) => {
      await apiClient.patch(`/ticket-subtasks/${subtaskId}/toggle`);
    },
    onSuccess: refresh,
  });

  const addCommentMutation = useMutation({
    mutationFn: async () => {
      if (!selectedId || !commentBody.trim()) return;
      await apiClient.post(`/ticket-assignments/${selectedId}/comments`, { body: commentBody });
    },
    onSuccess: () => {
      setCommentBody('');
      refresh();
    },
  });

  const handleTransition = (assignmentId: string, targetState: TicketWorkflowState) => {
    let blockedReason: string | undefined;
    if (targetState === 'BLOCKED') {
      const reason = window.prompt('Motivo del bloqueo (obligatorio):');
      if (!reason || !reason.trim()) return;
      blockedReason = reason.trim();
    }
    transitionMutation.mutate({ assignmentId, targetState, blockedReason });
  };

  const filtered = tickets.filter((t) =>
    !search.trim()
      ? true
      : `${t.ticketNumber} ${t.subject} ${t.assigneeName ?? ''}`.toLowerCase().includes(search.toLowerCase())
  );

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    createMutation.mutate();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/" className="text-xs text-[#5F6C68] hover:text-[#0F4C3A]">
            ← Vista general
          </Link>
          <h1 className="text-2xl font-bold text-[#1A2421]">{areaCode}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="bg-white border border-[#E2E6E3] rounded-lg px-3 py-1.5">
            Activos: <strong>{tickets.filter((t) => t.workflowState !== 'RESOLVED').length}</strong>
          </div>
          <div className="bg-white border border-[#E2E6E3] rounded-lg px-3 py-1.5 text-red-700">
            Bloqueados: <strong>{tickets.filter((t) => t.workflowState === 'BLOCKED').length}</strong>
          </div>
          <div className="bg-white border border-[#E2E6E3] rounded-lg px-3 py-1.5 text-emerald-700">
            Resueltos: <strong>{tickets.filter((t) => t.workflowState === 'RESOLVED').length}</strong>
          </div>
        </div>
      </div>

      {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

      <section className="bg-white border border-[#E2E6E3] rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF1EF] pb-3">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-[#1A2421]">Tiquetes · {areaCode}</h2>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar ID o asunto..."
              className="text-xs px-3 py-1.5 rounded-lg border border-[#E2E6E3] bg-[#F7F8F7] focus:bg-white"
            />
          </div>
          <div className="flex items-center gap-2 text-xs">
            <button
              onClick={() => setView('kanban')}
              className={view === 'kanban' ? 'px-3 py-1.5 rounded-lg bg-[#EAF3F0] text-[#0F4C3A] font-semibold' : 'px-3 py-1.5 rounded-lg text-[#5F6C68]'}
            >
              Tablero Kanban
            </button>
            <button
              onClick={() => setView('list')}
              className={view === 'list' ? 'px-3 py-1.5 rounded-lg bg-[#EAF3F0] text-[#0F4C3A] font-semibold' : 'px-3 py-1.5 rounded-lg text-[#5F6C68]'}
            >
              Vista Lista
            </button>
            <button
              onClick={() => setShowNewModal(true)}
              className="px-3 py-1.5 rounded-lg bg-[#0F4C3A] hover:bg-[#0A382B] text-white font-semibold"
            >
              + Nuevo tiquete
            </button>
          </div>
        </div>

        {view === 'kanban' ? (
          <div className="overflow-x-auto pb-2">
            <div className="grid grid-flow-col auto-cols-[270px] gap-3 min-h-[460px]">
              {COLUMNS.map((col) => {
                const colItems = filtered.filter((t) => t.workflowState === col.id);
                return (
                  <div key={col.id} className="rounded-xl border border-[#E2E6E3] bg-[#F7F8F7]/80 p-2.5 flex flex-col gap-2">
                    <div className="flex items-center justify-between px-1.5 py-1">
                      <div className="flex items-center gap-2">
                        <span className={`w-2.5 h-2.5 rounded-full ${col.dot}`} />
                        <h3 className="text-xs font-bold text-[#1A2421]">{col.title}</h3>
                      </div>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white border border-[#E2E6E3]">
                        {colItems.length}
                      </span>
                    </div>

                    <div className="space-y-2 flex-1">
                      {colItems.map((t) => (
                        <article
                          key={t.assignmentId}
                          onClick={() => setSelectedId(t.assignmentId)}
                          className={`bg-white border ${t.workflowState === 'BLOCKED' ? 'border-red-300' : 'border-[#E2E6E3]'} hover:border-[#0F4C3A] rounded-lg p-3 cursor-pointer space-y-2 text-xs`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-bold text-[#0F4C3A]">{t.ticketNumber}</span>
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#F7F8F7] border border-[#E2E6E3]">
                              {t.priority}
                            </span>
                          </div>
                          <p className="font-semibold text-[#1A2421] leading-snug">{t.subject}</p>
                          {t.blockedReason && (
                            <div className="text-[11px] bg-red-50 text-red-700 border border-red-200 rounded px-2 py-1">
                              <strong>Bloqueo:</strong> {t.blockedReason}
                            </div>
                          )}
                          <div className="flex items-center justify-between text-[11px] text-[#5F6C68] pt-1 border-t border-[#EEF1EF]">
                            <span>{t.assigneeName ?? 'Sin asignar'}</span>
                            <span>
                              {t.subtasksTotal > 0 ? `☑ ${t.subtasksDone}/${t.subtasksTotal}` : ''}{' '}
                              {t.commentsCount > 0 ? `💬 ${t.commentsCount}` : ''}
                            </span>
                          </div>
                        </article>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto border border-[#E2E6E3] rounded-lg">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F7F8F7] text-[#5F6C68] border-b border-[#E2E6E3]">
                <tr>
                  <th className="py-2 px-3">ID</th>
                  <th className="py-2 px-3">Asunto</th>
                  <th className="py-2 px-3">Estado</th>
                  <th className="py-2 px-3">Prioridad</th>
                  <th className="py-2 px-3">Responsable</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1EF]">
                {filtered.map((t) => (
                  <tr key={t.assignmentId} onClick={() => setSelectedId(t.assignmentId)} className="hover:bg-[#F7F8F7] cursor-pointer">
                    <td className="py-2.5 px-3 font-mono font-bold text-[#0F4C3A]">{t.ticketNumber}</td>
                    <td className="py-2.5 px-3 font-medium">{t.subject}</td>
                    <td className="py-2.5 px-3">{t.workflowState}</td>
                    <td className="py-2.5 px-3">{t.priority}</td>
                    <td className="py-2.5 px-3">{t.assigneeName ?? 'Sin asignar'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Drawer de detalle */}
      {selectedId && detail && (
        <div className="fixed inset-0 bg-black/30 z-40 flex justify-end" onClick={() => setSelectedId(null)}>
          <aside
            className="w-full max-w-xl bg-white h-full shadow-2xl border-l border-[#E2E6E3] p-5 overflow-y-auto space-y-4 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EEF1EF] pb-3">
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold px-2 py-0.5 rounded bg-[#0F4C3A] text-white">
                  {detail.card.ticketNumber}
                </span>
                <span className="font-semibold text-[#0F4C3A]">{detail.card.areaCode}</span>
              </div>
              <button onClick={() => setSelectedId(null)} className="text-[#5F6C68] hover:text-[#1A2421]">✕</button>
            </div>

            <h3 className="text-base font-bold text-[#1A2421]">{detail.card.subject}</h3>

            <div className="grid grid-cols-2 gap-3 bg-[#F7F8F7] p-3 rounded-xl border border-[#E2E6E3]">
              <div>
                <label className="block text-[#5F6C68] mb-1">Estado</label>
                <select
                  value={detail.card.workflowState}
                  onChange={(e) => handleTransition(detail.card.assignmentId, e.target.value as TicketWorkflowState)}
                  className="w-full px-2 py-1.5 rounded border border-[#E2E6E3] bg-white font-semibold"
                >
                  {COLUMNS.map((c) => (
                    <option key={c.id} value={c.id}>{c.title}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[#5F6C68] mb-1">Responsable</label>
                <select
                  value={detail.card.assigneeId ?? ''}
                  onChange={(e) =>
                    updateMutation.mutate({
                      assignmentId: detail.card.assignmentId,
                      assigneeId: e.target.value || undefined,
                      clearAssignee: !e.target.value,
                    })
                  }
                  className="w-full px-2 py-1.5 rounded border border-[#E2E6E3] bg-white"
                >
                  <option value="">Sin asignar</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>{m.displayName}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Subtareas */}
            <div className="border border-[#E2E6E3] rounded-xl p-3 space-y-2">
              <div className="font-bold text-[#1A2421]">Subtareas ({detail.card.subtasksDone}/{detail.card.subtasksTotal})</div>
              {detail.subtasks.map((s) => (
                <label key={s.id} className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={s.done} onChange={() => toggleSubtaskMutation.mutate(s.id)} className="accent-[#0F4C3A]" />
                  <span className={s.done ? 'line-through text-[#5F6C68]' : ''}>{s.title}</span>
                </label>
              ))}
              <div className="flex gap-2 pt-1">
                <input
                  value={subtaskTitle}
                  onChange={(e) => setSubtaskTitle(e.target.value)}
                  placeholder="Nueva subtarea..."
                  className="flex-1 px-2.5 py-1.5 rounded border border-[#E2E6E3]"
                />
                <button onClick={() => addSubtaskMutation.mutate()} className="px-3 py-1.5 rounded bg-[#EAF3F0] text-[#0F4C3A] font-semibold">
                  Añadir
                </button>
              </div>
            </div>

            {/* Comentarios */}
            <div className="border border-[#E2E6E3] rounded-xl p-3 space-y-2">
              <div className="font-bold text-[#1A2421]">Comentarios ({detail.comments.length})</div>
              <div className="flex gap-2">
                <input
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  placeholder="Escribe una nota operativa..."
                  className="flex-1 px-2.5 py-1.5 rounded border border-[#E2E6E3]"
                />
                <button onClick={() => addCommentMutation.mutate()} className="px-3 py-1.5 rounded bg-[#0F4C3A] text-white font-semibold">
                  Comentar
                </button>
              </div>
              {detail.comments.map((c) => (
                <div key={c.id} className="p-2 rounded bg-[#F7F8F7] border border-[#EEF1EF]">
                  <div className="font-bold text-[#0F4C3A]">{c.authorName}</div>
                  <div>{c.body}</div>
                </div>
              ))}
            </div>

            {/* Auditoría */}
            <div className="border border-[#E2E6E3] rounded-xl p-3 space-y-1.5">
              <div className="font-bold text-[#1A2421]">Historial de auditoría ({detail.auditLogs.length})</div>
              {detail.auditLogs.map((a) => (
                <div key={a.id} className="text-[11px] text-[#5F6C68]">
                  <strong className="text-[#1A2421]">{a.actorName}</strong> · {a.action}: {a.fromValue ?? '—'} → {a.toValue ?? '—'}
                </div>
              ))}
            </div>
          </aside>
        </div>
      )}

      {/* Modal Nuevo Tiquete Manual */}
      {showNewModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateSubmit} className="bg-white rounded-xl border border-[#E2E6E3] p-5 w-full max-w-md space-y-3 text-xs">
            <h3 className="font-bold text-base text-[#1A2421]">Nuevo tiquete en {areaCode}</h3>
            <input
              required
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              placeholder="Asunto *"
              className="w-full px-3 py-2 rounded-lg border border-[#E2E6E3]"
            />
            <textarea
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Descripción operativa"
              rows={2}
              className="w-full px-3 py-2 rounded-lg border border-[#E2E6E3]"
            />
            <select
              value={newPriority}
              onChange={(e) => setNewPriority(e.target.value as TicketPriority)}
              className="w-full px-3 py-2 rounded-lg border border-[#E2E6E3] bg-white"
            >
              <option value="LOW">Baja</option>
              <option value="MEDIUM">Media</option>
              <option value="HIGH">Alta</option>
              <option value="CRITICAL">Crítica</option>
            </select>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowNewModal(false)} className="px-3 py-1.5 rounded-lg border border-[#E2E6E3]">
                Cancelar
              </button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#0F4C3A] text-white font-semibold">
                Crear tiquete
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
