import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Lock, Pin, Plus, Search, Trash2 } from 'lucide-react';
import { apiClient, extractErrorMessage } from '../shared/api/client';
import { useAuthStore } from '../app/store/authStore';

interface AnnouncementComment {
  id: string;
  authorName: string;
  authorIsLeader: boolean;
  body: string;
}

interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  priority: 'INFO' | 'IMPORTANT' | 'CRITICAL';
  category: 'DEPLOYMENT_WINDOW' | 'PROCESS_CHANGE' | 'REMINDER' | 'CRITICAL';
  scope: 'GLOBAL' | 'AREA';
  targetAreaCode: string | null;
  referenceText: string | null;
  pinned: boolean;
  requireAck: boolean;
  authorName: string;
  readByMemberIds: string[];
  totalActiveMembers: number;
  reactions: Record<string, string[]>;
  comments: AnnouncementComment[];
}

const REACTIONS = [
  { key: 'understood', emoji: '👍', label: 'Entendido' },
  { key: 'reviewing', emoji: '👀', label: 'Revisando' },
  { key: 'ready', emoji: '✅', label: 'Listo' },
  { key: 'thanks', emoji: '🙏', label: 'Gracias' },
];

const PRIORITY_META: Record<string, { label: string; badge: string; borderLeft: string }> = {
  CRITICAL: {
    label: 'Urgente / Crítico',
    badge: 'bg-red-50 text-red-700 border-red-200',
    borderLeft: 'border-l-4 border-l-[#C8102E]',
  },
  IMPORTANT: {
    label: 'Importante',
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
    borderLeft: 'border-l-4 border-l-amber-500',
  },
  INFO: {
    label: 'Informativo',
    badge: 'bg-sky-50 text-sky-700 border-sky-200',
    borderLeft: 'border-l-4 border-l-[#0F4C3A]',
  },
};

const CATEGORY_LABELS: Record<string, string> = {
  DEPLOYMENT_WINDOW: 'Ventana de despliegue',
  PROCESS_CHANGE: 'Cambio de proceso',
  REMINDER: 'Recordatorio',
  CRITICAL: 'Urgente / Crítico',
};

export function AnnouncementsPage() {
  const { member } = useAuthStore();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const isLeader = member?.role === 'LEADER';

  const [catFilter, setCatFilter] = useState('ALL');
  const [areaFilter, setAreaFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);

  // Modal form state
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [priority, setPriority] = useState<'INFO' | 'IMPORTANT' | 'CRITICAL'>('IMPORTANT');
  const [category, setCategory] = useState<'DEPLOYMENT_WINDOW' | 'PROCESS_CHANGE' | 'REMINDER' | 'CRITICAL'>('DEPLOYMENT_WINDOW');
  const [scope, setScope] = useState<'GLOBAL' | 'AREA'>('GLOBAL');
  const [referenceText, setReferenceText] = useState('');
  const [pinned, setPinned] = useState(false);
  const [requireAck, setRequireAck] = useState(true);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const { data: announcements = [] } = useQuery({
    queryKey: ['announcements'],
    queryFn: async () =>
      (await apiClient.get<{ announcements: AnnouncementItem[] }>('/announcements')).data.announcements,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['announcements'] });

  const createMutation = useMutation({
    mutationFn: async () => {
      await apiClient.post('/announcements', {
        title,
        body,
        priority,
        category,
        scope,
        referenceText: referenceText.trim() || null,
        pinned,
        requireAck,
      });
    },
    onSuccess: () => {
      setShowModal(false);
      setTitle('');
      setBody('');
      setReferenceText('');
      setPinned(false);
      setRequireAck(true);
      setError(null);
      refresh();
    },
    onError: (err) => setError(extractErrorMessage(err, 'No se pudo publicar el anuncio')),
  });

  const pinMutation = useMutation({
    mutationFn: async (id: string) => apiClient.patch(`/announcements/${id}/pin`),
    onSuccess: refresh,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => apiClient.delete(`/announcements/${id}`),
    onSuccess: refresh,
  });

  const readMutation = useMutation({
    mutationFn: async (id: string) => apiClient.post(`/announcements/${id}/read`),
    onSuccess: refresh,
  });

  const reactMutation = useMutation({
    mutationFn: async ({ id, reactionKey }: { id: string; reactionKey: string }) =>
      apiClient.post(`/announcements/${id}/reactions`, { reactionKey }),
    onSuccess: refresh,
  });

  const commentMutation = useMutation({
    mutationFn: async ({ id, text }: { id: string; text: string }) =>
      apiClient.post(`/announcements/${id}/comments`, { body: text }),
    onSuccess: (_data, vars) => {
      setCommentDrafts((prev) => ({ ...prev, [vars.id]: '' }));
      refresh();
    },
  });

  const pinnedCount = announcements.filter((a) => a.pinned).length;
  const pendingReadCount = announcements.filter(
    (a) => a.requireAck && member && !a.readByMemberIds.includes(member.id)
  ).length;

  const filtered = announcements.filter((ann) => {
    if (catFilter === 'PINNED' && !ann.pinned) return false;
    if (catFilter === 'CRITICAL' && ann.priority !== 'CRITICAL' && ann.category !== 'CRITICAL') return false;
    if (catFilter !== 'ALL' && catFilter !== 'PINNED' && catFilter !== 'CRITICAL' && ann.category !== catFilter) return false;
    if (areaFilter === 'GLOBAL' && ann.scope !== 'GLOBAL') return false;
    if (areaFilter !== 'ALL' && areaFilter !== 'GLOBAL' && ann.targetAreaCode !== areaFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      if (!`${ann.title} ${ann.body} ${ann.referenceText ?? ''}`.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const onPublish = (e: FormEvent) => {
    e.preventDefault();
    createMutation.mutate();
  };

  return (
    <div className="space-y-5 text-xs max-w-[1440px] mx-auto">
      {/* Banner superior verde bosque fiel al mockup */}
      <section className="bg-[#0F4C3A] text-white rounded-xl px-6 sm:px-7 py-5 sm:py-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-100/90">
              {t('announcements.bannerEyebrow')}
            </span>
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white/15 text-white border border-white/20">
              {t('announcements.activeRole')} {member?.displayName} · {member?.role}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">{t('announcements.title')}</h1>
          <p className="text-xs sm:text-[13px] text-emerald-50/90 max-w-2xl">
            {t('announcements.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="bg-white/10 border border-white/15 rounded-xl px-3.5 py-2 text-center">
              <span className="block text-[10px] text-emerald-100/80 uppercase">{t('announcements.kpiActive')}</span>
              <span className="text-base font-bold">{announcements.length}</span>
            </div>
            <div className="bg-white/10 border border-white/15 rounded-xl px-3.5 py-2 text-center">
              <span className="block text-[10px] text-emerald-100/80 uppercase">{t('announcements.kpiPinned')}</span>
              <span className="text-base font-bold">{pinnedCount}</span>
            </div>
            <div className="bg-white/10 border border-white/15 rounded-xl px-3.5 py-2 text-center">
              <span className="block text-[10px] text-emerald-100/80 uppercase">{t('announcements.kpiUnread')}</span>
              <span className="text-base font-bold text-amber-200">{pendingReadCount}</span>
            </div>
          </div>

          {isLeader ? (
            <button
              onClick={() => setShowModal(true)}
              className="px-4 py-2.5 rounded-xl bg-white hover:bg-[#EAF3F0] text-[#0F4C3A] font-bold transition shadow-sm inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> {t('announcements.newAnnouncement')}
            </button>
          ) : (
            <div className="px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 text-emerald-50 inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              <span>{t('announcements.leaderOnly')}</span>
            </div>
          )}
        </div>
      </section>

      {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700">{error}</div>}

      {/* Barra de filtros y búsqueda */}
      <section className="bg-white border border-[#E2E6E4] rounded-xl p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            ['ALL', t('announcements.filterAll'), announcements.length],
            ['PINNED', t('announcements.filterPinned'), pinnedCount],
            ['CRITICAL', t('announcements.filterCritical'), announcements.filter((a) => a.priority === 'CRITICAL' || a.category === 'CRITICAL').length],
            ['DEPLOYMENT_WINDOW', t('announcements.filterDeployment'), announcements.filter((a) => a.category === 'DEPLOYMENT_WINDOW').length],
            ['PROCESS_CHANGE', t('announcements.filterProcess'), announcements.filter((a) => a.category === 'PROCESS_CHANGE').length],
            ['REMINDER', t('announcements.filterReminder'), announcements.filter((a) => a.category === 'REMINDER').length],
          ].map(([key, label, count]) => (
            <button
              key={String(key)}
              onClick={() => setCatFilter(String(key))}
              className={
                catFilter === key
                  ? 'px-3 py-1.5 rounded-lg border border-[#0F4C3A] bg-[#EAF3F0]/75 text-[#0F4C3A] font-semibold'
                  : 'px-3 py-1.5 rounded-lg border border-[#E2E6E4] bg-white text-[#5F6C68] hover:bg-gray-50 font-medium'
              }
            >
              {label} <span className="ml-1 font-bold">{count}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
          <select
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-[#E2E6E4] bg-white text-[#1A2421] font-medium"
          >
            <option value="ALL">{t('announcements.allAudiences')}</option>
            <option value="GLOBAL">{t('announcements.wholeTeam')}</option>
            <option value="FTS">FTS</option>
            <option value="PSDS">PSDS</option>
            <option value="REPORT">REPORT</option>
            <option value="LU">LU</option>
            <option value="ETC">ETC</option>
          </select>

          <div className="relative flex-1 sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#5F6C68] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar anuncio o palabra clave..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#E2E6E4] bg-[#F5F6F5] focus:bg-white focus:outline-none focus:border-[#0F4C3A]"
            />
          </div>
        </div>
      </section>

      {/* Feed de anuncios */}
      <div className="space-y-4">
        {filtered.length === 0 ? (
          <div className="bg-white border border-dashed border-[#E2E6E4] rounded-xl p-10 text-center text-[#5F6C68]">
            No hay anuncios publicados que coincidan con los filtros actuales.
          </div>
        ) : (
          filtered.map((ann) => {
            const pMeta = PRIORITY_META[ann.priority] ?? PRIORITY_META.INFO;
            const hasRead = member ? ann.readByMemberIds.includes(member.id) : false;
            const ackPct = Math.round((ann.readByMemberIds.length / Math.max(ann.totalActiveMembers, 1)) * 100);

            return (
              <article
                key={ann.id}
                className={`bg-white border border-[#E2E6E4] ${pMeta.borderLeft} rounded-xl p-4 sm:p-5 space-y-4`}
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {ann.pinned && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#EAF3F0] text-[#0F4C3A] border border-[#0F4C3A]/20">
                          📌 Fijado
                        </span>
                      )}
                      <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${pMeta.badge}`}>
                        {pMeta.label}
                      </span>
                      <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#F5F6F5] border border-[#E2E6E4] text-[#5F6C68]">
                        {CATEGORY_LABELS[ann.category] ?? ann.category}
                      </span>
                      <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white border border-[#E2E6E4] text-[#1A2421]">
                        Audiencia: {ann.scope === 'GLOBAL' ? 'Todo el equipo' : `Área ${ann.targetAreaCode}`}
                      </span>
                    </div>
                    <h2 className="text-base sm:text-lg font-bold text-[#1A2421]">{ann.title}</h2>
                    <div className="text-[#5F6C68]">
                      Publicado por <strong className="text-[#1A2421]">{ann.authorName}</strong> · <span className="text-[#0F4C3A] font-medium">Líder de Equipo</span>
                    </div>
                  </div>

                  {isLeader && (
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => pinMutation.mutate(ann.id)}
                        className="px-2.5 py-1 rounded-lg border border-[#E2E6E4] hover:bg-gray-50 inline-flex items-center gap-1"
                      >
                        <Pin className="w-3 h-3" /> {ann.pinned ? 'Fijado' : 'Fijar'}
                      </button>
                      <button
                        onClick={() => deleteMutation.mutate(ann.id)}
                        className="px-2.5 py-1 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" /> Eliminar
                      </button>
                    </div>
                  )}
                </div>

                <div className="text-[13px] text-[#1A2421] leading-relaxed whitespace-pre-line bg-[#F5F6F5]/60 p-3.5 rounded-xl border border-[#EEF1EF]">
                  {ann.body}
                </div>

                {ann.referenceText && (
                  <div className="px-3 py-2 rounded-lg bg-[#EAF3F0]/50 border border-[#0F4C3A]/20 text-[#0F4C3A] font-medium">
                    🔗 {ann.referenceText}
                  </div>
                )}

                {ann.requireAck && (
                  <div className="p-3 rounded-xl bg-[#F5F6F5] border border-[#E2E6E4] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-center gap-3 flex-1">
                      <div className="w-36 h-2 rounded-full bg-gray-200 overflow-hidden">
                        <div className="h-full bg-[#0F4C3A]" style={{ width: `${ackPct}%` }} />
                      </div>
                      <span className="text-[11px] text-[#5F6C68]">
                        Confirmado por <strong className="text-[#1A2421]">{ann.readByMemberIds.length} de {ann.totalActiveMembers}</strong> integrantes ({ackPct}%)
                      </span>
                    </div>
                    <button
                      disabled={hasRead}
                      onClick={() => readMutation.mutate(ann.id)}
                      className={
                        hasRead
                          ? 'px-3 py-1.5 rounded-lg bg-[#EAF3F0] text-[#0F4C3A] border border-[#0F4C3A]/30 font-semibold inline-flex items-center gap-1'
                          : 'px-3 py-1.5 rounded-lg bg-[#0F4C3A] hover:bg-[#0A3629] text-white font-semibold'
                      }
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {hasRead ? 'Lectura confirmada' : 'Confirmar lectura'}
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {REACTIONS.map((r) => {
                      const users = ann.reactions[r.key] ?? [];
                      const reacted = member ? users.includes(member.id) : false;
                      return (
                        <button
                          key={r.key}
                          onClick={() => reactMutation.mutate({ id: ann.id, reactionKey: r.key })}
                          className={
                            reacted
                              ? 'px-2.5 py-1 rounded-full border border-[#0F4C3A] bg-[#EAF3F0] text-[#0F4C3A] font-semibold'
                              : 'px-2.5 py-1 rounded-full border border-[#E2E6E4] bg-[#F5F6F5] hover:bg-white text-[#5F6C68]'
                          }
                        >
                          {r.emoji} {r.label} <strong>{users.length}</strong>
                        </button>
                      );
                    })}
                  </div>
                  <span className="text-[11px] text-[#5F6C68]">{ann.comments.length} comentarios</span>
                </div>

                <div className="pt-3 border-t border-[#EEF1EF] space-y-2.5">
                  {ann.comments.map((c) => (
                    <div
                      key={c.id}
                      className={`p-2.5 rounded-xl ${
                        c.authorIsLeader ? 'bg-[#EAF3F0]/55 border border-[#0F4C3A]/20' : 'bg-[#F5F6F5] border border-[#EEF1EF]'
                      }`}
                    >
                      <strong className="text-[#1A2421]">{c.authorName}</strong>
                      {c.authorIsLeader && (
                        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-[#0F4C3A] text-white text-[10px] font-bold">Líder</span>
                      )}
                      <p className="mt-0.5 text-[#1A2421]">{c.body}</p>
                    </div>
                  ))}
                  <div className="flex gap-2">
                    <input
                      value={commentDrafts[ann.id] ?? ''}
                      onChange={(e) => setCommentDrafts((prev) => ({ ...prev, [ann.id]: e.target.value }))}
                      placeholder={`Escribe un comentario como ${member?.displayName ?? 'miembro'}...`}
                      className="flex-1 px-3 py-2 rounded-lg border border-[#E2E6E4] bg-[#F5F6F5] focus:bg-white focus:outline-none focus:border-[#0F4C3A]"
                    />
                    <button
                      onClick={() => {
                        const text = (commentDrafts[ann.id] ?? '').trim();
                        if (text) commentMutation.mutate({ id: ann.id, text });
                      }}
                      className="px-3.5 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0A3629] text-white font-semibold"
                    >
                      Comentar
                    </button>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Modal: Nuevo anuncio (solo LEADER) */}
      {showModal && isLeader && (
        <div className="fixed inset-0 bg-black/45 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={onPublish} className="bg-white rounded-2xl border border-[#E2E6E4] shadow-2xl w-full max-w-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#EEF1EF] bg-[#F5F6F5] flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[#1A2421]">Publicar nuevo anuncio oficial</h2>
                <p className="text-[11px] text-[#5F6C68]">Los integrantes podrán confirmar lectura, reaccionar y comentar.</p>
              </div>
              <button type="button" onClick={() => setShowModal(false)} className="text-[#5F6C68] hover:text-[#1A2421]">✕</button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block font-semibold text-[#1A2421] mb-1">Título del comunicado *</label>
                <input required value={title} onChange={(e) => setTitle(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#E2E6E4]" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-[#1A2421] mb-1">Prioridad</label>
                  <select value={priority} onChange={(e) => setPriority(e.target.value as 'INFO' | 'IMPORTANT' | 'CRITICAL')} className="w-full px-2.5 py-2 rounded-lg border border-[#E2E6E4] bg-white">
                    <option value="INFO">Informativo</option>
                    <option value="IMPORTANT">Importante</option>
                    <option value="CRITICAL">Urgente / Crítico</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#1A2421] mb-1">Categoría</label>
                  <select value={category} onChange={(e) => setCategory(e.target.value as 'DEPLOYMENT_WINDOW' | 'PROCESS_CHANGE' | 'REMINDER' | 'CRITICAL')} className="w-full px-2.5 py-2 rounded-lg border border-[#E2E6E4] bg-white">
                    <option value="DEPLOYMENT_WINDOW">Ventana de despliegue</option>
                    <option value="PROCESS_CHANGE">Cambio de proceso</option>
                    <option value="REMINDER">Recordatorio</option>
                    <option value="CRITICAL">Urgente / Crítico</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#1A2421] mb-1">Audiencia</label>
                  <select value={scope} onChange={(e) => setScope(e.target.value as 'GLOBAL' | 'AREA')} className="w-full px-2.5 py-2 rounded-lg border border-[#E2E6E4] bg-white">
                    <option value="GLOBAL">Todo el equipo</option>
                    <option value="AREA">Mi área ({member?.areaCode})</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#1A2421] mb-1">Mensaje del anuncio *</label>
                <textarea required rows={4} value={body} onChange={(e) => setBody(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#E2E6E4]" />
              </div>

              <div>
                <label className="block font-semibold text-[#1A2421] mb-1">Referencia o enlace rápido (opcional)</label>
                <input value={referenceText} onChange={(e) => setReferenceText(e.target.value)} placeholder="Ej. Despliegue v2.14.0-PSDS · Manual Smart Operator v3.0" className="w-full px-3 py-2 rounded-lg border border-[#E2E6E4]" />
              </div>

              <div className="flex flex-wrap gap-5 bg-[#F5F6F5] p-3 rounded-xl border border-[#E2E6E4]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} className="accent-[#0F4C3A] w-4 h-4" />
                  <span>📌 Fijar en la parte superior</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={requireAck} onChange={(e) => setRequireAck(e.target.checked)} className="accent-[#0F4C3A] w-4 h-4" />
                  <span>✓ Requerir confirmación de lectura</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#EEF1EF]">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 rounded-lg border border-[#E2E6E4]">
                  Cancelar
                </button>
                <button type="submit" disabled={createMutation.isPending} className="px-4 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0A3629] text-white font-semibold">
                  Publicar anuncio
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
