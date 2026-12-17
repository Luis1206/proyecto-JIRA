import { useState, useMemo, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search, Plus, Copy, RefreshCw, KeyRound, ShieldCheck, X } from 'lucide-react';
import { apiClient, extractErrorMessage } from '../shared/api/client';
import { useAuthStore } from '../app/store/authStore';
import type { Area, Member, Role } from '../entities/member/model/types';

type DerivedStatus = 'Activo' | 'Pendiente clave' | 'Inactivo';

function getMemberAreas(m: Member): string[] {
  return m.areaCodes && m.areaCodes.length > 0 ? m.areaCodes : [m.areaCode];
}

function getMemberStatus(m: Member): DerivedStatus {
  if (!m.active) return 'Inactivo';
  if (m.mustChangePassword) return 'Pendiente clave';
  return 'Activo';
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

function getRoleBadgeClass(role: Role): string {
  if (role === 'ADMIN') return 'bg-purple-50 text-purple-800 border-purple-200';
  if (role === 'LEADER') return 'bg-[#EAF3F0] text-[#0F4C3A] border-[#0F4C3A]/25';
  return 'bg-slate-100 text-slate-700 border-slate-200';
}

function createRandomPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  let p1 = '';
  let p2 = '';
  for (let i = 0; i < 4; i++) p1 += chars[Math.floor(Math.random() * chars.length)];
  for (let i = 0; i < 4; i++) p2 += chars[Math.floor(Math.random() * chars.length)];
  return `Fms-${p1}-${p2}`;
}

export function UsersAdminPage() {
  const { member: current } = useAuthStore();
  const queryClient = useQueryClient();
  const isLeader = current?.role === 'LEADER';

  // Filters
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | Role>('all');
  const [areaFilter, setAreaFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | DerivedStatus>('all');

  // New user modal state
  const [showNewModal, setShowNewModal] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newRole, setNewRole] = useState<Role>('MEMBER');
  const [newAreaCodes, setNewAreaCodes] = useState<string[]>([current?.areaCode ?? 'FTS']);
  const [newPassword, setNewPassword] = useState(createRandomPassword());
  const [modalError, setModalError] = useState<string | null>(null);

  // Side drawer state
  const [drawerMemberId, setDrawerMemberId] = useState<string | null>(null);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editRole, setEditRole] = useState<Role>('MEMBER');
  const [editAreaCodes, setEditAreaCodes] = useState<string[]>(['FTS']);
  const [drawerError, setDrawerError] = useState<string | null>(null);
  const [generatedTempPwd, setGeneratedTempPwd] = useState<string | null>(null);

  // Toast
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2800);
  };

  const copyToClipboard = (text: string, msg: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    showToast(msg);
  };

  // Queries
  const { data: members = [], isLoading } = useQuery({
    queryKey: ['members'],
    queryFn: async () => (await apiClient.get<{ members: Member[] }>('/members')).data.members,
  });

  const { data: areas = [] } = useQuery({
    queryKey: ['areas'],
    queryFn: async () => (await apiClient.get<{ areas: Area[] }>('/areas')).data.areas,
  });

  const drawerMember = useMemo(
    () => members.find((m) => m.id === drawerMemberId) ?? null,
    [members, drawerMemberId]
  );

  // Filtered members
  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      const st = getMemberStatus(m);
      const memberAreas = getMemberAreas(m);
      if (roleFilter !== 'all' && m.role !== roleFilter) return false;
      if (areaFilter !== 'all' && !memberAreas.includes(areaFilter)) return false;
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (q) {
        const hay = `${m.username} ${m.displayName} ${m.role} ${memberAreas.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [members, search, roleFilter, areaFilter, statusFilter]);

  const activeCount = useMemo(() => members.filter((m) => m.active).length, [members]);

  // Mutations
  const createMutation = useMutation({
    mutationFn: async () => {
      const effectiveAreas = isLeader ? [current?.areaCode ?? 'FTS'] : newAreaCodes;
      await apiClient.post('/members', {
        username: newUsername.trim().toLowerCase(),
        displayName: newDisplayName.trim(),
        password: newPassword,
        role: newRole,
        areaCode: effectiveAreas[0],
        areaCodes: effectiveAreas,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['members'] });
      setShowNewModal(false);
      setModalError(null);
      showToast(`Usuario "${newUsername.trim().toLowerCase()}" creado correctamente`);
    },
    onError: (err) => setModalError(extractErrorMessage(err, 'No se pudo crear el usuario')),
  });

  const updateMutation = useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload: { displayName?: string; role?: Role; areaCode?: string; areaCodes?: string[]; active?: boolean };
    }) => {
      await apiClient.patch(`/members/${id}`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['members'] });
      setDrawerError(null);
      showToast('Cambios guardados correctamente');
    },
    onError: (err) => {
      const msg = extractErrorMessage(err, 'No se pudo actualizar el usuario');
      setDrawerError(msg);
      showToast(msg);
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: async ({ id, tempPassword }: { id: string; tempPassword: string }) => {
      await apiClient.post(`/members/${id}/password`, { newPassword: tempPassword });
      return tempPassword;
    },
    onSuccess: (tempPassword) => {
      setGeneratedTempPwd(tempPassword);
      setDrawerError(null);
      queryClient.invalidateQueries({ queryKey: ['members'] });
      showToast('Contraseña temporal generada y sesiones revocadas');
    },
    onError: (err) => {
      const msg = extractErrorMessage(err, 'No se pudo restablecer la contraseña');
      setDrawerError(msg);
      showToast(msg);
    },
  });

  // Handlers
  const toggleAreaSelection = (list: string[], code: string): string[] => {
    return list.includes(code) ? list.filter((c) => c !== code) : [...list, code];
  };

  const toggleAllAreas = (list: string[]): string[] => {
    const allCodes = areas.map((a) => a.code);
    return list.length === allCodes.length ? [allCodes[0] ?? 'FTS'] : allCodes;
  };

  const openNewModal = () => {
    setNewUsername('');
    setNewDisplayName('');
    setNewRole('MEMBER');
    setNewAreaCodes([current?.areaCode ?? areas[0]?.code ?? 'FTS']);
    setNewPassword(createRandomPassword());
    setModalError(null);
    setShowNewModal(true);
  };

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newUsername.trim() || !newDisplayName.trim()) {
      setModalError('Completa usuario y nombre completo.');
      return;
    }
    if (!isLeader && newAreaCodes.length === 0) {
      setModalError('Selecciona al menos un área asignada.');
      return;
    }
    createMutation.mutate();
  };

  const openDrawer = (m: Member, triggerPasswordReset = false) => {
    setDrawerMemberId(m.id);
    setEditDisplayName(m.displayName);
    setEditRole(m.role);
    setEditAreaCodes(getMemberAreas(m));
    setDrawerError(null);
    setGeneratedTempPwd(null);

    if (triggerPasswordReset) {
      const pwd = createRandomPassword();
      resetPasswordMutation.mutate({ id: m.id, tempPassword: pwd });
    }
  };

  const closeDrawer = () => {
    setDrawerMemberId(null);
    setGeneratedTempPwd(null);
    setDrawerError(null);
  };

  const handleSaveDrawer = () => {
    if (!drawerMember) return;
    if (!editDisplayName.trim()) {
      setDrawerError('El nombre completo no puede estar vacío.');
      return;
    }
    if (!isLeader && editAreaCodes.length === 0) {
      setDrawerError('Asigna al menos un área al usuario.');
      return;
    }
    const effectiveAreas = isLeader ? getMemberAreas(drawerMember) : editAreaCodes;
    updateMutation.mutate({
      id: drawerMember.id,
      payload: {
        displayName: editDisplayName.trim(),
        role: editRole,
        areaCode: effectiveAreas[0],
        areaCodes: effectiveAreas,
      },
    });
  };

  const handleToggleActive = (m: Member) => {
    if (m.id === current?.id) {
      showToast('No puedes desactivar tu propia cuenta activa.');
      return;
    }
    updateMutation.mutate({
      id: m.id,
      payload: { active: !m.active },
    });
  };

  return (
    <div className="w-full max-w-6xl mx-auto py-2">
      {/* Tarjeta blanca centrada */}
      <section className="bg-white border border-[#E2E6E4] rounded-xl shadow-2xs p-5 sm:p-6 space-y-5">
        {/* Cabecera interna */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#EEF1EF]">
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-[#1A2421] tracking-tight">
              Administración de usuarios
            </h1>
            <p className="text-xs sm:text-[13px] text-[#5F6C68] mt-0.5">
              {isLeader
                ? `Como LEADER gestionas los miembros y accesos de tu área (${current?.areaCode}).`
                : 'Como ADMIN gestionas miembros, roles y acceso a todas las áreas.'}
            </p>
          </div>

          <button
            type="button"
            onClick={openNewModal}
            className="self-start sm:self-auto px-4 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0A3629] text-white text-xs font-semibold transition shadow-2xs inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Nuevo usuario</span>
          </button>
        </div>

        {/* Barra compacta de filtros */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
          <div className="relative w-full lg:w-72">
            <Search className="w-3.5 h-3.5 text-[#5F6C68] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por usuario o nombre..."
              className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-[#E2E6E4] bg-[#F7F8F7] focus:bg-white focus:outline-none focus:border-[#0F4C3A] transition"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'all' | Role)}
              className="px-3 py-1.5 rounded-lg border border-[#E2E6E4] bg-white text-[#1A2421] focus:outline-none focus:border-[#0F4C3A]"
            >
              <option value="all">Rol: Todos</option>
              <option value="ADMIN">ADMIN</option>
              <option value="LEADER">LEADER</option>
              <option value="MEMBER">MEMBER</option>
            </select>

            <select
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-[#E2E6E4] bg-white text-[#1A2421] focus:outline-none focus:border-[#0F4C3A]"
            >
              <option value="all">Área: Todas</option>
              {areas.map((a) => (
                <option key={a.code} value={a.code}>
                  {a.code}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | DerivedStatus)}
              className="px-3 py-1.5 rounded-lg border border-[#E2E6E4] bg-white text-[#1A2421] focus:outline-none focus:border-[#0F4C3A]"
            >
              <option value="all">Estado: Todos</option>
              <option value="Activo">Activo</option>
              <option value="Pendiente clave">Pendiente clave</option>
              <option value="Inactivo">Inactivo</option>
            </select>
          </div>
        </div>

        {/* Tabla limpia de usuarios */}
        <div className="overflow-x-auto border-t border-[#E2E6E4]">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E2E6E4] text-[#5F6C68] font-semibold bg-[#F7F8F7]/70">
                <th className="py-3 px-3 whitespace-nowrap">Usuario</th>
                <th className="py-3 px-3 whitespace-nowrap">Nombre</th>
                <th className="py-3 px-3 whitespace-nowrap">Rol</th>
                <th className="py-3 px-3 whitespace-nowrap">Área</th>
                <th className="py-3 px-3 whitespace-nowrap">Estado</th>
                <th className="py-3 px-3 whitespace-nowrap">Alta</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1EF]">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#5F6C68]">
                    Cargando miembros...
                  </td>
                </tr>
              ) : filteredMembers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#5F6C68]">
                    No hay usuarios que coincidan con los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                filteredMembers.map((m) => {
                  const status = getMemberStatus(m);
                  const isSelf = m.id === current?.id;
                  return (
                    <tr
                      key={m.id}
                      onClick={() => openDrawer(m, false)}
                      className="hover:bg-[#F7F8F7] cursor-pointer transition"
                    >
                      <td className="py-3 px-3 font-mono font-semibold text-[#1A2421] whitespace-nowrap">
                        {m.username}
                        {isSelf && (
                          <span className="ml-1.5 font-sans text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#EAF3F0] text-[#0F4C3A]">
                            Tú
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-medium text-[#1A2421] whitespace-nowrap">
                        {m.displayName}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${getRoleBadgeClass(m.role)}`}
                        >
                          {m.role}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex flex-wrap gap-1">
                          {getMemberAreas(m).map((code) => (
                            <span
                              key={code}
                              className="text-[11px] font-medium px-2 py-0.5 rounded bg-[#F7F8F7] border border-[#E2E6E4] text-[#1A2421]"
                            >
                              {code}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {status === 'Activo' ? (
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                            Activo
                          </span>
                        ) : status === 'Pendiente clave' ? (
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                            Pendiente clave
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-600 border border-gray-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-gray-400" />
                            Inactivo
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-[#5F6C68]">
                        {m.createdAt ? new Date(m.createdAt).toLocaleDateString() : '—'}
                      </td>
                      <td
                        className="py-3 px-3 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openDrawer(m, false)}
                            className="px-2.5 py-1 rounded-md border border-[#E2E6E4] bg-white hover:border-[#0F4C3A] hover:text-[#0F4C3A] font-medium transition"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => openDrawer(m, true)}
                            className="px-2.5 py-1 rounded-md border border-[#E2E6E4] bg-white hover:border-amber-400 hover:text-amber-800 font-medium transition"
                          >
                            Clave
                          </button>
                          <button
                            type="button"
                            disabled={isSelf || updateMutation.isPending}
                            onClick={() => handleToggleActive(m)}
                            className={`px-2.5 py-1 rounded-md border font-medium transition disabled:opacity-40 ${
                              !m.active
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                : 'border-red-200 bg-white text-red-700 hover:bg-red-50'
                            }`}
                          >
                            {!m.active ? 'Activar' : 'Desactivar'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pie de tabla */}
        <div className="pt-3 border-t border-[#EEF1EF] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5F6C68]">
          <span>
            Mostrando {filteredMembers.length} de {members.length} usuarios · {activeCount} activos
          </span>
          <span>Tip: Haz clic en cualquier fila para abrir el panel de gestión y seguridad.</span>
        </div>
      </section>

      {/* ================================================================= */}
      {/* MODAL: + NUEVO USUARIO (con protección contra autocompletado)      */}
      {/* ================================================================= */}
      {showNewModal && (
        <div
          className="fixed inset-0 bg-black/45 backdrop-blur-[1px] z-50 flex items-center justify-center p-4"
          onClick={() => setShowNewModal(false)}
        >
          <div
            className="bg-white rounded-2xl border border-[#E2E6E4] shadow-2xl w-full max-w-md overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#EEF1EF] bg-[#F7F8F7] flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[#1A2421]">Nuevo usuario</h2>
                <p className="text-[11px] text-[#5F6C68]">
                  Crea un miembro con contraseña temporal inicial.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="p-1.5 rounded-lg text-[#5F6C68] hover:text-[#1A2421] hover:bg-gray-200/70 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} autoComplete="off" className="p-6 space-y-4 text-xs">
              {modalError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700">
                  {modalError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#1A2421] mb-1">Usuario *</label>
                  <input
                    required
                    type="text"
                    name="fms-new-user"
                    autoComplete="off"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="ej. luis.munoz"
                    className="w-full px-3 py-2 rounded-lg border border-[#E2E6E4] font-mono focus:outline-none focus:border-[#0F4C3A]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#1A2421] mb-1">Rol</label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as Role)}
                    className="w-full px-2.5 py-2 rounded-lg border border-[#E2E6E4] bg-white font-semibold focus:outline-none focus:border-[#0F4C3A]"
                  >
                    <option value="MEMBER">MEMBER</option>
                    <option value="LEADER">LEADER</option>
                    {!isLeader && <option value="ADMIN">ADMIN</option>}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#1A2421] mb-1">Nombre completo *</label>
                <input
                  required
                  type="text"
                  name="fms-new-fullname"
                  autoComplete="off"
                  value={newDisplayName}
                  onChange={(e) => setNewDisplayName(e.target.value)}
                  placeholder="Ej. Luis Muñoz"
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E6E4] focus:outline-none focus:border-[#0F4C3A]"
                />
              </div>

              {/* Selector multi-área mediante chips */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block font-semibold text-[#1A2421]">Áreas asignadas *</label>
                  {!isLeader && areas.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setNewAreaCodes((prev) => toggleAllAreas(prev))}
                      className="text-[11px] font-semibold text-[#0F4C3A] hover:underline"
                    >
                      {newAreaCodes.length === areas.length ? 'Dejar solo una' : 'Seleccionar todas'}
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {areas.map((a) => {
                    const effectiveAreas = isLeader ? [current?.areaCode ?? 'FTS'] : newAreaCodes;
                    const selected = effectiveAreas.includes(a.code);
                    return (
                      <button
                        key={a.code}
                        type="button"
                        disabled={isLeader}
                        onClick={() => setNewAreaCodes((prev) => toggleAreaSelection(prev, a.code))}
                        className={`px-3 py-1 rounded-full border text-xs font-semibold transition disabled:opacity-60 ${
                          selected
                            ? 'bg-[#0F4C3A] text-white border-[#0F4C3A]'
                            : 'bg-[#F7F8F7] text-[#5F6C68] border-[#E2E6E4] hover:border-[#0F4C3A]/40'
                        }`}
                      >
                        {selected ? '✓ ' : ''}
                        {a.code}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Contraseña temporal segura */}
              <div className="p-3.5 rounded-xl bg-[#F7F8F7] border border-[#E2E6E4] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="font-semibold text-[#1A2421]">Contraseña temporal inicial</label>
                  <button
                    type="button"
                    onClick={() => setNewPassword(createRandomPassword())}
                    className="text-[11px] font-semibold text-[#0F4C3A] hover:underline inline-flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" /> Generar otra
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    name="fms-temp-pwd"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    minLength={10}
                    required
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#E2E6E4] bg-white font-mono font-bold text-[#1A2421] text-xs select-all focus:outline-none focus:border-[#0F4C3A]"
                  />
                  <button
                    type="button"
                    onClick={() => copyToClipboard(newPassword, 'Contraseña temporal copiada')}
                    className="px-3 py-1.5 rounded-lg bg-white border border-[#E2E6E4] hover:bg-gray-50 font-semibold text-[#1A2421] transition inline-flex items-center gap-1"
                  >
                    <Copy className="w-3 h-3" /> Copiar
                  </button>
                </div>
                <p className="text-[11px] text-[#5F6C68]">
                  El sistema exigirá cambiar esta clave en el primer inicio de sesión.
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#EEF1EF]">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-4 py-2 rounded-lg border border-[#E2E6E4] bg-white hover:bg-gray-50 font-medium text-[#1A2421]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="px-4 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0A3629] disabled:opacity-50 text-white font-semibold shadow-2xs"
                >
                  {createMutation.isPending ? 'Creando...' : 'Crear usuario'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* DRAWER LATERAL: PERFIL, ROLES Y SEGURIDAD                         */}
      {/* ================================================================= */}
      {drawerMember && (
        <>
          <div
            onClick={closeDrawer}
            className="fixed inset-0 bg-black/35 backdrop-blur-[1px] z-40 transition-opacity"
          />
          <aside className="fixed top-0 right-0 h-full w-full max-w-md bg-white border-l border-[#E2E6E4] shadow-2xl z-50 flex flex-col">
            {/* Header Drawer */}
            <div className="px-5 py-4 border-b border-[#E2E6E4] bg-[#F7F8F7] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-[#0F4C3A] text-white font-bold text-xs flex items-center justify-center shrink-0">
                  {getInitials(drawerMember.displayName)}
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-bold text-[#1A2421] truncate">
                    {drawerMember.displayName}
                  </h2>
                  <p className="text-xs font-mono text-[#5F6C68]">{drawerMember.username}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                className="p-1.5 rounded-lg text-[#5F6C68] hover:text-[#1A2421] hover:bg-gray-200/70 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Cuerpo Drawer */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
              {drawerError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700">
                  {drawerError}
                </div>
              )}

              {/* Perfil y permisos */}
              <div className="space-y-3">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#5F6C68]">
                  Perfil y permisos
                </h3>

                <div>
                  <label className="block font-semibold text-[#1A2421] mb-1">Nombre completo</label>
                  <input
                    type="text"
                    value={editDisplayName}
                    onChange={(e) => setEditDisplayName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E2E6E4] focus:outline-none focus:border-[#0F4C3A]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[#1A2421] mb-1">Rol</label>
                    <select
                      value={editRole}
                      onChange={(e) => setEditRole(e.target.value as Role)}
                      disabled={drawerMember.id === current?.id}
                      className="w-full px-2.5 py-2 rounded-lg border border-[#E2E6E4] bg-white font-semibold focus:outline-none focus:border-[#0F4C3A] disabled:bg-gray-100"
                    >
                      {!isLeader && <option value="ADMIN">ADMIN</option>}
                      <option value="LEADER">LEADER</option>
                      <option value="MEMBER">MEMBER</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-[#1A2421] mb-1">Estado</label>
                    <div
                      className={`px-3 py-2 rounded-lg border font-semibold ${
                        getMemberStatus(drawerMember) === 'Activo'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : getMemberStatus(drawerMember) === 'Pendiente clave'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-gray-100 text-gray-600 border-gray-200'
                      }`}
                    >
                      {getMemberStatus(drawerMember)}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block font-semibold text-[#1A2421]">Áreas asignadas</label>
                    {!isLeader && areas.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setEditAreaCodes((prev) => toggleAllAreas(prev))}
                        className="text-[11px] font-semibold text-[#0F4C3A] hover:underline"
                      >
                        {editAreaCodes.length === areas.length ? 'Dejar solo una' : 'Seleccionar todas'}
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {areas.map((a) => {
                      const selected = editAreaCodes.includes(a.code);
                      return (
                        <button
                          key={a.code}
                          type="button"
                          disabled={isLeader}
                          onClick={() => setEditAreaCodes((prev) => toggleAreaSelection(prev, a.code))}
                          className={`px-3 py-1 rounded-full border text-xs font-semibold transition disabled:opacity-60 ${
                            selected
                              ? 'bg-[#0F4C3A] text-white border-[#0F4C3A]'
                              : 'bg-[#F7F8F7] text-[#5F6C68] border-[#E2E6E4] hover:border-[#0F4C3A]/40'
                          }`}
                        >
                          {selected ? '✓ ' : ''}
                          {a.code}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleSaveDrawer}
                  disabled={updateMutation.isPending}
                  className="w-full py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0A3629] disabled:opacity-50 text-white font-semibold transition shadow-2xs"
                >
                  {updateMutation.isPending ? 'Guardando...' : 'Guardar cambios'}
                </button>
              </div>

              {/* Seguridad de acceso */}
              <div className="pt-4 border-t border-[#E2E6E4] space-y-2.5">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#5F6C68] flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#0F4C3A]" /> Seguridad de acceso
                </h3>

                <div className="p-3.5 rounded-xl bg-[#F7F8F7] border border-[#E2E6E4] space-y-2.5">
                  <div>
                    <strong className="block text-[#1A2421]">Generar contraseña temporal</strong>
                    <span className="text-[11px] text-[#5F6C68]">
                      Revoca sesiones activas y pasa al usuario a <em>Pendiente clave</em> hasta cambiarla.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const pwd = createRandomPassword();
                      resetPasswordMutation.mutate({ id: drawerMember.id, tempPassword: pwd });
                    }}
                    disabled={resetPasswordMutation.isPending}
                    className="w-full py-2 rounded-lg border border-[#0F4C3A] bg-white hover:bg-[#EAF3F0] text-[#0F4C3A] font-semibold transition inline-flex items-center justify-center gap-1.5"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    {resetPasswordMutation.isPending ? 'Generando...' : 'Generar contraseña temporal'}
                  </button>

                  {generatedTempPwd && (
                    <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-between gap-2">
                      <div>
                        <span className="block text-[10px] font-semibold text-amber-800 uppercase">
                          Clave generada (cópiala ahora)
                        </span>
                        <code className="font-mono text-sm font-bold text-amber-950 select-all">
                          {generatedTempPwd}
                        </code>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(generatedTempPwd, 'Contraseña temporal copiada')}
                        className="px-2.5 py-1.5 rounded bg-white border border-amber-300 hover:bg-amber-100 text-amber-900 font-semibold text-[11px] transition"
                      >
                        Copiar
                      </button>
                    </div>
                  )}
                </div>

                {/* Desactivar / Activar cuenta */}
                <div className="p-3.5 rounded-xl bg-white border border-[#E2E6E4] flex items-center justify-between gap-3">
                  <div>
                    <strong className="block text-[#1A2421]">Estado de cuenta</strong>
                    <span className="text-[11px] text-[#5F6C68]">
                      {!drawerMember.active
                        ? 'La cuenta está desactivada.'
                        : 'Conserva historial de tiquetes al desactivar.'}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={drawerMember.id === current?.id || updateMutation.isPending}
                    onClick={() => handleToggleActive(drawerMember)}
                    className={`px-3 py-1.5 rounded-lg border font-semibold transition shrink-0 disabled:opacity-40 ${
                      !drawerMember.active
                        ? 'border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800'
                        : 'border-red-200 bg-white hover:bg-red-50 text-red-700'
                    }`}
                  >
                    {!drawerMember.active ? 'Activar' : 'Desactivar'}
                  </button>
                </div>
              </div>
            </div>
          </aside>
        </>
      )}

      {/* Toast */}
      {toastMsg && (
        <div className="fixed bottom-4 right-4 bg-[#1A2421] text-white text-xs px-4 py-2.5 rounded-lg shadow-lg z-50 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
