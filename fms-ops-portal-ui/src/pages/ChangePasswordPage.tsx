import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient, extractErrorMessage } from '../shared/api/client';
import { useAuthStore } from '../app/store/authStore';
import { translations } from '../shared/i18n/translations';
import type { Member } from '../entities/member/model/types';

export function ChangePasswordPage() {
  const { lang, setMember } = useAuthStore();
  const navigate = useNavigate();
  const t = translations[lang];

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiClient.post<{ member: Member }>('/auth/password', {
        currentPassword,
        newPassword,
      });
      setMember(res.data.member);
      navigate('/');
    } catch (err) {
      setError(extractErrorMessage(err, 'No se pudo actualizar la contrasena'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F7F8F7] p-4">
      <div className="w-full max-w-md bg-white border border-[#E2E6E3] rounded-xl shadow-xs p-6 space-y-5">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#0F4C3A]">
            Seguridad FMS
          </span>
          <h1 className="text-lg font-bold text-[#1A2421] mt-0.5">{t.changePasswordTitle}</h1>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-[#1A2421] mb-1">{t.currentPassword}</label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#E2E6E3] focus:outline-none focus:border-[#0F4C3A]"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#1A2421] mb-1">{t.newPassword}</label>
            <input
              type="password"
              required
              minLength={10}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#E2E6E3] focus:outline-none focus:border-[#0F4C3A]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-[#0F4C3A] hover:bg-[#0A382B] disabled:opacity-50 text-white font-semibold transition"
          >
            {loading ? '...' : t.savePassword}
          </button>
        </form>
      </div>
    </div>
  );
}
