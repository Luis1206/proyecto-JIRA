import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Search, ArrowRight, Flag, CheckCircle2, MessageSquare, Clock, Layers } from 'lucide-react';
import { apiClient } from '../shared/api/client';
import { Toast } from '../shared/ui/Toast';
import { BlockReasonModal } from '../features/ticket-block-modal/ui/BlockReasonModal';
import { getPriorityBadge, getStatusBadge } from '../entities/ticket/model/constants';
import { useAuthStore } from '../app/store/authStore';

interface MyWorkspaceItem {
  assignmentId: string;
  areaCode: string;
  ticketNumber: string;
  subject: string;
  workflowState: string;
  priority: string;
  blockedReason: string | null;
  currentStageIndex: number;
}

interface TicketCommentView {
  id: string;
  authorName: string;
  body: string;
  createdAt: string;
}

interface TicketAuditLogView {
  id: string;
  actorName: string;
  action: string;
  fromValue: string | null;
  toValue: string | null;
  createdAt: string;
}

interface TicketDetailView {
  assignmentId: string;
  ticketNumber: string;
  subject: string;
  description: string | null;
  areaCode: string;
  workflowState: string;
  priority: string;
  blockedReason: string | null;
  comments: TicketCommentView[];
  auditLogs: TicketAuditLogView[];
}

const WORKFLOW_KEYS = ['TO_DO', 'IN_ANALYSIS', 'IN_PROGRESS', 'IN_QA', 'BLOCKED', 'RESOLVED'] as const;

const NEXT_STATE_MAP: Record<string, string> = {
  TO_DO: 'IN_ANALYSIS',
  IN_ANALYSIS: 'IN_PROGRESS',
  IN_PROGRESS: 'IN_QA',
  IN_QA: 'RESOLVED',
  BLOCKED: 'IN_PROGRESS',
};

export function MyWorkspacePage() {
  const { member } = useAuthStore();
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'blocked' | 'in_progress' | 'qa' | 'resolved'>('all');
  const [areaFilter, setAreaFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [commentText, setCommentText] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [blockModalItem, setBlockModalItem] = useState<MyWorkspaceItem | null>(null);
  const [blockReasonInput, setBlockReasonInput] = useState('');

  const lifecycleSteps = useMemo(
    () => [
      { key: 'imported', title: t('workspace.stages.importedTitle'), sub: t('workspace.stages.importedSub') },
      { key: 'area', title: t('workspace.stages.areaTitle'), sub: t('workspace.stages.areaSub') },
      { key: 'csr', title: t('workspace.stages.csrTitle'), sub: t('workspace.stages.csrSub') },
      { key: 'uat', title: t('workspace.stages.uatTitle'), sub: t('workspace.stages.uatSub') },
      { key: 'deploy', title: t('workspace.stages.deployTitle'), sub: t('workspace.stages.deploySub') },
    ],
    [t]
  );

  const getStateLabel = (state: string) => t(`workspace.states.${state}`, { defaultValue: state });
  const getPriorityLabel = (priority: string) => t(`workspace.priorities.${priority}`, { defaultValue: priority });

  const formatAuditEvent = (log: TicketAuditLogView): string => {
    const fromState = log.fromValue ? getStateLabel(log.fromValue) : null;
    const toState = log.toValue ? getStateLabel(log.toValue) : null;
    const fromPrio = log.fromValue ? getPriorityLabel(log.fromValue) : null;
    const toPrio = log.toValue ? getPriorityLabel(log.toValue) : null;

    switch (log.action) {
      case 'STATE_CHANGED':
        if (fromState && toState) return t('workspace.audit.stateChangedFromTo', { from: fromState, to: toState });
        if (toState) return t('workspace.audit.stateChangedTo', { to: toState });
        return t('workspace.audit.stateUpdated');
      case 'ASSIGNEE_CHANGED':
        if (log.toValue && log.toValue !== 'UNASSIGNED') return t('workspace.audit.assigneeChanged');
        return t('workspace.audit.assigneeCleared');
      case 'PRIORITY_CHANGED':
        if (fromPrio && toPrio) return t('workspace.audit.priorityChanged', { from: fromPrio, to: toPrio });
        return t('workspace.audit.priorityUpdated');
      case 'CREATED':
        return t('workspace.audit.created');
      case 'ROUTED_FROM_INBOX':
        return t('workspace.audit.routedFromInbox');
      case 'COMMENT_ADDED':
        return t('workspace.audit.commentAdded');
      default:
        return log.toValue ? `${log.action}: ${log.toValue}` : log.action;
    }
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2600);
  };

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['my-workspace'],
    queryFn: async () =>
      (await apiClient.get<{ items: MyWorkspaceItem[] }>('/dashboard/my-workspace')).data.items,
  });

  const kpis = useMemo(() => {
    const total = items.length;
    const blocked = items.filter((i) => i.workflowState === 'BLOCKED').length;
    const qa = items.filter((i) => i.workflowState === 'IN_QA' || i.workflowState === 'IN_ANALYSIS').length;
    const resolved = items.filter((i) => i.workflowState === 'RESOLVED').length;
    const urgentOrBlocked = items.filter((i) => i.workflowState === 'BLOCKED' || i.priority === 'CRITICAL').length;
    const inProgress = items.filter((i) => i.workflowState === 'IN_PROGRESS').length;
    return { total, blocked, qa, resolved, urgentOrBlocked, inProgress };
  }, [items]);

  const areas = useMemo(() => {
    const set = new Set(['FTS', 'PSDS', 'REPORT', 'LU', 'ETC']);
    items.forEach((i) => set.add(i.areaCode));
    return ['all', ...Array.from(set)];
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter === 'blocked' && !(item.workflowState === 'BLOCKED' || item.priority === 'CRITICAL')) return false;
      if (categoryFilter === 'in_progress' && item.workflowState !== 'IN_PROGRESS') return false;
      if (categoryFilter === 'qa' && !(item.workflowState === 'IN_QA' || item.workflowState === 'IN_ANALYSIS')) return false;
      if (categoryFilter === 'resolved' && item.workflowState !== 'RESOLVED') return false;
      if (areaFilter !== 'all' && item.areaCode !== areaFilter) return false;
      if (q) {
        const hay = `${item.ticketNumber} ${item.subject} ${item.areaCode}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, categoryFilter, areaFilter, search]);

  const selected = filteredItems.find((i) => i.assignmentId === selectedId) ?? filteredItems[0] ?? null;

  const { data: detail } = useQuery({
    queryKey: ['ticket-detail', selected?.assignmentId],
    enabled: !!selected?.assignmentId,
    queryFn: async () =>
      (await apiClient.get<TicketDetailView>(`/ticket-assignments/${selected!.assignmentId}`)).data,
  });

  const transitionMutation = useMutation({
    mutationFn: async ({
      assignmentId,
      targetState,
      blockedReason,
    }: {
      assignmentId: string;
      targetState: string;
      blockedReason?: string;
    }) => {
      await apiClient.patch(`/ticket-assignments/${assignmentId}/transition`, {
        targetState,
        blockedReason: blockedReason || null,
      });
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ['my-workspace'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-radar'] });
      queryClient.invalidateQueries({ queryKey: ['ticket-detail', vars.assignmentId] });
      showToast(t('workspace.toastStateUpdated', { state: getStateLabel(vars.targetState) }));
    },
    onError: () => {
      showToast(t('workspace.toastStateError'));
    },
  });

  const commentMutation = useMutation({
    mutationFn: async ({ assignmentId, body }: { assignmentId: string; body: string }) => {
      await apiClient.post(`/ticket-assignments/${assignmentId}/comments`, { body });
    },
    onSuccess: (_, vars) => {
      setCommentText('');
      queryClient.invalidateQueries({ queryKey: ['ticket-detail', vars.assignmentId] });
      showToast(t('workspace.toastCommentAdded'));
    },
  });

  const openBlockModal = (item: MyWorkspaceItem) => {
    setBlockModalItem(item);
    setBlockReasonInput(item.blockedReason || '');
  };

  const confirmBlockModal = () => {
    if (!blockModalItem || !blockReasonInput.trim()) return;
    transitionMutation.mutate({
      assignmentId: blockModalItem.assignmentId,
      targetState: 'BLOCKED',
      blockedReason: blockReasonInput.trim(),
    });
    setBlockModalItem(null);
    setBlockReasonInput('');
  };

  const handleQuickStateChange = (item: MyWorkspaceItem, newState: string) => {
    if (newState === 'BLOCKED') {
      openBlockModal(item);
      return;
    }
    transitionMutation.mutate({ assignmentId: item.assignmentId, targetState: newState });
  };

  const handleToggleBlocker = (item: MyWorkspaceItem) => {
    if (item.workflowState === 'BLOCKED') {
      transitionMutation.mutate({ assignmentId: item.assignmentId, targetState: 'IN_PROGRESS' });
    } else {
      openBlockModal(item);
    }
  };

  const handleAdvanceStage = (item: MyWorkspaceItem) => {
    const next = NEXT_STATE_MAP[item.workflowState];
    if (!next) return;
    transitionMutation.mutate({ assignmentId: item.assignmentId, targetState: next });
  };

  const handlePostComment = () => {
    if (!selected || !commentText.trim()) return;
    commentMutation.mutate({ assignmentId: selected.assignmentId, body: commentText.trim() });
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Encabezado + KPIs compactos */}
      <section className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#1A2421]">
              {t('workspace.title')}
            </h1>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#EAF3F0] text-[#0F4C3A] border border-[#0F4C3A]/20">
              {member?.displayName ?? 'Member'}
            </span>
          </div>
          <p className="text-xs text-[#5F6C68] mt-1">{t('workspace.subtitle')}</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          <div className="bg-white border border-[#E2E8F0] rounded-xl px-3.5 py-2.5">
            <span className="text-[#5F6C68] block text-[11px]">{t('workspace.kpiTotal')}</span>
            <span className="text-lg font-bold text-[#1A2421]">{kpis.total}</span>
          </div>
          <div className="bg-white border border-[#E2E8F0] rounded-xl px-3.5 py-2.5">
            <span className="text-[#5F6C68] block text-[11px]">{t('workspace.kpiBlocked')}</span>
            <span className="text-lg font-bold text-red-700">{kpis.blocked}</span>
          </div>
          <div className="bg-white border border-[#E2E8F0] rounded-xl px-3.5 py-2.5">
            <span className="text-[#5F6C68] block text-[11px]">{t('workspace.kpiQa')}</span>
            <span className="text-lg font-bold text-amber-700">{kpis.qa}</span>
          </div>
          <div className="bg-white border border-[#E2E8F0] rounded-xl px-3.5 py-2.5">
            <span className="text-[#5F6C68] block text-[11px]">{t('workspace.kpiResolved')}</span>
            <span className="text-lg font-bold text-[#0F4C3A]">{kpis.resolved}</span>
          </div>
        </div>
      </section>

      {/* Barra de Filtros Rápidos */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { key: 'all', label: t('workspace.filterAll'), count: kpis.total },
              { key: 'blocked', label: t('workspace.filterBlocked'), count: kpis.urgentOrBlocked },
              { key: 'in_progress', label: t('workspace.filterInProgress'), count: kpis.inProgress },
              { key: 'qa', label: t('workspace.filterQa'), count: kpis.qa },
              { key: 'resolved', label: t('workspace.filterResolved'), count: kpis.resolved },
            ].map((cat) => {
              const active = categoryFilter === cat.key;
              return (
                <button
                  key={cat.key}
                  onClick={() => setCategoryFilter(cat.key as typeof categoryFilter)}
                  className={`px-3 py-1.5 rounded-lg border text-xs transition ${
                    active
                      ? 'border-[#0F4C3A] bg-[#EAF3F0]/70 text-[#0F4C3A] font-semibold'
                      : 'border-[#E2E8F0] bg-white text-[#5F6C68] hover:bg-gray-50 font-medium'
                  }`}
                >
                  {cat.label} <span className="ml-1 font-bold">{cat.count}</span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#5F6C68] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('workspace.searchPlaceholder')}
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-[#F6F8F7] focus:bg-white focus:outline-none focus:border-[#0F4C3A] text-xs"
            />
          </div>
        </div>

        {/* Chips de área */}
        <div className="pt-2.5 border-t border-[#EEF1EF] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-[#5F6C68] mr-1">{t('workspace.filterByArea')}</span>
            {areas.map((area) => {
              const active = areaFilter === area;
              const count = area === 'all' ? items.length : items.filter((i) => i.areaCode === area).length;
              return (
                <button
                  key={area}
                  onClick={() => setAreaFilter(area)}
                  className={`px-2.5 py-1 rounded-full border text-[11px] transition ${
                    active
                      ? 'bg-[#0F4C3A] text-white border-[#0F4C3A] font-semibold'
                      : 'bg-[#F6F8F7] text-[#5F6C68] border-[#E2E8F0] hover:border-[#0F4C3A]/40 font-medium'
                  }`}
                >
                  {area === 'all' ? t('workspace.allAreas') : area} ({count})
                </button>
              );
            })}
          </div>
          <span className="text-[11px] text-[#5F6C68]">
            {t('workspace.showingSummary', { shown: filteredItems.length, total: items.length })}
          </span>
        </div>
      </section>

      {/* Layout Dividido Principal */}
      {isLoading ? (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-10 text-center text-[#5F6C68]">
          {t('workspace.loading')}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white border border-dashed border-[#CBD5E1] rounded-xl p-10 text-center space-y-2">
          <Layers className="w-7 h-7 text-[#0F4C3A] mx-auto opacity-60" />
          <p className="font-semibold text-[#1A2421]">{t('workspace.emptyTitle')}</p>
          <p className="text-[#5F6C68]">{t('workspace.emptySubtitle')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          {/* Columna izquierda: Lista de pendientes */}
          <section className="xl:col-span-5 space-y-2.5">
            {filteredItems.length === 0 ? (
              <div className="bg-white border border-dashed border-[#CBD5E1] rounded-xl p-8 text-center text-[#5F6C68]">
                {t('workspace.emptyFiltered')}
              </div>
            ) : (
              filteredItems.map((item) => {
                const isSelected = selected?.assignmentId === item.assignmentId;
                const isBlocked = item.workflowState === 'BLOCKED';
                const stepIdx = Math.min(Math.max(item.currentStageIndex, 0), 4);

                return (
                  <article
                    key={item.assignmentId}
                    onClick={() => setSelectedId(item.assignmentId)}
                    className={`bg-white rounded-xl border p-3.5 cursor-pointer transition space-y-2.5 ${
                      isSelected
                        ? 'border-[#0F4C3A] ring-2 ring-[#0F4C3A]/15 shadow-xs'
                        : isBlocked
                          ? 'border-red-200 hover:border-red-400'
                          : 'border-[#E2E8F0] hover:border-[#0F4C3A]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#0F4C3A] text-white">
                          {item.areaCode}
                        </span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded border bg-[#F6F8F7] text-[#1A2421] border-[#E2E8F0]">
                          {t('workspace.ticketBadge')}
                        </span>
                        <span className="font-mono text-xs font-bold text-[#1A2421]">{item.ticketNumber}</span>
                      </div>
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${getPriorityBadge(item.priority)}`}>
                        {getPriorityLabel(item.priority)}
                      </span>
                    </div>

                    <p className="text-xs sm:text-[13px] font-semibold text-[#1A2421] leading-snug">
                      {item.subject}
                    </p>

                    {isBlocked && item.blockedReason && (
                      <div className="text-[11px] bg-red-50 text-red-700 border border-red-200 rounded-lg px-2.5 py-1.5 leading-tight">
                        <strong>{t('workspace.blockerPrefix')}</strong> {item.blockedReason}
                      </div>
                    )}

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[10px] text-[#5F6C68]">
                        <span>
                          {t('workspace.currentStage')}{' '}
                          <strong className="text-[#1A2421]">{lifecycleSteps[stepIdx].title}</strong>
                        </span>
                        <span>{t('workspace.stageRatio', { current: stepIdx + 1 })}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        {lifecycleSteps.map((st, idx) => {
                          let dotClass = 'bg-slate-200';
                          if (idx < stepIdx) dotClass = 'bg-emerald-600';
                          else if (idx === stepIdx) {
                            dotClass = isBlocked
                              ? 'bg-red-600 ring-2 ring-red-200'
                              : 'bg-[#0F4C3A] ring-2 ring-[#0F4C3A]/20';
                          }
                          return <span key={st.key} title={st.title} className={`h-1.5 flex-1 rounded-full ${dotClass}`} />;
                        })}
                      </div>
                    </div>

                    <div
                      className="pt-2 border-t border-[#EEF1EF] flex items-center justify-between gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <select
                        value={item.workflowState}
                        onChange={(e) => handleQuickStateChange(item, e.target.value)}
                        disabled={transitionMutation.isPending}
                        className={`px-2 py-1 rounded-lg border text-[11px] font-semibold focus:outline-none cursor-pointer ${getStatusBadge(item.workflowState)}`}
                      >
                        {WORKFLOW_KEYS.map((k) => (
                          <option key={k} value={k}>
                            {getStateLabel(k)}
                          </option>
                        ))}
                      </select>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleBlocker(item)}
                          disabled={transitionMutation.isPending}
                          className={`px-2 py-1 rounded-lg border text-[11px] font-medium transition inline-flex items-center gap-1 ${
                            isBlocked
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                              : 'border-[#E2E8F0] bg-[#F6F8F7] text-[#5F6C68] hover:text-red-700 hover:border-red-200'
                          }`}
                        >
                          {isBlocked ? (
                            <>
                              <CheckCircle2 className="w-3 h-3" /> {t('workspace.unblock')}
                            </>
                          ) : (
                            <>
                              <Flag className="w-3 h-3" /> {t('workspace.block')}
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedId(item.assignmentId)}
                          className="px-2 py-1 rounded-lg text-[11px] font-semibold text-[#0F4C3A] hover:bg-[#EAF3F0] transition"
                        >
                          {t('workspace.traceability')}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </section>

          {/* Columna derecha: Línea de tiempo visual del caso (E2E) */}
          <section className="xl:col-span-7 bg-white border border-[#E2E8F0] rounded-xl shadow-2xs overflow-hidden xl:sticky xl:top-24">
            {!selected ? (
              <div className="p-12 text-center text-[#5F6C68]">{t('workspace.selectHint')}</div>
            ) : (
              <>
                <div className="px-5 py-4 border-b border-[#E2E8F0] bg-[#F6F8F7] flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold px-2 py-0.5 rounded bg-[#0F4C3A] text-white">
                        {selected.areaCode}
                      </span>
                      <span className="font-mono text-xs font-bold text-[#1A2421]">{selected.ticketNumber}</span>
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${getStatusBadge(selected.workflowState)}`}>
                        {getStateLabel(selected.workflowState)}
                      </span>
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${getPriorityBadge(selected.priority)}`}>
                        {getPriorityLabel(selected.priority)}
                      </span>
                    </div>
                    <h2 className="text-base sm:text-lg font-bold text-[#1A2421] leading-snug">
                      {selected.subject}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2">
                    {selected.workflowState !== 'RESOLVED' && (
                      <button
                        type="button"
                        onClick={() => handleAdvanceStage(selected)}
                        disabled={transitionMutation.isPending}
                        className="px-3.5 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0A3629] disabled:opacity-40 text-white font-semibold transition inline-flex items-center gap-1.5"
                      >
                        {selected.workflowState === 'BLOCKED'
                          ? t('workspace.unblockAndContinue')
                          : t('workspace.advanceTo', {
                              state: getStateLabel(NEXT_STATE_MAP[selected.workflowState] ?? ''),
                            })}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <Link
                      to={`/areas/${selected.areaCode}`}
                      className="px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white hover:bg-gray-50 text-[#1A2421] font-semibold transition"
                    >
                      {t('workspace.openInArea', { area: selected.areaCode })}
                    </Link>
                  </div>
                </div>

                <div className="p-5 space-y-5">
                  {selected.workflowState === 'BLOCKED' && (
                    <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <strong className="text-red-800 block">{t('workspace.blockedBannerTitle')}</strong>
                        <span className="text-red-700">{selected.blockedReason || t('workspace.noReason')}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleBlocker(selected)}
                        className="px-3 py-1.5 rounded-lg bg-white border border-red-300 text-red-800 font-semibold hover:bg-red-100 shrink-0 transition"
                      >
                        {t('workspace.markUnblocked')}
                      </button>
                    </div>
                  )}

                  {/* Stepper visual 5 etapas */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[#1A2421]">
                        {t('workspace.timelineTitle')}
                      </h3>
                      <span className="text-[11px] text-[#5F6C68]">
                        {t('workspace.timelineStep', { current: Math.min(selected.currentStageIndex + 1, 5) })}
                      </span>
                    </div>

                    <div className="overflow-x-auto pb-2">
                      <div className="flex items-stretch gap-2 min-w-[620px]">
                        {lifecycleSteps.map((step, idx) => {
                          const stepIdx = Math.min(Math.max(selected.currentStageIndex, 0), 4);
                          const isLast = idx === lifecycleSteps.length - 1;
                          const isDone = idx < stepIdx || (selected.workflowState === 'RESOLVED' && idx <= 1);
                          const isBlocked = idx === stepIdx && selected.workflowState === 'BLOCKED';
                          const isActive = idx === stepIdx && !isBlocked && !isDone;

                          let circleClass = 'bg-white border-2 border-[#CBD5E1] text-[#5F6C68]';
                          let circleContent = String(idx + 1);
                          let cardBorder = 'border-[#E2E8F0] bg-[#F6F8F7]/60';
                          let titleColor = 'text-[#5F6C68]';

                          if (isDone) {
                            circleClass = 'bg-emerald-600 text-white shadow-2xs';
                            circleContent = '✓';
                            cardBorder = 'border-emerald-200 bg-emerald-50/30';
                            titleColor = 'text-[#1A2421]';
                          } else if (isBlocked) {
                            circleClass = 'bg-red-600 text-white ring-4 ring-red-100';
                            circleContent = '!';
                            cardBorder = 'border-red-300 bg-red-50/70';
                            titleColor = 'text-red-800';
                          } else if (isActive) {
                            circleClass = 'bg-[#0F4C3A] text-white ring-4 ring-[#0F4C3A]/15';
                            cardBorder = 'border-[#0F4C3A] bg-[#EAF3F0]/55 shadow-2xs';
                            titleColor = 'text-[#0F4C3A]';
                          }

                          const lineColor = idx < stepIdx ? 'bg-emerald-500' : 'bg-[#E2E8F0]';

                          return (
                            <div key={step.key} className="flex-1 flex flex-col">
                              <div className="flex items-center mb-2">
                                <span className={`w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${circleClass}`}>
                                  {circleContent}
                                </span>
                                {!isLast && <div className={`h-0.5 flex-1 mx-1.5 ${lineColor}`} />}
                              </div>
                              <div className={`flex-1 rounded-xl border ${cardBorder} p-2.5 text-[11px] flex flex-col justify-between gap-1`}>
                                <div className={`font-bold leading-tight ${titleColor}`}>{step.title}</div>
                                <div className="text-[10px] text-[#5F6C68]">{step.sub}</div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Artefactos vinculados */}
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#1A2421]">
                      {t('workspace.traceSummaryTitle')}
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      <div className="p-3 rounded-xl bg-[#F6F8F7] border border-[#E2E8F0]">
                        <span className="text-[10px] font-semibold uppercase text-[#5F6C68] block">
                          {t('workspace.originTicket')}
                        </span>
                        <span className="font-mono font-bold text-[#0F4C3A] text-sm block mt-0.5">
                          {selected.ticketNumber}
                        </span>
                        <span className="inline-block mt-1.5 text-[10px] font-semibold px-2 py-0.5 rounded bg-white border border-[#E2E8F0]">
                          {getStateLabel(selected.workflowState)}
                        </span>
                      </div>

                      <div className="p-3 rounded-xl bg-[#F6F8F7] border border-[#E2E8F0]">
                        <span className="text-[10px] font-semibold uppercase text-[#5F6C68] block">
                          {t('workspace.operationalArea')}
                        </span>
                        <span className="font-bold text-[#1A2421] text-sm block mt-0.5">{selected.areaCode}</span>
                        <span className="inline-block mt-1.5 text-[10px] font-semibold px-2 py-0.5 rounded bg-white border border-[#E2E8F0]">
                          {member?.displayName}
                        </span>
                      </div>

                      <div className="p-3 rounded-xl bg-[#F6F8F7] border border-[#E2E8F0]">
                        <span className="text-[10px] font-semibold uppercase text-[#5F6C68] block">
                          {t('workspace.csrUatEtc')}
                        </span>
                        <span className="font-bold text-[#1A2421] text-sm block mt-0.5">
                          {selected.currentStageIndex >= 2 ? t('workspace.linked') : t('workspace.pending')}
                        </span>
                        <Link
                          to={`/areas/${selected.areaCode}`}
                          className="inline-block mt-1.5 text-[10px] font-semibold text-[#0F4C3A] hover:underline"
                        >
                          {t('workspace.manageInArea', { area: selected.areaCode })}
                        </Link>
                      </div>

                      <div className="p-3 rounded-xl bg-[#F6F8F7] border border-[#E2E8F0]">
                        <span className="text-[10px] font-semibold uppercase text-[#5F6C68] block">
                          {t('workspace.targetDeployment')}
                        </span>
                        <span className="font-bold text-[#1A2421] text-sm block mt-0.5">
                          {selected.currentStageIndex >= 4
                            ? t('workspace.readyForRelease')
                            : t('workspace.inPreparation')}
                        </span>
                        <span className="inline-block mt-1.5 text-[10px] font-semibold px-2 py-0.5 rounded bg-[#EAF3F0] text-[#0F4C3A]">
                          {t('workspace.notesDocx')}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Comentarios e Historial */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-1">
                    <div className="border border-[#E2E8F0] rounded-xl p-3.5 flex flex-col justify-between gap-3">
                      <div className="space-y-2.5">
                        <h4 className="text-xs font-bold text-[#1A2421] flex items-center gap-1.5">
                          <MessageSquare className="w-3.5 h-3.5 text-[#0F4C3A]" />
                          {t('workspace.commentsTitle', { count: detail?.comments?.length ?? 0 })}
                        </h4>
                        <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                          {!detail?.comments?.length ? (
                            <p className="text-xs text-[#5F6C68] italic">{t('workspace.noComments')}</p>
                          ) : (
                            detail.comments.map((c) => (
                              <div key={c.id} className="p-2.5 rounded-lg bg-[#F6F8F7] border border-[#EEF1EF]">
                                <div className="flex items-center justify-between mb-0.5">
                                  <span className="font-bold text-[#0F4C3A]">{c.authorName}</span>
                                  <span className="text-[10px] text-[#5F6C68]">
                                    {new Date(c.createdAt).toLocaleString()}
                                  </span>
                                </div>
                                <p className="text-[#1A2421]">{c.body}</p>
                              </div>
                            ))
                          )}
                        </div>
                      </div>

                      <div className="flex gap-2 pt-2 border-t border-[#EEF1EF]">
                        <input
                          type="text"
                          value={commentText}
                          onChange={(e) => setCommentText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handlePostComment();
                          }}
                          placeholder={t('workspace.commentPlaceholder', { name: member?.displayName ?? 'user' })}
                          className="flex-1 text-xs px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] focus:outline-none focus:border-[#0F4C3A]"
                        />
                        <button
                          type="button"
                          onClick={handlePostComment}
                          disabled={commentMutation.isPending || !commentText.trim()}
                          className="px-3 py-1.5 rounded-lg bg-[#0F4C3A] hover:bg-[#0A3629] disabled:opacity-50 text-white text-xs font-semibold transition"
                        >
                          {t('workspace.send')}
                        </button>
                      </div>
                    </div>

                    <div className="border border-[#E2E8F0] rounded-xl p-3.5 space-y-2.5">
                      <h4 className="text-xs font-bold text-[#1A2421] flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#0F4C3A]" />
                        {t('workspace.auditTitle')}
                      </h4>
                      <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                        {!detail?.auditLogs?.length ? (
                          <p className="text-xs text-[#5F6C68] italic">{t('workspace.noAudit')}</p>
                        ) : (
                          detail.auditLogs.map((log) => (
                            <div key={log.id} className="flex items-start gap-2 pb-2 border-b border-[#EEF1EF] last:border-0">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#0F4C3A] mt-1.5 shrink-0" />
                              <div>
                                <p className="text-[#1A2421]">
                                  <strong>{log.actorName}</strong> {formatAuditEvent(log)}
                                </p>
                                <span className="text-[10px] text-[#5F6C68]">
                                  {new Date(log.createdAt).toLocaleString()}
                                </span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {blockModalItem && (
        <BlockReasonModal
          areaCode={blockModalItem.areaCode}
          ticketNumber={blockModalItem.ticketNumber}
          subject={blockModalItem.subject}
          reason={blockReasonInput}
          isPending={transitionMutation.isPending}
          onReasonChange={setBlockReasonInput}
          onConfirm={confirmBlockModal}
          onClose={() => setBlockModalItem(null)}
        />
      )}

      <Toast message={toastMsg} />
    </div>
  );
}
