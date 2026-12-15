import { useAuthStore } from '../app/store/authStore';

export function OverviewPlaceholderPage() {
  const { member } = useAuthStore();

  return (
    <div className="space-y-5">
      <section className="bg-[#0F4C3A] text-white rounded-xl px-6 py-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-100/90">
          BOGOTÁ FMS · FASE 1 COMPLETADA
        </p>
        <h1 className="text-2xl font-bold mt-1">Bienvenido, {member?.displayName}</h1>
        <p className="text-xs text-emerald-50/90 mt-1">
          Rol: <strong>{member?.role}</strong> · Área asignada: <strong>{member?.areaCode}</strong>.
          La autenticación con cookies HttpOnly y el control RBAC están activos.
        </p>
      </section>
    </div>
  );
}
