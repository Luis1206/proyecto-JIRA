import { useState, useMemo, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Search, Plus, KeyRound, ShieldCheck, X } from 'lucide-react';
import { apiClient, extractErrorMessage } from '../shared/api/client';
import { getInitials, createRandomPassword } from '../shared/lib/formatters';
import { Toast } from '../shared/ui/Toast';
import { NewUserModal } from '../features/user-management/ui/NewUserModal';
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

function getRoleBadgeClass(role: Role): string {
  if (role === 'ADMIN') return 'bg-purple-50 text-purple-800 border-purple-200';
  if (role === 'LEADER') return 'bg-[#EAF3F0] text-[#0F4C3A] border-[#0F4C3A]/25';
  return 'bg-slate-100 text-slate-700 border-slate-200';
}

export function UsersAdminPage() {
  const { member: current } = useAuthStore();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const isLeader = current?.role === 'LEADER';

  const getStatusLabel = (st: DerivedStatus) => {
    if (st === 'Activo') return t('usersAdmin.statusActive');
    if (st === 'Pendiente clave') return t('usersAdmin.statusPendingPwd');
    return t('usersAdmin.statusInactive');
  };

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
      showToast(t('usersAdmin.toastCreated', { username: newUsername.trim().toLowerCase() }));
    },
    onError: (err) => setModalError(extractErrorMessage(err, t('usersAdmin.errCreate'))),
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
      showToast(t('usersAdmin.toastSaved'));
    },
    onError: (err) => {
      const msg = extractErrorMessage(err, t('usersAdmin.errUpdate'));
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
      showToast(t('usersAdmin.toastPwdGenerated'));
    },
    onError: (err) => {
      const msg = extractErrorMessage(err, t('usersAdmin.errResetPwd'));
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
              {t('usersAdmin.title')}
            </h1>
            <p className="text-xs sm:text-[13px] text-[#5F6C68] mt-0.5">
              {isLeader
                ? t('usersAdmin.subtitleLeader', { area: current?.areaCode })
                : t('usersAdmin.subtitleAdmin')}
            </p>
          </div>

          <button
            type="button"
            onClick={openNewModal}
            className="self-start sm:self-auto px-4 py-2 rounded-lg bg-[#0F4C3A] hover:bg-[#0A3629] text-white text-xs font-semibold transition shadow-2xs inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>{t('usersAdmin.newUser')}</span>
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
              placeholder={t('usersAdmin.searchPlaceholder')}
              className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-[#E2E6E4] bg-[#F7F8F7] focus:bg-white focus:outline-none focus:border-[#0F4C3A] transition"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'all' | Role)}
              className="px-3 py-1.5 rounded-lg border border-[#E2E6E4] bg-white text-[#1A2421] focus:outline-none focus:border-[#0F4C3A]"
            >
              <option value="all">{t('usersAdmin.roleAll')}</option>
              <option value="ADMIN">ADMIN</option>
              <option value="LEADER">LEADER</option>
              <option value="MEMBER">MEMBER</option>
            </select>

            <select
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-[#E2E6E4] bg-white text-[#1A2421] focus:outline-none focus:border-[#0F4C3A]"
            >
              <option value="all">{t('usersAdmin.areaAll')}</option>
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
              <option value="all">{t('usersAdmin.statusAll')}</option>
              <option value="Activo">{t('usersAdmin.statusActive')}</option>
              <option value="Pendiente clave">{t('usersAdmin.statusPendingPwd')}</option>
              <option value="Inactivo">{t('usersAdmin.statusInactive')}</option>
            </select>
          </div>
        </div>

        {/* Tabla limpia de usuarios */}
        <div className="overflow-x-auto border-t border-[#E2E6E4]">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E2E6E4] text-[#5F6C68] font-semibold bg-[#F7F8F7]/70">
                <th className="py-3 px-3 whitespace-nowrap">{t('usersAdmin.colUser')}</th>
                <th className="py-3 px-3 whitespace-nowrap">{t('usersAdmin.colName')}</th>
                <th className="py-3 px-3 whitespace-nowrap">{t('usersAdmin.colRole')}</th>
                <th className="py-3 px-3 whitespace-nowrap">{t('usersAdmin.colAreas')}</th>
                <th className="py-3 px-3 whitespace-nowrap">{t('usersAdmin.colStatus')}</th>
                <th className="py-3 px-3 whitespace-nowrap">{t('usersAdmin.colCreated')}</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">{t('usersAdmin.colActions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1EF]">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#5F6C68]">
                    {t('usersAdmin.loading')}
                  </td>
                </tr>
              ) : filteredMembers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#5F6C68]">
                    {t('usersAdmin.empty')}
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
                            {t('usersAdmin.youBadge')}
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
                            {t('usersAdmin.statusActive')}
                          </span>
                        ) : status === 'Pendiente clave' ? (
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                            {t('usersAdmin.statusPendingPwd')}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-600 border border-gray-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-gray-400" />
                            {t('usersAdmin.statusInactive')}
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
                            {t('usersAdmin.edit')}
                          </button>
                          <button
                            type="button"
                            onClick={() => openDrawer(m, true)}
                            className="px-2.5 py-1 rounded-md border border-[#E2E6E4] bg-white hover:border-amber-400 hover:text-amber-800 font-medium transition"
                          >
                            {t('usersAdmin.key')}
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
                            {!m.active ? t('usersAdmin.activate') : t('usersAdmin.deactivate')}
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
            {t('usersAdmin.footerSummary', { shown: filteredMembers.length, total: members.length, active: activeCount })}
          </span>
          <span>{t('usersAdmin.footerTip')}</span>
        </div>
      </section>

      <NewUserModal
        open={showNewModal}
        isLeader={isLeader}
        leaderAreaCode={current?.areaCode}
        areas={areas}
        username={newUsername}
        displayName={newDisplayName}
        role={newRole}
        selectedAreaCodes={newAreaCodes}
        password={newPassword}
        error={modalError}
        isPending={createMutation.isPending}
        onUsernameChange={setNewUsername}
        onDisplayNameChange={setNewDisplayName}
        onRoleChange={setNewRole}
        onToggleArea={(code) => setNewAreaCodes((prev) => toggleAreaSelection(prev, code))}
        onToggleAllAreas={() => setNewAreaCodes((prev) => toggleAllAreas(prev))}
        onPasswordChange={setNewPassword}
        onRegeneratePassword={() => setNewPassword(createRandomPassword())}
        onCopyPassword={() => copyToClipboard(newPassword, 'Contraseña temporal copiada')}
        onSubmit={handleCreateSubmit}
        onClose={() => setShowNewModal(false)}
      />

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
                  {t('usersAdmin.drawerProfile')}
                </h3>

                <div>
                  <label className="block font-semibold text-[#1A2421] mb-1">{t('usersAdmin.colName')}</label>
                  <input
                    type="text"
                    value={editDisplayName}
                    onChange={(e) => setEditDisplayName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E2E6E4] focus:outline-none focus:border-[#0F4C3A]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[#1A2421] mb-1">{t('usersAdmin.roleLabel')}</label>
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
                    <label className="block font-semibold text-[#1A2421] mb-1">{t('usersAdmin.drawerStatus')}</label>
                    <div
                      className={`px-3 py-2 rounded-lg border font-semibold ${
                        getMemberStatus(drawerMember) === 'Activo'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : getMemberStatus(drawerMember) === 'Pendiente clave'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-gray-100 text-gray-600 border-gray-200'
                      }`}
                    >
                      {getStatusLabel(getMemberStatus(drawerMember))}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block font-semibold text-[#1A2421]">{t('usersAdmin.assignedAreas')}</label>
                    {!isLeader && areas.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setEditAreaCodes((prev) => toggleAllAreas(prev))}
                        className="text-[11px] font-semibold text-[#0F4C3A] hover:underline"
                      >
                        {editAreaCodes.length === areas.length ? t('usersAdmin.keepOne') : t('usersAdmin.selectAll')}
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
                  {updateMutation.isPending ? t('usersAdmin.saving') : t('usersAdmin.saveChanges')}
                </button>
              </div>

              {/* Seguridad de acceso */}
              <div className="pt-4 border-t border-[#E2E6E4] space-y-2.5">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#5F6C68] flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#0F4C3A]" /> {t('usersAdmin.drawerSecurity')}
                </h3>

                <div className="p-3.5 rounded-xl bg-[#F7F8F7] border border-[#E2E6E4] space-y-2.5">
                  <div>
                    <strong className="block text-[#1A2421]">{t('usersAdmin.genTempPwdTitle')}</strong>
                    <span className="text-[11px] text-[#5F6C68]">{t('usersAdmin.genTempPwdHint')}</span>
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
                    {resetPasswordMutation.isPending ? t('usersAdmin.generating') : t('usersAdmin.genTempPwdTitle')}
                  </button>

                  {generatedTempPwd && (
                    <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-between gap-2">
                      <div>
                        <span className="block text-[10px] font-semibold text-amber-800 uppercase">
                          {t('usersAdmin.generatedPwdLabel')}
                        </span>
                        <code className="font-mono text-sm font-bold text-amber-950 select-all">
                          {generatedTempPwd}
                        </code>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(generatedTempPwd, t('usersAdmin.toastPwdCopied'))}
                        className="px-2.5 py-1.5 rounded bg-white border border-amber-300 hover:bg-amber-100 text-amber-900 font-semibold text-[11px] transition"
                      >
                        {t('usersAdmin.copy')}
                      </button>
                    </div>
                  )}
                </div>

                {/* Desactivar / Activar cuenta */}
                <div className="p-3.5 rounded-xl bg-white border border-[#E2E6E4] flex items-center justify-between gap-3">
                  <div>
                    <strong className="block text-[#1A2421]">{t('usersAdmin.accountStatus')}</strong>
                    <span className="text-[11px] text-[#5F6C68]">
                      {!drawerMember.active
                        ? t('usersAdmin.accountInactiveHint')
                        : t('usersAdmin.accountActiveHint')}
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
                    {!drawerMember.active ? t('usersAdmin.activate') : t('usersAdmin.deactivate')}
                  </button>
                </div>
              </div>
            </div>
          </aside>
        </>
      )}

      <Toast message={toastMsg} />
    </div>
  );
}
