import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { apiClient, extractErrorMessage } from '../shared/api/client';
import { useAuthStore } from '../app/store/authStore';
import type { AppLang } from '../shared/i18n/config';
import type { Member } from '../entities/member/model/types';

export function LoginPage() {
  const { lang, setLang, setMember } = useAuthStore();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiClient.post<{ member: Member }>('/auth/login', { username, password });
      setMember(res.data.member);
      if (res.data.member.mustChangePassword) {
        navigate('/change-password');
      } else {
        navigate('/');
      }
    } catch (err) {
      setError(extractErrorMessage(err, t('auth.loginError')));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F7F8F7] p-4">
      <div className="w-full max-w-md bg-white border border-[#E2E6E3] rounded-xl shadow-xs p-6 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="bg-[#C8102E] text-white px-3 py-1.5 rounded-[4px] leading-tight shrink-0">
              <div className="font-bold text-sm">LG CNS FMS</div>
              <div className="text-[10px] opacity-90">Fleet Management System</div>
            </div>
            <h1 className="text-base font-bold text-[#1A2421] leading-tight">{t('auth.portalTitle')}</h1>
          </div>
          <div className="flex items-center gap-1 shrink-0 text-[11px]">
            {(['ES', 'KO', 'EN'] as AppLang[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`px-1.5 py-0.5 rounded border transition ${
                  lang === code
                    ? 'border-[#0F4C3A] text-[#0F4C3A] font-semibold bg-[#EAF3F0]'
                    : 'border-[#E2E6E3] text-[#5F6C68] hover:bg-gray-50'
                }`}
              >
                {code === 'KO' ? '한국어' : code}
              </button>
            ))}
          </div>
        </div>

        <p className="text-xs text-[#5F6C68]">{t('auth.portalSubtitle')}</p>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-[#1A2421] mb-1">{t('auth.username')}</label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#E2E6E3] focus:outline-none focus:border-[#0F4C3A]"
              placeholder="admin"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#1A2421] mb-1">{t('auth.password')}</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#E2E6E3] focus:outline-none focus:border-[#0F4C3A]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-[#0F4C3A] hover:bg-[#0A382B] disabled:opacity-50 text-white font-semibold transition"
          >
            {loading ? t('auth.signingIn') : t('auth.signIn')}
          </button>
        </form>
      </div>
    </div>
  );
}
