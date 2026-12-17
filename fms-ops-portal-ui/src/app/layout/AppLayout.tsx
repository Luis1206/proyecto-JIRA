import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, Search, Users, LogOut } from 'lucide-react';
import { apiClient } from '../../shared/api/client';
import { useAuthStore } from '../store/authStore';
import { translations, type Lang } from '../../shared/i18n/translations';
import type { Area } from '../../entities/member/model/types';

interface OverviewAreaSummary {
  areaCode: string;
  health: 'GREEN' | 'AMBER' | 'RED';
  ticketsTotal: number;
  inProgressCount: number;
  blockedCount: number;
  readyDeploymentsCount: number;
}

interface OverviewPayload {
  areas: OverviewAreaSummary[];
  unreadAnnouncementsCount?: number;
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .substring(0, 2)
    .toUpperCase();
}

export function AppLayout() {
  const { member, lang, setLang, setMember } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const t = translations[lang];

  const [areasOpen, setAreasOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');

  const areasRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);

  const isAuthenticated = Boolean(member && !member.mustChangePassword);

  const { data: areasData = [] } = useQuery({
    queryKey: ['areas'],
    queryFn: async () => (await apiClient.get<{ areas: Area[] }>('/areas')).data.areas,
    enabled: isAuthenticated,
  });

  const { data: overview } = useQuery({
    queryKey: ['dashboard-overview'],
    queryFn: async () => (await apiClient.get<OverviewPayload>('/dashboard/overview')).data,
    enabled: isAuthenticated,
    staleTime: 30_000,
  });

  const { data: myItems = [] } = useQuery({
    queryKey: ['my-workspace'],
    queryFn: async () =>
      (await apiClient.get<{ items: { assignmentId: string }[] }>('/dashboard/my-workspace')).data.items,
    enabled: isAuthenticated,
    staleTime: 30_000,
  });

  // Close dropdowns on outside click & handle Ctrl+K / ESC
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (areasRef.current && !areasRef.current.contains(e.target as Node)) {
        setAreasOpen(false);
      }
      if (userRef.current && !userRef.current.contains(e.target as Node)) {
        setUserOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setAreasOpen(false);
        setUserOpen(false);
        setCmdQuery('');
        setCmdOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
        setAreasOpen(false);
        setUserOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleLogout = async () => {
    setUserOpen(false);
    await apiClient.post('/auth/logout');
    setMember(null);
    navigate('/login');
  };

  const areaStatsMap = useMemo(() => {
    const map = new Map<string, OverviewAreaSummary>();
    (overview?.areas ?? []).forEach((a) => map.set(a.areaCode, a));
    return map;
  }, [overview]);

  const isAreaRoute = location.pathname.startsWith('/areas/');
  const currentAreaCode = isAreaRoute ? location.pathname.split('/')[2] : null;
  const canManageUsers = member?.role === 'ADMIN' || member?.role === 'LEADER';
  const unreadAnnouncements = overview?.unreadAnnouncementsCount ?? 0;

  // Breadcrumb calculation
  const breadcrumbs = useMemo(() => {
    const path = location.pathname;
    if (path === '/') return [{ label: 'Inicio', to: '/' }, { label: t.overview }];
    if (path === '/my-workspace') return [{ label: 'Inicio', to: '/' }, { label: t.mySpace }];
    if (path === '/inbox') return [{ label: 'Inicio', to: '/' }, { label: `${t.tickets} (Buzón general)` }];
    if (path.startsWith('/areas/')) {
      return [
        { label: 'Inicio', to: '/' },
        { label: 'Áreas', to: '/' },
        { label: currentAreaCode ?? '' },
      ];
    }
    if (path === '/documents') return [{ label: 'Inicio', to: '/' }, { label: t.documents }];
    if (path === '/announcements') return [{ label: 'Inicio', to: '/' }, { label: t.announcements }];
    if (path === '/admin/users') {
      return [{ label: 'Inicio', to: '/' }, { label: 'Administración' }, { label: t.userAdmin }];
    }
    return [{ label: 'Inicio', to: '/' }];
  }, [location.pathname, currentAreaCode, t]);

  // Command palette items
  const commandItems = useMemo(() => {
    const base = [
      { label: `Ir a ${t.overview}`, category: 'Vista', to: '/' },
      { label: `Abrir ${t.mySpace}`, category: 'Vista', to: '/my-workspace' },
      { label: `Abrir ${t.tickets} (Buzón general CSV)`, category: 'Vista', to: '/inbox' },
      { label: `Abrir ${t.documents}`, category: 'Vista', to: '/documents' },
      { label: `Abrir ${t.announcements}`, category: 'Vista', to: '/announcements' },
    ];
    const areaCmds = areasData.map((a) => {
      const st = areaStatsMap.get(a.code);
      const hint = st?.blockedCount
        ? ` (${st.blockedCount} bloqueado${st.blockedCount > 1 ? 's' : ''})`
        : st?.ticketsTotal
          ? ` (${st.ticketsTotal} activos)`
          : '';
      return { label: `Ir a área ${a.code}${hint}`, category: 'Área', to: `/areas/${a.code}` };
    });
    const adminCmds = canManageUsers
      ? [{ label: `Abrir ${t.userAdmin}`, category: 'Admin', to: '/admin/users' }]
      : [];
    const all = [...areaCmds, ...base, ...adminCmds];
    const q = cmdQuery.trim().toLowerCase();
    return q ? all.filter((i) => `${i.label} ${i.category}`.toLowerCase().includes(q)) : all;
  }, [areasData, areaStatsMap, canManageUsers, cmdQuery, t]);

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    isActive
      ? 'px-2.5 py-1.5 rounded-lg bg-[#EAF3F0] text-[#0F4C3A] font-semibold transition inline-flex items-center gap-1.5 whitespace-nowrap'
      : 'px-2.5 py-1.5 rounded-lg text-[#5F6C68] hover:text-[#1A2421] hover:bg-[#F7F8F7] font-medium transition inline-flex items-center gap-1.5 whitespace-nowrap';

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8F7]">
      {/* ================================================================= */}
      {/* BARRA SUPERIOR COMPACTA DE 1 NIVEL (56px)                         */}
      {/* ================================================================= */}
      <header className="bg-white border-b border-[#E2E6E4] sticky top-0 z-30">
        <div className="w-full px-4 sm:px-5 h-14 flex items-center justify-between gap-3">
          {/* Izquierda: Logo + Navegación principal */}
          <div className="flex items-center gap-4 lg:gap-5 min-w-0">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="bg-[#C8102E] text-white px-2.5 py-1.5 rounded-[4px] flex flex-col justify-center leading-tight shadow-2xs shrink-0 text-left select-none"
            >
              <span className="font-bold text-[13px] tracking-tight">LG CNS FMS</span>
              <span className="text-[9px] opacity-90 font-normal">Fleet Management System</span>
            </button>

            <nav className="hidden md:flex items-center gap-1 lg:gap-1.5 text-[13px] whitespace-nowrap">
              <NavLink to="/" end className={navLinkClass}>
                {t.overview}
              </NavLink>

              <NavLink to="/my-workspace" className={navLinkClass}>
                <span>{t.mySpace}</span>
                {myItems.length > 0 && (
                  <span
                    className="w-2 h-2 rounded-full bg-amber-500"
                    title={`Tienes ${myItems.length} pendientes activos`}
                  />
                )}
              </NavLink>

              <NavLink to="/inbox" className={navLinkClass}>
                {t.tickets}
              </NavLink>

              {/* Dropdown: Áreas ▾ */}
              <div className="relative" ref={areasRef}>
                <button
                  type="button"
                  onClick={() => {
                    setUserOpen(false);
                    setAreasOpen((prev) => !prev);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg transition inline-flex items-center gap-1 whitespace-nowrap ${
                    isAreaRoute
                      ? 'bg-[#EAF3F0] text-[#0F4C3A] font-semibold'
                      : 'text-[#5F6C68] hover:text-[#1A2421] hover:bg-[#F7F8F7] font-medium'
                  }`}
                >
                  <span>{currentAreaCode ? `Áreas · ${currentAreaCode}` : 'Áreas'}</span>
                  <ChevronDown className="w-3.5 h-3.5 opacity-75" />
                </button>

                {areasOpen && (
                  <div className="absolute left-0 top-full mt-2 w-72 bg-white border border-[#E2E6E4] rounded-xl shadow-xl p-2 z-40">
                    <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#5F6C68]">
                      Áreas operativas FMS
                    </div>
                    <div className="space-y-0.5 mt-0.5">
                      {areasData.map((area) => {
                        const st = areaStatsMap.get(area.code);
                        const ticketsCount = st?.ticketsTotal ?? 0;
                        const blocked = st?.blockedCount ?? 0;
                        const active = currentAreaCode === area.code;

                        let badgeText = 'Estable';
                        let badgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
                        if (blocked > 0) {
                          badgeText = `${blocked} bloqueado${blocked > 1 ? 's' : ''}`;
                          badgeClass = 'bg-red-50 text-red-700 border-red-200';
                        } else if ((st?.inProgressCount ?? 0) > 0) {
                          badgeText = `${st?.inProgressCount} en curso`;
                          badgeClass = 'bg-sky-50 text-sky-700 border-sky-200';
                        }

                        return (
                          <button
                            key={area.code}
                            type="button"
                            onClick={() => {
                              setAreasOpen(false);
                              navigate(`/areas/${area.code}`);
                            }}
                            className={`w-full px-2.5 py-2 rounded-lg flex items-center justify-between text-left transition ${
                              active ? 'bg-[#EAF3F0]' : 'hover:bg-[#EAF3F0]/60'
                            }`}
                          >
                            <div>
                              <div className="font-bold text-xs text-[#1A2421]">{area.code}</div>
                              <div className="text-[11px] text-[#5F6C68]">
                                {ticketsCount} tiquete{ticketsCount === 1 ? '' : 's'}
                              </div>
                            </div>
                            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${badgeClass}`}>
                              {badgeText}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <NavLink to="/documents" className={navLinkClass}>
                {t.documents}
              </NavLink>

              <NavLink to="/announcements" className={navLinkClass}>
                <span>{t.announcements}</span>
                {unreadAnnouncements > 0 && (
                  <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-[#C8102E] text-white leading-tight">
                    {unreadAnnouncements}
                  </span>
                )}
              </NavLink>
            </nav>
          </div>

          {/* Derecha: Buscador global Ctrl+K + Chip unificado de usuario */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setAreasOpen(false);
                setUserOpen(false);
                setCmdQuery('');
                setCmdOpen(true);
              }}
              className="inline-flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg border border-[#E2E6E4] bg-[#F7F8F7] hover:bg-white hover:border-[#0F4C3A]/50 text-xs text-[#5F6C68] transition"
            >
              <Search className="w-3.5 h-3.5 text-[#5F6C68]" />
              <span className="hidden sm:inline">Buscar...</span>
              <kbd className="hidden lg:inline-block px-1.5 py-0.2 rounded bg-white border border-[#E2E6E4] text-[10px] font-mono font-semibold text-[#5F6C68]">
                Ctrl+K
              </kbd>
            </button>

            {/* Chip unificado de Usuario */}
            {member && (
              <div className="relative" ref={userRef}>
                <button
                  type="button"
                  onClick={() => {
                    setAreasOpen(false);
                    setUserOpen((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full border border-[#E2E6E4] bg-white hover:border-[#0F4C3A]/40 hover:bg-[#F7F8F7] transition"
                >
                  <span className="w-7 h-7 rounded-full bg-[#0F4C3A] text-white text-[11px] font-bold flex items-center justify-center">
                    {getInitials(member.displayName)}
                  </span>
                  <span className="hidden sm:inline text-xs font-semibold text-[#1A2421] max-w-[130px] truncate">
                    {member.displayName}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#5F6C68]" />
                </button>

                {userOpen && (
                  <div className="absolute right-0 top-full mt-2 w-64 bg-white border border-[#E2E6E4] rounded-xl shadow-xl p-2 z-40 text-xs">
                    <div className="px-3 py-2.5 border-b border-[#EEF1EF] mb-1.5">
                      <div className="font-bold text-[#1A2421] truncate">{member.displayName}</div>
                      <div className="text-[11px] font-semibold text-[#0F4C3A] mt-0.5 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0" />
                        <span className="truncate">
                          {member.role} ·{' '}
                          {member.areaCodes && member.areaCodes.length > 0
                            ? member.areaCodes.join(', ')
                            : member.areaCode}
                        </span>
                      </div>
                    </div>

                    {/* Selector de idioma integrado */}
                    <div className="px-3 py-2 border-b border-[#EEF1EF] mb-1.5">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-[#5F6C68] mb-1.5">
                        Idioma
                      </span>
                      <div className="grid grid-cols-3 gap-1">
                        {(['ES', 'KO', 'EN'] as Lang[]).map((code) => (
                          <button
                            key={code}
                            type="button"
                            onClick={() => setLang(code)}
                            className={`px-2 py-1 rounded border text-[11px] transition ${
                              lang === code
                                ? 'border-[#0F4C3A] text-[#0F4C3A] font-semibold bg-[#EAF3F0]/60'
                                : 'border-[#E2E6E4] text-[#5F6C68] hover:bg-gray-50 font-medium'
                            }`}
                          >
                            {code === 'KO' ? '한국어' : code}
                          </button>
                        ))}
                      </div>
                    </div>

                    {canManageUsers && (
                      <button
                        type="button"
                        onClick={() => {
                          setUserOpen(false);
                          navigate('/admin/users');
                        }}
                        className="w-full px-3 py-2 rounded-lg hover:bg-[#EAF3F0]/60 text-[#1A2421] font-medium flex items-center gap-2 text-left transition"
                      >
                        <Users className="w-4 h-4 text-[#0F4C3A]" />
                        <span>{t.userAdmin}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full px-3 py-2 rounded-lg hover:bg-red-50 text-red-700 font-medium flex items-center gap-2 text-left transition mt-0.5"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>{t.logout}</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ================================================================= */}
      {/* BARRA CONTEXTUAL DE BREADCRUMB                                    */}
      {/* ================================================================= */}
      <div className="bg-[#F7F8F7] border-b border-[#E2E6E4]/80 px-4 sm:px-6 py-2 flex items-center justify-between text-xs">
        <div className="flex items-center gap-1.5 text-[#5F6C68]">
          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <span key={`${crumb.label}-${idx}`} className="inline-flex items-center gap-1.5">
                {idx > 0 && <span>/</span>}
                {isLast || !crumb.to ? (
                  <span className={isLast ? 'font-semibold text-[#1A2421]' : ''}>{crumb.label}</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => navigate(crumb.to!)}
                    className="hover:text-[#0F4C3A] transition"
                  >
                    {crumb.label}
                  </button>
                )}
              </span>
            );
          })}
        </div>
        <span className="hidden sm:inline text-[11px] text-[#5F6C68]">
          Idioma: <strong className="text-[#0F4C3A]">{lang === 'KO' ? '한국어' : lang}</strong>
        </span>
      </div>

      {/* ================================================================= */}
      {/* CONTENIDO PRINCIPAL                                               */}
      {/* ================================================================= */}
      <main className="flex-1 w-full px-4 sm:px-6 py-5 max-w-[1680px] mx-auto">
        <Outlet />
      </main>

      {/* ================================================================= */}
      {/* MODAL: PALETA DE COMANDOS / BUSCADOR GLOBAL (Ctrl+K)              */}
      {/* ================================================================= */}
      {cmdOpen && (
        <div
          className="fixed inset-0 bg-black/45 backdrop-blur-[1px] z-50 flex items-start justify-center pt-20 sm:pt-28 px-4"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="bg-white rounded-2xl border border-[#E2E6E4] shadow-2xl w-full max-w-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-[#EEF1EF] flex items-center gap-3">
              <Search className="w-4 h-4 text-[#0F4C3A] shrink-0" />
              <input
                type="text"
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && commandItems.length > 0) {
                    setCmdOpen(false);
                    navigate(commandItems[0].to);
                  }
                }}
                placeholder="Buscar áreas, vistas o acciones..."
                className="flex-1 text-sm text-[#1A2421] placeholder-[#5F6C68] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setCmdOpen(false)}
                className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#F7F8F7] border border-[#E2E6E4] text-[#5F6C68] hover:text-[#1A2421]"
              >
                ESC
              </button>
            </div>
            <div className="p-2 max-h-72 overflow-y-auto text-xs space-y-1">
              {commandItems.length === 0 ? (
                <div className="py-6 text-center text-[#5F6C68]">Sin resultados para "{cmdQuery}"</div>
              ) : (
                commandItems.map((item) => (
                  <button
                    key={`${item.category}-${item.to}`}
                    type="button"
                    onClick={() => {
                      setCmdOpen(false);
                      navigate(item.to);
                    }}
                    className="w-full px-3 py-2 rounded-lg hover:bg-[#EAF3F0]/70 flex items-center justify-between text-left transition"
                  >
                    <span className="font-medium text-[#1A2421]">{item.label}</span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#F7F8F7] border border-[#E2E6E4] text-[#5F6C68]">
                      {item.category}
                    </span>
                  </button>
                ))
              )}
            </div>
            <div className="px-4 py-2 bg-[#F7F8F7] border-t border-[#EEF1EF] flex items-center justify-between text-[11px] text-[#5F6C68]">
              <span>Navegación rápida de LG CNS FMS</span>
              <span>
                Presiona <strong>Enter</strong> para ir o <strong>ESC</strong> para cerrar
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
