import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../shared/api/client';
import { useAuthStore } from '../store/authStore';
import { translations, type Lang } from '../../shared/i18n/translations';
import type { Area } from '../../entities/member/model/types';

export function AppLayout() {
  const { member, lang, setLang, setMember } = useAuthStore();
  const navigate = useNavigate();
  const t = translations[lang];

  const { data: areasData } = useQuery({
    queryKey: ['areas'],
    queryFn: async () => {
      const res = await apiClient.get<{ areas: Area[] }>('/areas');
      return res.data.areas;
    },
    enabled: Boolean(member && !member.mustChangePassword),
  });

  const handleLogout = async () => {
    await apiClient.post('/auth/logout');
    setMember(null);
    navigate('/login');
  };

  const navClass = ({ isActive }: { isActive: boolean }) =>
    isActive
      ? 'py-2.5 font-semibold text-[#1A2421] border-b-2 border-[#0F4C3A] whitespace-nowrap'
      : 'py-2.5 text-[#5F6C68] hover:text-[#1A2421] border-b-2 border-transparent whitespace-nowrap transition';

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8F7]">
      <header className="bg-white border-b border-[#E2E6E3] sticky top-0 z-30">
        <div className="w-full px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-[#C8102E] text-white px-3 py-1.5 rounded-[4px] flex flex-col justify-center leading-tight select-none">
              <span className="font-bold text-sm tracking-tight">LG CNS FMS</span>
              <span className="text-[10px] opacity-90 font-normal">Fleet Management System</span>
            </div>
            {member && (
              <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-medium bg-[#EAF3F0] text-[#0F4C3A] px-2.5 py-1 rounded-full border border-[#0F4C3A]/20">
                <span className="w-1.5 h-1.5 rounded-full bg-[#0F4C3A]" />
                {member.displayName} · {member.role} ({member.areaCode})
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-3 text-xs">
            <div className="flex items-center gap-1">
              {(['ES', 'KO', 'EN'] as Lang[]).map((code) => (
                <button
                  key={code}
                  onClick={() => setLang(code)}
                  className={
                    lang === code
                      ? 'px-2 py-1 rounded border border-[#0F4C3A] text-[#0F4C3A] font-semibold bg-[#EAF3F0]/60'
                      : 'px-2 py-1 rounded border border-[#E2E6E3] text-[#5F6C68] hover:bg-gray-50'
                  }
                >
                  {code === 'KO' ? '한국어' : code}
                </button>
              ))}
            </div>

            <button
              onClick={handleLogout}
              className="px-3 py-1.5 rounded border border-[#E2E6E3] text-[#1A2421] font-medium hover:bg-gray-50 transition"
            >
              {t.logout}
            </button>
          </div>
        </div>

        <nav className="w-full px-4 sm:px-6 border-t border-[#EEF1EF] flex items-center justify-between gap-4 overflow-x-auto text-xs sm:text-[13px]">
          <div className="flex items-center gap-5 sm:gap-6">
            <NavLink to="/" end className={navClass}>
              {t.overview}
            </NavLink>
            <NavLink to="/my-workspace" className={navClass}>
              {t.mySpace}
            </NavLink>
            <NavLink to="/inbox" className={navClass}>
              {t.tickets}
            </NavLink>
            {(areasData ?? []).map((area) => (
              <NavLink key={area.code} to={`/areas/${area.code}`} className={navClass}>
                {area.code}
              </NavLink>
            ))}
            <NavLink to="/documents" className={navClass}>
              {t.documents}
            </NavLink>
            <NavLink to="/announcements" className={navClass}>
              {t.announcements}
            </NavLink>
          </div>

          {(member?.role === 'ADMIN' || member?.role === 'LEADER') && (
            <div className="flex items-center gap-5">
              <NavLink to="/admin/users" className={navClass}>
                {t.userAdmin}
              </NavLink>
            </div>
          )}
        </nav>
      </header>

      <main className="flex-1 w-full px-4 sm:px-6 py-5 max-w-[1680px] mx-auto">
        <Outlet />
      </main>
    </div>
  );
}
