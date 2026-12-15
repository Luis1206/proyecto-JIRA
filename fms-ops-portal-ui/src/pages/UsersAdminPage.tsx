import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, extractErrorMessage } from '../shared/api/client';
import { useAuthStore } from '../app/store/authStore';
import type { Area, Member, Role } from '../entities/member/model/types';

export function UsersAdminPage() {
  const { member: current } = useAuthStore();
  const queryClient = useQueryClient();

  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('MEMBER');
  const [areaCode, setAreaCode] = useState(current?.areaCode ?? 'FTS');
  const [error, setError] = useState<string | null>(null);

  const { data: members = [] } = useQuery({
    queryKey: ['members'],
    queryFn: async () => (await apiClient.get<{ members: Member[] }>('/members')).data.members,
  });

  const { data: areas = [] } = useQuery({
    queryKey: ['areas'],
    queryFn: async () => (await apiClient.get<{ areas: Area[] }>('/areas')).data.areas,
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      await apiClient.post('/members', { username, displayName, password, role, areaCode });
    },
    onSuccess: () => {
      setUsername('');
      setDisplayName('');
      setPassword('');
      setError(null);
      queryClient.invalidateQueries({ queryKey: ['members'] });
    },
    onError: (err) => setError(extractErrorMessage(err, 'No se pudo crear el miembro')),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    createMutation.mutate();
  };

  const isLeader = current?.role === 'LEADER';

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E2E6E3] rounded-xl p-5 space-y-4">
        <div>
          <h1 className="text-lg font-bold text-[#1A2421]">Administración de usuarios</h1>
          <p className="text-xs text-[#5F6C68]">
            {isLeader
              ? `Como LEADER gestionas únicamente los miembros de tu área (${current?.areaCode}).`
              : 'Como ADMIN gestionas miembros de todas las áreas.'}
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-6 gap-3 text-xs">
          <input
            required
            placeholder="Usuario"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E2E6E3]"
          />
          <input
            required
            placeholder="Nombre visible"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E2E6E3]"
          />
          <input
            required
            type="password"
            minLength={10}
            placeholder="Clave inicial (≥10)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E2E6E3]"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as Role)}
            className="px-3 py-2 rounded-lg border border-[#E2E6E3] bg-white"
          >
            <option value="MEMBER">MEMBER</option>
            <option value="LEADER">LEADER</option>
            {!isLeader && <option value="ADMIN">ADMIN</option>}
          </select>
          <select
            value={isLeader ? current?.areaCode : areaCode}
            disabled={isLeader}
            onChange={(e) => setAreaCode(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E2E6E3] bg-white disabled:bg-gray-100"
          >
            {areas.map((a) => (
              <option key={a.code} value={a.code}>
                {a.code}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="px-4 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0A382B] text-white font-semibold"
          >
            + Crear
          </button>
        </form>

        <div className="overflow-x-auto border-t border-[#E2E6E3] pt-3">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-[#5F6C68] border-b border-[#E2E6E3]">
                <th className="py-2 px-3">Usuario</th>
                <th className="py-2 px-3">Nombre</th>
                <th className="py-2 px-3">Rol</th>
                <th className="py-2 px-3">Área</th>
                <th className="py-2 px-3">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1EF]">
              {members.map((m) => (
                <tr key={m.id}>
                  <td className="py-2.5 px-3 font-mono font-semibold text-[#0F4C3A]">{m.username}</td>
                  <td className="py-2.5 px-3 font-medium">{m.displayName}</td>
                  <td className="py-2.5 px-3">{m.role}</td>
                  <td className="py-2.5 px-3">{m.areaCode}</td>
                  <td className="py-2.5 px-3">{m.active ? 'Activo' : 'Inactivo'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
