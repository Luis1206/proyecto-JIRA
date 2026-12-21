import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Columns3, List, Plus, Search } from 'lucide-react';
import { apiClient, extractErrorMessage } from '../shared/api/client';
import { useAuthStore } from '../app/store/authStore';
import type { Member } from '../entities/member/model/types';
import type {
  AreaTicketCard,
  AreaTicketDetail,
  TicketPriority,
  TicketWorkflowState,
} from '../entities/ticket/model/types';

const COLUMNS: { id: TicketWorkflowState; title: string; dot: string; headerBg: string }[] = [
  { id: 'TO_DO', title: 'Por hacer', dot: 'bg-slate-400', headerBg: 'bg-slate-50' },
  { id: 'IN_ANALYSIS', title: 'En análisis', dot: 'bg-amber-500', headerBg: 'bg-amber-50/50' },
  { id: 'IN_PROGRESS', title: 'En progreso', dot: 'bg-blue-600', headerBg: 'bg-blue-50/50' },
  { id: 'IN_QA', title: 'En revisión / QA', dot: 'bg-purple-600', headerBg: 'bg-purple-50/50' },
  { id: 'BLOCKED', title: 'Bloqueado', dot: 'bg-red-600', headerBg: 'bg-red-50/60' },
  { id: 'RESOLVED', title: 'Resuelto', dot: 'bg-emerald-600', headerBg: 'bg-emerald-50/50' },
];

const PRIORITY_META: Record<TicketPriority, { label: string; badge: string }> = {
  CRITICAL: { label: 'Crítica', badge: 'bg-red-50 text-red-700 border-red-200' },
  HIGH: { label: 'Alta', badge: 'bg-orange-50 text-orange-700 border-orange-200' },
  MEDIUM: { label: 'Media', badge: 'bg-sky-50 text-sky-700 border-sky-200' },
  LOW: { label: 'Baja', badge: 'bg-gray-100 text-gray-600 border-gray-200' },
};

function getInitials(name: string | null) {
  if (!name) return '?';
  return name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function AreaTicketsPage() {
  const { areaCode = 'FTS' } = useParams();
  const { t } = useTranslation();
  const { member: currentUser } = useAuthStore();
  const queryClient = useQueryClient();

  const [view, setView] = useState<'kanban' | 'list'>('kanban');
  const [originFilter, setOriginFilter] = useState<'all' | 'absent'>('all');
  const [search, setSearch] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TicketPriority>('all');
  const [onlyBlocked, setOnlyBlocked] = useState(false);

  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<TicketWorkflowState | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState<'comments' | 'history'>('comments');
  const [showNewModal, setShowNewModal] = useState(false);
  const [newSubject, setNewSubject] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newPriority, setNewPriority] = useState<TicketPriority>('MEDIUM');
  const [newAssigneeId, setNewAssigneeId] = useState('');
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
    queryClient.invalidateQueries({ queryKey: ['dashboard-radar'] });
    queryClient.invalidateQueries({ queryKey: ['my-workspace'] });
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
        assigneeId: newAssigneeId || null,
      });
    },
    onSuccess: () => {
      setNewSubject('');
      setNewDesc('');
      setNewAssigneeId('');
      setShowNewModal(false);
      refresh();
    },
    onError: (err) => setError(extractErrorMessage(err, 'No se pudo crear el tiquete')),
  });

  const updateMutation = useMutation({
    mutationFn: async (payload: {
      assignmentId: string;
      assigneeId?: string;
      clearAssignee?: boolean;
      priority?: TicketPriority;
      dueDate?: string;
    }) => {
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
    const current = tickets.find((t) => t.assignmentId === assignmentId);
    if (current && current.workflowState === targetState) return;
    let blockedReason: string | undefined;
    if (targetState === 'BLOCKED') {
      const reason = window.prompt('Motivo del bloqueo (obligatorio):');
      if (!reason || !reason.trim()) return;
      blockedReason = reason.trim();
    }
    transitionMutation.mutate({ assignmentId, targetState, blockedReason });
  };

  const stepTicket = (ticket: AreaTicketCard, delta: number) => {
    const idx = COLUMNS.findIndex((c) => c.id === ticket.workflowState);
    const nextIdx = idx + delta;
    if (nextIdx >= 0 && nextIdx < COLUMNS.length) {
      handleTransition(ticket.assignmentId, COLUMNS[nextIdx].id);
    }
  };

  const filtered = tickets.filter((t) => {
    if (originFilter === 'absent' && !t.closedByAbsence) return false;
    if (onlyBlocked && t.workflowState !== 'BLOCKED') return false;
    if (assigneeFilter === 'mine' && t.assigneeId !== currentUser?.id) return false;
    if (assigneeFilter === 'unassigned' && t.assigneeId !== null) return false;
    if (assigneeFilter !== 'all' && assigneeFilter !== 'mine' && assigneeFilter !== 'unassigned' && t.assigneeId !== assigneeFilter) {
      return false;
    }
    if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      if (!`${t.ticketNumber} ${t.subject} ${t.assigneeName ?? ''}`.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    createMutation.mutate();
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Indicadores rápidos del flujo del área */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <div className="bg-white border border-[#E2E6E3] rounded-lg px-3 py-1.5 flex items-center gap-2">
          <span className="text-[#5F6C68]">{t('areaTickets.activeInArea', { area: areaCode })}</span>
          <strong className="text-[#1A2421]">{tickets.filter((item) => item.workflowState !== 'RESOLVED').length}</strong>
        </div>
        <div className="bg-white border border-[#E2E6E3] rounded-lg px-3 py-1.5 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-blue-600" />
          <span className="text-[#5F6C68]">{t('areaTickets.inProgress')}</span>
          <strong className="text-blue-700">{tickets.filter((item) => item.workflowState === 'IN_PROGRESS').length}</strong>
        </div>
        <div className="bg-white border border-[#E2E6E3] rounded-lg px-3 py-1.5 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-red-600" />
          <span className="text-[#5F6C68]">{t('areaTickets.blocked')}</span>
          <strong className="text-red-700">{tickets.filter((item) => item.workflowState === 'BLOCKED').length}</strong>
        </div>
        <div className="bg-white border border-[#E2E6E3] rounded-lg px-3 py-1.5 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-600" />
          <span className="text-[#5F6C68]">{t('areaTickets.resolved')}</span>
          <strong className="text-emerald-700">{tickets.filter((item) => item.workflowState === 'RESOLVED').length}</strong>
        </div>
      </div>

      {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700">{error}</div>}

      {/* Tarjeta blanca principal */}
      <section className="bg-white border border-[#E2E6E3] rounded-xl p-4 sm:p-5 space-y-4">
        {/* Encabezado + Conmutador Kanban/Lista + Acciones */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-[#EEF1EF]">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-base sm:text-lg font-bold text-[#1A2421]">{t('areaTickets.title')}</h2>
              <span className="text-xs font-medium text-[#5F6C68] bg-[#F7F8F7] border border-[#E2E6E3] px-2 py-0.5 rounded-full">
                {t('areaTickets.flowBadge', { area: areaCode })}
              </span>
            </div>
            <p className="text-xs text-[#5F6C68] mt-0.5">{t('areaTickets.subtitle')}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-[#E2E6E3] bg-[#F7F8F7] p-0.5">
              <button
                onClick={() => setView('kanban')}
                className={
                  view === 'kanban'
                    ? 'px-3 py-1.5 rounded-md font-semibold bg-white text-[#0F4C3A] flex items-center gap-1.5'
                    : 'px-3 py-1.5 rounded-md font-medium text-[#5F6C68] hover:text-[#1A2421] flex items-center gap-1.5'
                }
              >
                <Columns3 className="w-3.5 h-3.5" /> {t('areaTickets.kanbanView')}
              </button>
              <button
                onClick={() => setView('list')}
                className={
                  view === 'list'
                    ? 'px-3 py-1.5 rounded-md font-semibold bg-white text-[#0F4C3A] flex items-center gap-1.5'
                    : 'px-3 py-1.5 rounded-md font-medium text-[#5F6C68] hover:text-[#1A2421] flex items-center gap-1.5'
                }
              >
                <List className="w-3.5 h-3.5" /> {t('areaTickets.listView')}
              </button>
            </div>

            <button
              onClick={() => setShowNewModal(true)}
              className="px-3 py-1.5 rounded-lg bg-[#0F4C3A] hover:bg-[#0A382B] text-white font-medium inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> {t('areaTickets.newTicket')}
            </button>

            <Link
              to="/inbox"
              className="px-3 py-1.5 rounded-lg border border-[#E2E6E3] hover:bg-[#F7F8F7] text-[#1A2421] font-medium underline decoration-[#5F6C68]/50"
            >
              {t('areaTickets.generalTickets')}
            </Link>
          </div>
        </div>

        {/* Barra de filtros tipo Jira */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setOriginFilter('all')}
              className={
                originFilter === 'all'
                  ? 'px-3 py-1.5 rounded-lg border border-[#0F4C3A] bg-[#EAF3F0]/60 text-[#0F4C3A] font-semibold'
                  : 'px-3 py-1.5 rounded-lg border border-[#E2E6E3] bg-white text-[#5F6C68]'
              }
            >
              {t('areaTickets.allTickets')} <strong className="ml-1">{tickets.length}</strong>
            </button>
            <button
              onClick={() => setOriginFilter('absent')}
              className={
                originFilter === 'absent'
                  ? 'px-3 py-1.5 rounded-lg border border-[#0F4C3A] bg-[#EAF3F0]/60 text-[#0F4C3A] font-semibold'
                  : 'px-3 py-1.5 rounded-lg border border-[#E2E6E3] bg-white text-[#5F6C68]'
              }
            >
              {t('areaTickets.closedByAbsence')} <strong className="ml-1">{tickets.filter((item) => item.closedByAbsence).length}</strong>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-[#5F6C68] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('areaTickets.searchPlaceholder')}
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#E2E6E3] bg-[#F7F8F7] focus:bg-white focus:outline-none focus:border-[#0F4C3A]"
              />
            </div>

            <select
              value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-[#E2E6E3] bg-white"
            >
              <option value="all">{t('areaTickets.assigneeAll')}</option>
              <option value="mine">{t('areaTickets.assigneeMine')}</option>
              <option value="unassigned">{t('areaTickets.assigneeUnassigned')}</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>{m.displayName}</option>
              ))}
            </select>

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as 'all' | TicketPriority)}
              className="px-2.5 py-1.5 rounded-lg border border-[#E2E6E3] bg-white"
            >
              <option value="all">{t('areaTickets.priorityAll')}</option>
              <option value="CRITICAL">{t('workspace.priorities.CRITICAL')}</option>
              <option value="HIGH">{t('workspace.priorities.HIGH')}</option>
              <option value="MEDIUM">{t('workspace.priorities.MEDIUM')}</option>
              <option value="LOW">{t('workspace.priorities.LOW')}</option>
            </select>

            <button
              onClick={() => setOnlyBlocked((v) => !v)}
              className={
                onlyBlocked
                  ? 'px-2.5 py-1.5 rounded-lg border border-red-300 bg-red-50 text-red-700 font-semibold inline-flex items-center gap-1.5'
                  : 'px-2.5 py-1.5 rounded-lg border border-[#E2E6E3] bg-white text-[#5F6C68] hover:bg-red-50 hover:text-red-700 inline-flex items-center gap-1.5'
              }
            >
              <span className="w-2 h-2 rounded-full bg-red-500" /> {t('areaTickets.onlyBlocked')}
            </button>
          </div>
        </div>

        {/* VISTA 1: KANBAN CON DRAG & DROP */}
        {view === 'kanban' ? (
          <div className="overflow-x-auto pb-2">
            <div className="grid grid-flow-col auto-cols-[280px] gap-3.5 min-h-[500px]">
              {COLUMNS.map((col, colIdx) => {
                const colItems = filtered.filter((t) => t.workflowState === col.id);
                const isOver = dragOverCol === col.id;
                return (
                  <div
                    key={col.id}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverCol(col.id);
                    }}
                    onDragLeave={() => setDragOverCol(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOverCol(null);
                      if (draggedId) handleTransition(draggedId, col.id);
                      setDraggedId(null);
                    }}
                    className={`rounded-xl border p-2.5 flex flex-col gap-2.5 transition-colors ${
                      isOver ? 'border-[#0F4C3A] bg-[#EAF3F0]' : 'border-[#E2E6E3] bg-[#F7F8F7]/80'
                    }`}
                  >
                    <div className={`flex items-center justify-between px-2 py-1.5 rounded-lg ${col.headerBg}`}>
                      <div className="flex items-center gap-2">
                        <span className={`w-2.5 h-2.5 rounded-full ${col.dot}`} />
                        <h3 className="font-bold text-[#1A2421]">{t(`workspace.states.${col.id}`)}</h3>
                      </div>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white border border-[#E2E6E3] text-[#5F6C68]">
                        {colItems.length}
                      </span>
                    </div>

                    <div className="space-y-2.5 flex-1">
                      {colItems.length === 0 ? (
                        <div className="h-24 border border-dashed border-[#D5DDD8] rounded-lg flex items-center justify-center text-[11px] text-[#5F6C68]/70">
                          {t('areaTickets.dropHere')}
                        </div>
                      ) : (
                        colItems.map((card) => {
                          const pMeta = PRIORITY_META[card.priority];
                          return (
                            <article
                              key={card.assignmentId}
                              draggable
                              onDragStart={() => setDraggedId(card.assignmentId)}
                              onDragEnd={() => {
                                setDraggedId(null);
                                setDragOverCol(null);
                              }}
                              onClick={() => setSelectedId(card.assignmentId)}
                              className={`bg-white border ${
                                card.workflowState === 'BLOCKED' ? 'border-red-300' : 'border-[#E2E6E3]'
                              } hover:border-[#0F4C3A] rounded-lg p-3 cursor-pointer space-y-2 transition`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-mono text-[11px] font-bold text-[#0F4C3A]">{card.ticketNumber}</span>
                                  {card.closedByAbsence && (
                                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-gray-100 text-gray-600">
                                      {t('inbox.absentBadge')}
                                    </span>
                                  )}
                                </div>
                                <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${pMeta.badge}`}>
                                  {t(`workspace.priorities.${card.priority}`)}
                                </span>
                              </div>

                              <p className="font-semibold text-[#1A2421] leading-snug">{card.subject}</p>

                              {card.blockedReason && (
                                <div className="text-[11px] bg-red-50 text-red-700 border border-red-200 rounded px-2 py-1">
                                  <strong>{t('workspace.blockerPrefix')}</strong> {card.blockedReason}
                                </div>
                              )}

                              <div className="pt-2 border-t border-[#EEF1EF] flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span
                                    className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 ${
                                      card.assigneeName ? 'bg-[#0F4C3A] text-white' : 'bg-gray-200 text-gray-500'
                                    }`}
                                  >
                                    {getInitials(card.assigneeName)}
                                  </span>
                                  <span className="text-[11px] text-[#5F6C68] truncate">
                                    {card.assigneeName ?? t('areaTickets.assigneeUnassigned')}
                                  </span>
                                </div>

                                <div className="flex items-center gap-1.5 text-[11px] text-[#5F6C68] shrink-0" onClick={(e) => e.stopPropagation()}>
                                  {card.subtasksTotal > 0 && <span>☑ {card.subtasksDone}/{card.subtasksTotal}</span>}
                                  {card.commentsCount > 0 && <span>💬 {card.commentsCount}</span>}
                                  <button
                                    disabled={colIdx === 0}
                                    onClick={() => stepTicket(card, -1)}
                                    className="p-0.5 rounded hover:bg-gray-100 disabled:opacity-25 text-[#1A2421]"
                                  >
                                    ◀
                                  </button>
                                  <button
                                    disabled={colIdx === COLUMNS.length - 1}
                                    onClick={() => stepTicket(card, 1)}
                                    className="p-0.5 rounded hover:bg-gray-100 disabled:opacity-25 text-[#1A2421]"
                                  >
                                    ▶
                                  </button>
                                </div>
                              </div>
                            </article>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* VISTA 2: LISTA OPERATIVA */
          <div className="overflow-x-auto border border-[#E2E6E3] rounded-lg">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#F7F8F7] border-b border-[#E2E6E3] text-[#5F6C68]">
                <tr>
                  <th className="py-2.5 px-3">ID / Origen</th>
                  <th className="py-2.5 px-3">Asunto</th>
                  <th className="py-2.5 px-3">Estado</th>
                  <th className="py-2.5 px-3">Prioridad</th>
                  <th className="py-2.5 px-3">Responsable</th>
                  <th className="py-2.5 px-3">Subtareas</th>
                  <th className="py-2.5 px-3 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1EF] bg-white">
                {filtered.map((t) => (
                  <tr key={t.assignmentId} onClick={() => setSelectedId(t.assignmentId)} className="hover:bg-[#F7F8F7] cursor-pointer">
                    <td className="py-2.5 px-3">
                      <div className="font-mono font-bold text-[#0F4C3A]">{t.ticketNumber}</div>
                      <div className="text-[10px] text-[#5F6C68]">{t.origin}</div>
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-[#1A2421]">{t.subject}</td>
                    <td className="py-2.5 px-3" onClick={(e) => e.stopPropagation()}>
                      <select
                        value={t.workflowState}
                        onChange={(e) => handleTransition(t.assignmentId, e.target.value as TicketWorkflowState)}
                        className="px-2 py-1 rounded border border-[#E2E6E3] bg-white font-medium"
                      >
                        {COLUMNS.map((c) => (
                          <option key={c.id} value={c.id}>{c.title}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${PRIORITY_META[t.priority].badge}`}>
                        {PRIORITY_META[t.priority].label}
                      </span>
                    </td>
                    <td className="py-2.5 px-3" onClick={(e) => e.stopPropagation()}>
                      <select
                        value={t.assigneeId ?? ''}
                        onChange={(e) =>
                          updateMutation.mutate({
                            assignmentId: t.assignmentId,
                            assigneeId: e.target.value || undefined,
                            clearAssignee: !e.target.value,
                          })
                        }
                        className="px-2 py-1 rounded border border-[#E2E6E3] bg-white"
                      >
                        <option value="">Sin asignar</option>
                        {members.map((m) => (
                          <option key={m.id} value={m.id}>{m.displayName}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 px-3 text-[#5F6C68]">
                      {t.subtasksTotal > 0 ? `${t.subtasksDone}/${t.subtasksTotal} listos` : 'Sin subtareas'}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <span className="text-[#0F4C3A] font-semibold hover:underline">Abrir ficha →</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* DRAWER DE DETALLE TIPO JIRA */}
      {selectedId && detail && (
        <div className="fixed inset-0 bg-black/30 z-40 flex justify-end" onClick={() => setSelectedId(null)}>
          <aside className="w-full max-w-2xl bg-white h-full shadow-2xl border-l border-[#E2E6E3] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-3.5 border-b border-[#E2E6E3] flex items-center justify-between bg-[#F7F8F7]">
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold px-2 py-0.5 rounded bg-[#0F4C3A] text-white">{detail.card.ticketNumber}</span>
                <span className="px-2 py-0.5 rounded bg-white border border-[#E2E6E3] text-[#5F6C68]">{detail.card.origin}</span>
                <span className="px-2 py-0.5 rounded bg-[#EAF3F0] text-[#0F4C3A] font-semibold">Área: {detail.card.areaCode}</span>
              </div>
              <button onClick={() => setSelectedId(null)} className="text-[#5F6C68] hover:text-[#1A2421]">✕</button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-[#1A2421]">{detail.card.subject}</h3>
                {detail.card.description && <p className="text-[#5F6C68] mt-1">{detail.card.description}</p>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#F7F8F7] p-3.5 rounded-xl border border-[#E2E6E3]">
                <div>
                  <label className="block text-[#5F6C68] font-medium mb-1">Estado del flujo</label>
                  <select
                    value={detail.card.workflowState}
                    onChange={(e) => handleTransition(detail.card.assignmentId, e.target.value as TicketWorkflowState)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E6E3] bg-white font-semibold"
                  >
                    {COLUMNS.map((c) => (
                      <option key={c.id} value={c.id}>{c.title}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[#5F6C68] font-medium mb-1">Responsable ({areaCode})</label>
                  <select
                    value={detail.card.assigneeId ?? ''}
                    onChange={(e) =>
                      updateMutation.mutate({
                        assignmentId: detail.card.assignmentId,
                        assigneeId: e.target.value || undefined,
                        clearAssignee: !e.target.value,
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E6E3] bg-white"
                  >
                    <option value="">Sin asignar</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>{m.displayName}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[#5F6C68] font-medium mb-1">Prioridad</label>
                  <select
                    value={detail.card.priority}
                    onChange={(e) =>
                      updateMutation.mutate({
                        assignmentId: detail.card.assignmentId,
                        priority: e.target.value as TicketPriority,
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E6E3] bg-white font-medium"
                  >
                    <option value="CRITICAL">Crítica</option>
                    <option value="HIGH">Alta</option>
                    <option value="MEDIUM">Media</option>
                    <option value="LOW">Baja</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[#5F6C68] font-medium mb-1">Fecha objetivo / SLA</label>
                  <input
                    type="date"
                    value={detail.card.dueDate ?? ''}
                    onChange={(e) =>
                      updateMutation.mutate({
                        assignmentId: detail.card.assignmentId,
                        dueDate: e.target.value || undefined,
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E6E3] bg-white"
                  />
                </div>
              </div>

              {/* Subtareas */}
              <div className="border border-[#E2E6E3] rounded-xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold uppercase tracking-wider text-[#1A2421]">Checklist / Subtareas técnicas</span>
                  <span className="font-semibold text-[#0F4C3A]">
                    {detail.card.subtasksDone}/{detail.card.subtasksTotal} completadas
                  </span>
                </div>
                {detail.subtasks.map((s) => (
                  <label key={s.id} className="flex items-center gap-2.5 p-2 rounded-lg bg-[#F7F8F7] cursor-pointer">
                    <input type="checkbox" checked={s.done} onChange={() => toggleSubtaskMutation.mutate(s.id)} className="accent-[#0F4C3A]" />
                    <span className={s.done ? 'line-through text-[#5F6C68]' : 'font-medium'}>{s.title}</span>
                  </label>
                ))}
                <div className="flex gap-2">
                  <input
                    value={subtaskTitle}
                    onChange={(e) => setSubtaskTitle(e.target.value)}
                    placeholder="Añadir paso técnico..."
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#E2E6E3]"
                  />
                  <button onClick={() => addSubtaskMutation.mutate()} className="px-3 py-1.5 rounded-lg bg-[#EAF3F0] text-[#0F4C3A] font-semibold">
                    Añadir
                  </button>
                </div>
              </div>

              {/* Pestañas Comentarios / Historial */}
              <div className="border border-[#E2E6E3] rounded-xl p-3.5 space-y-3">
                <div className="flex items-center gap-4 border-b border-[#EEF1EF] pb-2">
                  <button
                    onClick={() => setDrawerTab('comments')}
                    className={drawerTab === 'comments' ? 'font-bold text-[#0F4C3A] border-b-2 border-[#0F4C3A] pb-1 -mb-[9px]' : 'text-[#5F6C68] pb-1 -mb-[9px]'}
                  >
                    Comentarios ({detail.comments.length})
                  </button>
                  <button
                    onClick={() => setDrawerTab('history')}
                    className={drawerTab === 'history' ? 'font-bold text-[#0F4C3A] border-b-2 border-[#0F4C3A] pb-1 -mb-[9px]' : 'text-[#5F6C68] pb-1 -mb-[9px]'}
                  >
                    Historial de cambios ({detail.auditLogs.length})
                  </button>
                </div>

                {drawerTab === 'comments' ? (
                  <div className="space-y-2.5">
                    <div className="flex gap-2">
                      <input
                        value={commentBody}
                        onChange={(e) => setCommentBody(e.target.value)}
                        placeholder="Escribe una nota operativa..."
                        className="flex-1 px-3 py-2 rounded-lg border border-[#E2E6E3]"
                      />
                      <button onClick={() => addCommentMutation.mutate()} className="px-3.5 py-2 rounded-lg bg-[#0F4C3A] text-white font-semibold">
                        Comentar
                      </button>
                    </div>
                    {detail.comments.map((c) => (
                      <div key={c.id} className="p-2.5 rounded-lg bg-[#F7F8F7] border border-[#E2E6E3]">
                        <div className="font-bold text-[#0F4C3A]">{c.authorName}</div>
                        <p className="mt-0.5 text-[#1A2421]">{c.body}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {detail.auditLogs.map((a) => (
                      <div key={a.id} className="flex items-start gap-2 py-1.5 border-b border-[#EEF1EF] last:border-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#0F4C3A] mt-1.5 shrink-0" />
                        <div>
                          <strong className="text-[#1A2421]">{a.actorName}</strong> · {a.action}: {a.fromValue ?? '—'} → {a.toValue ?? '—'}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* MODAL NUEVO TIQUETE MANUAL */}
      {showNewModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateSubmit} className="bg-white rounded-xl border border-[#E2E6E3] p-5 w-full max-w-md space-y-3">
            <div className="flex items-center justify-between border-b border-[#EEF1EF] pb-2">
              <h3 className="font-bold text-base text-[#1A2421]">Crear tiquete operativo en {areaCode}</h3>
              <button type="button" onClick={() => setShowNewModal(false)}>✕</button>
            </div>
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
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as TicketPriority)}
                className="px-2.5 py-2 rounded-lg border border-[#E2E6E3] bg-white"
              >
                <option value="MEDIUM">Prioridad: Media</option>
                <option value="HIGH">Prioridad: Alta</option>
                <option value="CRITICAL">Prioridad: Crítica</option>
                <option value="LOW">Prioridad: Baja</option>
              </select>
              <select
                value={newAssigneeId}
                onChange={(e) => setNewAssigneeId(e.target.value)}
                className="px-2.5 py-2 rounded-lg border border-[#E2E6E3] bg-white"
              >
                <option value="">Sin asignar</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>{m.displayName}</option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#EEF1EF]">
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
