import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ChevronDown, Search, Users, LogOut } from 'lucide-react';
import { apiClient } from '../../shared/api/client';
import { useAuthStore } from '../store/authStore';
import type { AppLang } from '../../shared/i18n/config';
import { getInitials } from '../../shared/lib/formatters';
import { CommandPaletteModal } from '../../features/command-palette/ui/CommandPaletteModal';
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

export function AppLayout() {
  const { member, lang, setLang, setMember } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();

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
    if (path === '/') return [{ label: t('common.home'), to: '/' }, { label: t('nav.overview') }];
    if (path === '/my-workspace') return [{ label: t('common.home'), to: '/' }, { label: t('nav.mySpace') }];
    if (path === '/inbox') return [{ label: t('common.home'), to: '/' }, { label: t('nav.ticketsInbox') }];
    if (path.startsWith('/areas/')) {
      return [
        { label: t('common.home'), to: '/' },
        { label: t('nav.areas'), to: '/' },
        { label: currentAreaCode ?? '' },
      ];
    }
    if (path === '/documents') return [{ label: t('common.home'), to: '/' }, { label: t('nav.documents') }];
    if (path === '/announcements') return [{ label: t('common.home'), to: '/' }, { label: t('nav.announcements') }];
    if (path === '/admin/users') {
      return [{ label: t('common.home'), to: '/' }, { label: t('nav.admin') }, { label: t('nav.userAdmin') }];
    }
    return [{ label: t('common.home'), to: '/' }];
  }, [location.pathname, currentAreaCode, t]);

  // Command palette items
  const commandItems = useMemo(() => {
    const base = [
      { label: t('commandPalette.goTo', { target: t('nav.overview') }), category: t('commandPalette.catView'), to: '/' },
      { label: t('commandPalette.open', { target: t('nav.mySpace') }), category: t('commandPalette.catView'), to: '/my-workspace' },
      { label: t('commandPalette.open', { target: t('nav.ticketsInbox') }), category: t('commandPalette.catView'), to: '/inbox' },
      { label: t('commandPalette.open', { target: t('nav.documents') }), category: t('commandPalette.catView'), to: '/documents' },
      { label: t('commandPalette.open', { target: t('nav.announcements') }), category: t('commandPalette.catView'), to: '/announcements' },
    ];
    const areaCmds = areasData.map((a) => {
      const st = areaStatsMap.get(a.code);
      const hint = st?.blockedCount
        ? ` (${t('nav.areaBlocked', { count: st.blockedCount })})`
        : st?.ticketsTotal
          ? ` (${t('nav.areaTickets', { count: st.ticketsTotal })})`
          : '';
      return {
        label: `${t('commandPalette.goToArea', { area: a.code })}${hint}`,
        category: t('commandPalette.catArea'),
        to: `/areas/${a.code}`,
      };
    });
    const adminCmds = canManageUsers
      ? [{ label: t('commandPalette.open', { target: t('nav.userAdmin') }), category: t('commandPalette.catAdmin'), to: '/admin/users' }]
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
                {t('nav.overview')}
              </NavLink>

              <NavLink to="/my-workspace" className={navLinkClass}>
                <span>{t('nav.mySpace')}</span>
                {myItems.length > 0 && (
                  <span
                    className="w-2 h-2 rounded-full bg-amber-500"
                    title={t('nav.pendingTooltip', { count: myItems.length })}
                  />
                )}
              </NavLink>

              <NavLink to="/inbox" className={navLinkClass}>
                {t('nav.tickets')}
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
                  <span>{currentAreaCode ? `${t('nav.areas')} · ${currentAreaCode}` : t('nav.areas')}</span>
                  <ChevronDown className="w-3.5 h-3.5 opacity-75" />
                </button>

                {areasOpen && (
                  <div className="absolute left-0 top-full mt-2 w-72 bg-white border border-[#E2E6E4] rounded-xl shadow-xl p-2 z-40">
                    <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#5F6C68]">
                      {t('nav.areasMenuTitle')}
                    </div>
                    <div className="space-y-0.5 mt-0.5">
                      {areasData.map((area) => {
                        const st = areaStatsMap.get(area.code);
                        const ticketsCount = st?.ticketsTotal ?? 0;
                        const blocked = st?.blockedCount ?? 0;
                        const active = currentAreaCode === area.code;

                        let badgeText = t('nav.areaStable');
                        let badgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
                        if (blocked > 0) {
                          badgeText = t('nav.areaBlocked', { count: blocked });
                          badgeClass = 'bg-red-50 text-red-700 border-red-200';
                        } else if ((st?.inProgressCount ?? 0) > 0) {
                          badgeText = t('nav.areaInProgress', { count: st?.inProgressCount ?? 0 });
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
                                {t('nav.areaTickets', { count: ticketsCount })}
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
                {t('nav.documents')}
              </NavLink>

              <NavLink to="/announcements" className={navLinkClass}>
                <span>{t('nav.announcements')}</span>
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
              <span className="hidden sm:inline">{t('common.search')}</span>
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
                        {t('common.language')}
                      </span>
                      <div className="grid grid-cols-3 gap-1">
                        {(['ES', 'KO', 'EN'] as AppLang[]).map((code) => (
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
                        <span>{t('nav.userAdmin')}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full px-3 py-2 rounded-lg hover:bg-red-50 text-red-700 font-medium flex items-center gap-2 text-left transition mt-0.5"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>{t('common.logout')}</span>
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
          {t('common.language')}: <strong className="text-[#0F4C3A]">{lang === 'KO' ? '한국어' : lang}</strong>
        </span>
      </div>

      {/* ================================================================= */}
      {/* CONTENIDO PRINCIPAL                                               */}
      {/* ================================================================= */}
      <main className="flex-1 w-full px-4 sm:px-6 py-5 max-w-[1680px] mx-auto">
        <Outlet />
      </main>

      <CommandPaletteModal
        open={cmdOpen}
        query={cmdQuery}
        items={commandItems}
        onQueryChange={setCmdQuery}
        onSelect={(to) => {
          setCmdOpen(false);
          navigate(to);
        }}
        onClose={() => setCmdOpen(false)}
      />
    </div>
  );
}
