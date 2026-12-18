import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Download, Pencil, Pin, Plus, Search, Trash2, UploadCloud, X } from 'lucide-react';
import { apiClient, extractErrorMessage } from '../shared/api/client';
import { useAuthStore } from '../app/store/authStore';
import type { Area } from '../entities/member/model/types';

interface KnowledgeDoc {
  id: string;
  areaCode: string | null;
  category: 'ONBOARDING' | 'MONITORING' | 'APP_MANUAL' | 'STANDARDS';
  title: string;
  summary: string;
  fileType: string;
  fileName: string;
  currentVersion: string;
  essential: boolean;
  pinned: boolean;
  sections: string[];
  authorName: string;
  updatedAt: string;
}

const CATEGORIES = [
  { id: 'ALL', label: 'Todos' },
  { id: 'ONBOARDING', label: 'Onboarding / Nuevos' },
  { id: 'MONITORING', label: 'Monitoreo' },
  { id: 'APP_MANUAL', label: 'Manuales de Aplicaciones' },
  { id: 'STANDARDS', label: 'Estándares y Despliegues' },
];

const CATEGORY_LABELS: Record<string, string> = {
  ONBOARDING: 'Onboarding / Nuevos',
  MONITORING: 'Monitoreo',
  APP_MANUAL: 'Manuales de Aplicaciones',
  STANDARDS: 'Estándares y Despliegues',
};

function fileTypeBadgeClass(type: string) {
  if (type === 'PDF') return 'bg-red-50 text-red-700 border-red-200';
  if (type === 'DOCX') return 'bg-blue-50 text-blue-700 border-blue-200';
  return 'bg-[#EAF3F0] text-[#0F4C3A] border-[#0F4C3A]/20';
}

function categoryBadgeClass(cat: string) {
  if (cat === 'ONBOARDING') return 'bg-emerald-50 text-emerald-800 border-emerald-200';
  if (cat === 'MONITORING') return 'bg-amber-50 text-amber-800 border-amber-200';
  if (cat === 'APP_MANUAL') return 'bg-sky-50 text-sky-800 border-sky-200';
  return 'bg-purple-50 text-purple-800 border-purple-200';
}

export function DocumentsHubPage() {
  const { member } = useAuthStore();
  const { t } = useTranslation();
  const canDelete = member?.role === 'ADMIN' || member?.role === 'LEADER';

  const getCategoryLabel = (id: string) => {
    if (id === 'ALL') return t('documents.catAll');
    if (id === 'ONBOARDING') return t('documents.catOnboarding');
    if (id === 'MONITORING') return t('documents.catMonitoring');
    if (id === 'APP_MANUAL') return t('documents.catAppManual');
    if (id === 'STANDARDS') return t('documents.catStandards');
    return id;
  };
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [catFilter, setCatFilter] = useState('ALL');
  const [areaFilter, setAreaFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [onlyEssential, setOnlyEssential] = useState(false);

  const [selectedDoc, setSelectedDoc] = useState<KnowledgeDoc | null>(null);
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [showUploadModal, setShowUploadModal] = useState(false);

  // Modal form state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('ONBOARDING');
  const [areaCode, setAreaCode] = useState('GENERAL');
  const [version, setVersion] = useState('v1.0');
  const [summary, setSummary] = useState('');
  const [stepsText, setStepsText] = useState('');
  const [essential, setEssential] = useState(true);
  const [pinned, setPinned] = useState(false);
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: docs = [] } = useQuery({
    queryKey: ['knowledge-docs'],
    queryFn: async () => (await apiClient.get<{ docs: KnowledgeDoc[] }>('/knowledge/docs')).data.docs,
  });

  const { data: areas = [] } = useQuery({
    queryKey: ['areas'],
    queryFn: async () => (await apiClient.get<{ areas: Area[] }>('/areas')).data.areas,
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const sections = stepsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      if (editingDocId) {
        await apiClient.put(`/knowledge/docs/${editingDocId}`, {
          areaCode: areaCode === 'GENERAL' ? null : areaCode,
          category,
          title,
          summary,
          version,
          essential,
          pinned,
          sections: sections.length ? sections : ['1. Objetivo y alcance', '2. Procedimiento operativo', '3. Escalamiento'],
        });
      } else if (attachedFile) {
        const form = new FormData();
        form.append('file', attachedFile);
        form.append('title', title);
        form.append('category', category);
        form.append('summary', summary);
        form.append('version', version);
        form.append('essential', String(essential));
        form.append('pinned', String(pinned));
        await apiClient.post('/knowledge/docs/upload', form);
      } else {
        await apiClient.post('/knowledge/docs', {
          areaCode: areaCode === 'GENERAL' ? null : areaCode,
          category,
          title,
          summary,
          version,
          essential,
          pinned,
          sections: sections.length ? sections : ['1. Objetivo y alcance', '2. Procedimiento operativo', '3. Escalamiento'],
        });
      }
    },
    onSuccess: () => {
      setShowUploadModal(false);
      setEditingDocId(null);
      setSelectedDoc(null);
      setTitle('');
      setSummary('');
      setStepsText('');
      setVersion('v1.0');
      setAttachedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setError(null);
      queryClient.invalidateQueries({ queryKey: ['knowledge-docs'] });
    },
    onError: (err) => setError(extractErrorMessage(err, 'No se pudo guardar el documento')),
  });

  const pinMutation = useMutation({
    mutationFn: async (id: string) => apiClient.patch(`/knowledge/docs/${id}/pin`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['knowledge-docs'] }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => apiClient.delete(`/knowledge/docs/${id}`),
    onSuccess: () => {
      setSelectedDoc(null);
      queryClient.invalidateQueries({ queryKey: ['knowledge-docs'] });
    },
    onError: (err) => setError(extractErrorMessage(err, 'No se pudo eliminar el documento')),
  });

  const openEditModal = (doc: KnowledgeDoc) => {
    setEditingDocId(doc.id);
    setTitle(doc.title);
    setCategory(doc.category);
    setAreaCode(doc.areaCode ?? 'GENERAL');
    setVersion(doc.currentVersion);
    setSummary(doc.summary);
    setStepsText(doc.sections.join('\n'));
    setEssential(doc.essential);
    setPinned(doc.pinned);
    setAttachedFile(null);
    setShowUploadModal(true);
  };

  const downloadDoc = async (doc: KnowledgeDoc) => {
    try {
      setError(null);
      const res = await apiClient.get(`/knowledge/docs/${doc.id}/download`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.fileName;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(extractErrorMessage(err, 'Este documento no tiene un archivo físico adjunto todavía.'));
    }
  };

  const onFilePick = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0] ?? null;
    setAttachedFile(picked);
    if (picked && !title.trim()) {
      setTitle(picked.name.replace(/\.[^.]+$/, ''));
    }
  };

  const pinnedDocs = docs.filter((d) => d.pinned);
  const filtered = docs.filter((d) => {
    if (catFilter !== 'ALL' && d.category !== catFilter) return false;
    if (areaFilter !== 'ALL') {
      const docArea = d.areaCode ?? 'GENERAL';
      if (docArea !== areaFilter) return false;
    }
    if (onlyEssential && !d.essential) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      if (!`${d.title} ${d.summary} ${d.authorName} ${d.currentVersion} ${d.fileName}`.toLowerCase().includes(q)) {
        return false;
      }
    }
    return true;
  });

  const onSubmitModal = (e: FormEvent) => {
    e.preventDefault();
    createMutation.mutate();
  };

  return (
    <div className="space-y-5 text-xs">
      {/* Encabezado fiel al mockup con botón + Subir documento / guía */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#1A2421]">
            {t('documents.title')}
          </h1>
          <p className="text-xs sm:text-[13px] text-[#5F6C68] mt-0.5">
            {t('documents.subtitle')}
          </p>
        </div>

        <button
          onClick={() => setShowUploadModal(true)}
          className="self-start sm:self-auto px-4 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0A3629] text-white text-xs font-semibold transition flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>{t('documents.uploadBtn')}</span>
        </button>
      </section>

      {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700">{error}</div>}

      {/* Bloque superior: Lecturas esenciales */}
      <section className="bg-white border border-[#E2E6E4] rounded-xl p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-lg bg-[#EAF3F0] text-[#0F4C3A] flex items-center justify-center text-xs font-bold">
              ★
            </span>
            <div>
              <h2 className="text-sm font-bold text-[#1A2421]">{t('documents.essentialTitle')}</h2>
              <p className="text-[11px] text-[#5F6C68]">{t('documents.essentialSubtitle')}</p>
            </div>
          </div>
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#F6F7F6] border border-[#E2E6E4] text-[#5F6C68]">
            {t('documents.pinnedCount', { count: pinnedDocs.length })}
          </span>
        </div>

        {pinnedDocs.length === 0 ? (
          <div className="py-5 text-center text-[#5F6C68] bg-[#F6F7F6] rounded-xl border border-dashed border-[#E2E6E4]">
            {t('documents.noPinned')}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {pinnedDocs.map((doc) => (
              <article
                key={doc.id}
                onClick={() => setSelectedDoc(doc)}
                className="p-3.5 rounded-xl bg-[#F6F7F6] hover:bg-[#EAF3F0]/55 border border-[#E2E6E4] hover:border-[#0F4C3A] cursor-pointer transition flex flex-col justify-between gap-2.5"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${fileTypeBadgeClass(doc.fileType)}`}>
                        {doc.fileType}
                      </span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-white border border-[#E2E6E4] text-[#1A2421]">
                        {doc.areaCode ?? t('documents.general')}
                      </span>
                      <span className="font-mono text-[10px] font-bold text-[#5F6C68]">{doc.currentVersion}</span>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        pinMutation.mutate(doc.id);
                      }}
                      className="text-[11px] text-[#0F4C3A] hover:bg-white px-1.5 py-0.5 rounded"
                    >
                      {t('documents.pinnedBadge')}
                    </button>
                  </div>
                  <h3 className="text-[13px] font-bold text-[#1A2421] leading-snug">{doc.title}</h3>
                  <p className="text-[11px] text-[#5F6C68] line-clamp-2">{doc.summary}</p>
                </div>
                <div className="pt-2 border-t border-[#E2E6E4]/80 flex items-center justify-between text-[11px]">
                  <span className="text-[#5F6C68]">{doc.authorName}</span>
                  <span className="font-semibold text-[#0F4C3A]">{t('documents.readGuide')}</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Catálogo principal */}
      <section className="bg-white border border-[#E2E6E4] rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3.5 border-b border-[#EEF1EF]">
          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORIES.map((c) => {
              const count = c.id === 'ALL' ? docs.length : docs.filter((d) => d.category === c.id).length;
              return (
                <button
                  key={c.id}
                  onClick={() => setCatFilter(c.id)}
                  className={
                    catFilter === c.id
                      ? 'px-3 py-1.5 rounded-lg border border-[#0F4C3A] bg-[#EAF3F0]/70 text-[#0F4C3A] font-semibold'
                      : 'px-3 py-1.5 rounded-lg border border-[#E2E6E4] bg-white text-[#5F6C68] hover:bg-gray-50 font-medium'
                  }
                >
                  {getCategoryLabel(c.id)} <span className="ml-1 font-bold">{count}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <select
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-[#E2E6E4] bg-white text-[#1A2421] font-medium"
            >
              <option value="ALL">{t('documents.allAreas')}</option>
              <option value="GENERAL">{t('documents.general')}</option>
              {areas.map((a) => (
                <option key={a.code} value={a.code}>{a.code}</option>
              ))}
            </select>

            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#5F6C68] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('documents.searchPlaceholder')}
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#E2E6E4] bg-[#F6F7F6] focus:bg-white focus:outline-none focus:border-[#0F4C3A]"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-[11px] text-[#5F6C68]">
          <span>{t('documents.showingSummary', { shown: filtered.length, total: docs.length })}</span>
          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={onlyEssential}
              onChange={(e) => setOnlyEssential(e.target.checked)}
              className="accent-[#0F4C3A] rounded w-3.5 h-3.5"
            />
            <span className="font-medium text-[#1A2421]">{t('documents.onlyEssential')}</span>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((doc) => (
            <article
              key={doc.id}
              onClick={() => setSelectedDoc(doc)}
              className="bg-white border border-[#E2E6E4] hover:border-[#0F4C3A] rounded-xl p-4 transition cursor-pointer flex flex-col justify-between gap-3"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${fileTypeBadgeClass(doc.fileType)}`}>
                      {doc.fileType}
                    </span>
                    <span className="font-mono font-bold text-[#1A2421] bg-[#F6F7F6] border border-[#E2E6E4] px-2 py-0.5 rounded">
                      {doc.currentVersion}
                    </span>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#F6F7F6] text-[#5F6C68] border border-[#E2E6E4]">
                      {doc.areaCode ?? 'General'}
                    </span>
                  </div>
                  {doc.essential && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#EAF3F0] text-[#0F4C3A] border border-[#0F4C3A]/20 shrink-0">
                      Esencial para nuevos
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="text-sm font-bold text-[#1A2421] leading-snug">{doc.title}</h3>
                  <p className="text-xs text-[#5F6C68] mt-1 line-clamp-2">{doc.summary}</p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                  <span className={`font-semibold px-2 py-0.5 rounded-full border ${categoryBadgeClass(doc.category)}`}>
                    {CATEGORY_LABELS[doc.category] ?? doc.category}
                  </span>
                  <span className="text-[#5F6C68]">{doc.authorName}</span>
                </div>
              </div>

              <div className="pt-2.5 border-t border-[#EEF1EF] flex items-center justify-between gap-2" onClick={(e) => e.stopPropagation()}>
                <button
                  onClick={() => setSelectedDoc(doc)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#EAF3F0]/70 hover:bg-[#0F4C3A] text-[#0F4C3A] hover:text-white font-semibold transition"
                >
                  Ver vista previa
                </button>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => downloadDoc(doc)}
                    className="px-2.5 py-1.5 rounded-lg border border-[#E2E6E4] hover:bg-gray-50 text-[#1A2421] font-medium inline-flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" /> Descargar
                  </button>
                  <button
                    onClick={() => pinMutation.mutate(doc.id)}
                    className="px-2.5 py-1.5 rounded-lg border border-[#E2E6E4] text-[#5F6C68] hover:text-[#0F4C3A] inline-flex items-center gap-1"
                  >
                    <Pin className="w-3 h-3" /> {doc.pinned ? 'Desfijar' : 'Fijar'}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Drawer de vista previa */}
      {selectedDoc && (
        <div className="fixed inset-0 bg-black/35 z-40 flex justify-end" onClick={() => setSelectedDoc(null)}>
          <aside className="w-full max-w-2xl bg-white h-full flex flex-col shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-[#E2E6E4] bg-[#F6F7F6] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className={`text-[11px] font-bold px-2 py-0.5 rounded border ${fileTypeBadgeClass(selectedDoc.fileType)}`}>
                  {selectedDoc.fileType}
                </span>
                <span className="font-mono font-bold px-2 py-0.5 rounded bg-white border border-[#E2E6E4]">
                  {selectedDoc.currentVersion}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#EAF3F0] text-[#0F4C3A] font-semibold">
                  Área: {selectedDoc.areaCode ?? 'General'}
                </span>
              </div>
              <button onClick={() => setSelectedDoc(null)} className="p-1 text-[#5F6C68] hover:text-[#1A2421]">✕</button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <div>
                <h2 className="text-xl font-bold text-[#1A2421]">{selectedDoc.title}</h2>
                <p className="text-[11px] text-[#5F6C68] mt-1">Publicado por <strong>{selectedDoc.authorName}</strong></p>
              </div>
              <div className="p-4 rounded-xl bg-[#F6F7F6] border border-[#E2E6E4]">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#0F4C3A] mb-1">Resumen ejecutivo</div>
                <p className="text-[#1A2421] leading-relaxed">{selectedDoc.summary}</p>
              </div>
              <div className="border border-[#E2E6E4] rounded-xl p-4 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#1A2421]">Tabla de contenido y pasos clave</div>
                {selectedDoc.sections.map((s, i) => (
                  <div key={i} className="p-2.5 rounded-lg bg-[#F6F7F6] border border-[#EEF1EF]">{s}</div>
                ))}
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-[#E2E6E4] bg-[#F6F7F6] flex flex-wrap items-center justify-between gap-2">
              <span className="text-[#5F6C68] truncate max-w-[200px]">Archivo: {selectedDoc.fileName}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEditModal(selectedDoc)}
                  className="px-3 py-2 rounded-lg border border-[#E2E6E4] bg-white hover:bg-gray-50 text-[#1A2421] font-semibold inline-flex items-center gap-1"
                >
                  <Pencil className="w-3.5 h-3.5" /> Editar
                </button>
                {canDelete && (
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`¿Eliminar "${selectedDoc.title}" y su archivo adjunto?`)) {
                        deleteMutation.mutate(selectedDoc.id);
                      }
                    }}
                    className="px-3 py-2 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-700 font-semibold inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Eliminar
                  </button>
                )}
                <button
                  onClick={() => downloadDoc(selectedDoc)}
                  className="px-4 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0A3629] text-white font-semibold inline-flex items-center gap-1.5 shrink-0"
                >
                  <Download className="w-3.5 h-3.5" /> Descargar
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Modal: Subir documento / guía (fiel al mockup) */}
      {showUploadModal && (
        <div className="fixed inset-0 bg-black/45 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={onSubmitModal} className="bg-white rounded-2xl border border-[#E2E6E4] shadow-2xl w-full max-w-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#EEF1EF] flex items-center justify-between bg-[#F6F7F6]">
              <div>
                <h2 className="text-base font-bold text-[#1A2421]">Subir documento o guía operativa</h2>
                <p className="text-[11px] text-[#5F6C68]">El archivo quedará disponible para todo el equipo FMS.</p>
              </div>
              <button type="button" onClick={() => setShowUploadModal(false)} className="text-[#5F6C68] hover:text-[#1A2421]">✕</button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block font-semibold text-[#1A2421] mb-1">Título del documento o guía *</label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ej. Manual Operativo: Aplicación Smart Operator"
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E6E4]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-[#1A2421] mb-1">Categoría *</label>
                  <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full px-2.5 py-2 rounded-lg border border-[#E2E6E4] bg-white">
                    {CATEGORIES.filter((c) => c.id !== 'ALL').map((c) => (
                      <option key={c.id} value={c.id}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#1A2421] mb-1">Área relacionada</label>
                  <select value={areaCode} onChange={(e) => setAreaCode(e.target.value)} className="w-full px-2.5 py-2 rounded-lg border border-[#E2E6E4] bg-white">
                    <option value="GENERAL">General</option>
                    {areas.map((a) => (
                      <option key={a.code} value={a.code}>{a.code}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#1A2421] mb-1">Versión</label>
                  <input value={version} onChange={(e) => setVersion(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#E2E6E4] font-mono" />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#1A2421] mb-1">Resumen ejecutivo / alcance</label>
                <textarea rows={2} value={summary} onChange={(e) => setSummary(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#E2E6E4]" />
              </div>

              <div>
                <label className="block font-semibold text-[#1A2421] mb-1">Pasos clave o índice rápido (uno por línea)</label>
                <textarea
                  rows={3}
                  value={stepsText}
                  onChange={(e) => setStepsText(e.target.value)}
                  placeholder={'1. Acceso y credenciales iniciales\n2. Verificación de estado de flota\n3. Escalamiento'}
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E6E4]"
                />
              </div>

              {/* Zona punteada de archivo adjunto */}
              <input ref={fileInputRef} type="file" onChange={onFilePick} className="hidden" />
              <div className="border border-dashed border-[#0F4C3A]/40 bg-[#EAF3F0]/35 rounded-xl p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <UploadCloud className="w-5 h-5 text-[#0F4C3A] shrink-0" />
                  <div className="truncate">
                    {attachedFile ? (
                      <span className="font-bold text-[#1A2421]">{attachedFile.name} ({(attachedFile.size / 1024).toFixed(1)} KB)</span>
                    ) : (
                      <span className="text-[#0F4C3A] font-semibold">Adjuntar archivo (.PDF, .DOCX, .XLSX, .MD)</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {attachedFile && (
                    <button type="button" onClick={() => setAttachedFile(null)} className="p-1 text-[#5F6C68] hover:text-red-700">
                      <X className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-lg bg-white border border-[#E2E6E4] hover:bg-gray-50 font-semibold"
                  >
                    Examinar...
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-5">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={essential} onChange={(e) => setEssential(e.target.checked)} className="accent-[#0F4C3A] w-4 h-4" />
                  <span>Marcar como <strong>Esencial para nuevos</strong></span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} className="accent-[#0F4C3A] w-4 h-4" />
                  <span>Fijar en lecturas esenciales</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#EEF1EF]">
                <button type="button" onClick={() => setShowUploadModal(false)} className="px-4 py-2 rounded-lg border border-[#E2E6E4]">
                  Cancelar
                </button>
                <button type="submit" disabled={createMutation.isPending} className="px-4 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0A3629] text-white font-semibold">
                  {createMutation.isPending ? 'Guardando...' : 'Guardar en biblioteca'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
