import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../shared/api/client';
import { useAuthStore } from '../app/store/authStore';

interface MyWorkspaceItem {
  assignmentId: string;
  areaCode: string;
  ticketNumber: string;
  subject: string;
  workflowState: string;
  priority: string;
  blockedReason: string | null;
  currentStageIndex: number;
}

const STAGES = [
  '1. Tiquete importado',
  '2. Gestión en Área',
  '3. CSR Vinculado',
  '4. Validación UAT / ETC',
  '5. Despliegue & Notas',
];

export function MyWorkspacePage() {
  const { member } = useAuthStore();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const { data: items = [] } = useQuery({
    queryKey: ['my-workspace'],
    queryFn: async () =>
      (await apiClient.get<{ items: MyWorkspaceItem[] }>('/dashboard/my-workspace')).data.items,
  });

  const selected = items.find((i) => i.assignmentId === selectedId) ?? items[0] ?? null;

  return (
    <div className="space-y-4 text-xs">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#1A2421]">
          Mi espacio — Mis pendientes ({member?.displayName})
        </h1>
        <p className="text-[#5F6C68]">
          Bandeja personal unificada multi-área con línea de tiempo visual de extremo a extremo (5 etapas).
        </p>
      </div>

      {items.length === 0 ? (
        <div className="bg-white border border-dashed border-[#E2E6E3] rounded-xl p-10 text-center text-[#5F6C68]">
          No tienes tiquetes asignados actualmente. Asígnate un tiquete dentro de cualquier área para verlo aquí.
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          <div className="xl:col-span-5 space-y-2.5">
            {items.map((item) => (
              <article
                key={item.assignmentId}
                onClick={() => setSelectedId(item.assignmentId)}
                className={`bg-white rounded-xl border p-3.5 cursor-pointer space-y-2 ${
                  selected?.assignmentId === item.assignmentId
                    ? 'border-[#0F4C3A] ring-2 ring-[#0F4C3A]/15'
                    : 'border-[#E2E6E3] hover:border-[#0F4C3A]/40'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded bg-[#0F4C3A] text-white font-bold">{item.areaCode}</span>
                    <span className="font-mono font-bold text-[#1A2421]">{item.ticketNumber}</span>
                  </div>
                  <span className="font-semibold text-[#5F6C68]">{item.priority}</span>
                </div>
                <p className="font-semibold text-[#1A2421]">{item.subject}</p>
                {item.blockedReason && (
                  <div className="p-2 rounded bg-red-50 border border-red-200 text-red-700">
                    <strong>Bloqueo:</strong> {item.blockedReason}
                  </div>
                )}
              </article>
            ))}
          </div>

          {selected && (
            <section className="xl:col-span-7 bg-white border border-[#E2E6E3] rounded-xl p-5 space-y-5">
              <div className="flex items-center justify-between border-b border-[#EEF1EF] pb-3">
                <div>
                  <span className="font-mono font-bold text-[#0F4C3A]">{selected.ticketNumber} · {selected.areaCode}</span>
                  <h2 className="text-base font-bold text-[#1A2421] mt-0.5">{selected.subject}</h2>
                </div>
                <Link
                  to={`/areas/${selected.areaCode}`}
                  className="px-3 py-1.5 rounded-lg bg-[#0F4C3A] text-white font-semibold"
                >
                  Abrir en {selected.areaCode} →
                </Link>
              </div>

              <div className="space-y-2">
                <div className="font-bold uppercase tracking-wider text-[#1A2421]">
                  Línea de tiempo E2E (Etapa {selected.currentStageIndex + 1} de 5)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                  {STAGES.map((label, idx) => {
                    const done = idx < selected.currentStageIndex;
                    const active = idx === selected.currentStageIndex;
                    const blocked = active && selected.workflowState === 'BLOCKED';
                    return (
                      <div
                        key={label}
                        className={`p-3 rounded-xl border ${
                          blocked
                            ? 'border-red-300 bg-red-50 text-red-800'
                            : active
                              ? 'border-[#0F4C3A] bg-[#EAF3F0] text-[#0F4C3A] font-bold'
                              : done
                                ? 'border-emerald-200 bg-emerald-50/40 text-emerald-800'
                                : 'border-[#E2E6E3] bg-[#F7F8F7] text-[#5F6C68]'
                        }`}
                      >
                        <div className="text-[11px]">{done ? '✓ ' : ''}{label}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
