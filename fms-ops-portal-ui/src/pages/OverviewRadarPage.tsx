import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../shared/api/client';

interface AreaRadarCard {
  areaCode: string;
  health: 'GREEN' | 'AMBER' | 'RED';
  ticketsTotal: number;
  etcTotal: number;
  uatTotal: number;
  csrTotal: number;
  deploymentsTotal: number;
  inProgressCount: number;
  blockedCount: number;
  readyReleaseCount: number;
}

interface RadarAlert {
  areaCode: string;
  type: string;
  title: string;
  detail: string;
}

interface RadarData {
  totalActiveTickets: number;
  totalBlockedTickets: number;
  totalHighPriorityTickets: number;
  totalPendingUat: number;
  totalScheduledDeployments: number;
  alerts: RadarAlert[];
  areas: AreaRadarCard[];
}

export function OverviewRadarPage() {
  const [radarMode, setRadarMode] = useState(true);

  const { data } = useQuery({
    queryKey: ['dashboard-radar'],
    queryFn: async () => (await apiClient.get<RadarData>('/dashboard/radar')).data,
  });

  const healthBadge = (h: AreaRadarCard['health']) => {
    if (h === 'RED') return 'bg-red-50 text-red-700 border-red-200';
    if (h === 'AMBER') return 'bg-amber-50 text-amber-800 border-amber-200';
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  };

  return (
    <div className="space-y-5">
      <section className="bg-[#0F4C3A] text-white rounded-xl px-6 py-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-100/90">
            BOGOTÁ FMS
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold mt-1">Solicitudes de clientes</h1>
          <p className="text-xs sm:text-sm text-emerald-50/90 mt-1">
            Consulta los tiquetes, validaciones y despliegues en tiempo real por área.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-black/20 p-1.5 rounded-xl border border-white/15 text-xs self-start lg:self-center">
          <button
            onClick={() => setRadarMode(true)}
            className={radarMode ? 'px-3 py-1.5 rounded-lg bg-white text-[#0F4C3A] font-semibold' : 'px-3 py-1.5 rounded-lg text-emerald-50'}
          >
            Radar operativo activo
          </button>
          <button
            onClick={() => setRadarMode(false)}
            className={!radarMode ? 'px-3 py-1.5 rounded-lg bg-white text-[#0F4C3A] font-semibold' : 'px-3 py-1.5 rounded-lg text-emerald-50'}
          >
            Resumen base
          </button>
        </div>
      </section>

      {radarMode && data && (
        <>
          <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
            <div className="bg-white border border-[#E2E6E3] rounded-xl p-3.5">
              <div className="text-[#5F6C68]">Tiquetes activos</div>
              <div className="text-2xl font-bold text-[#1A2421] mt-1">{data.totalActiveTickets}</div>
            </div>
            <div className="bg-white border border-[#E2E6E3] rounded-xl p-3.5">
              <div className="text-[#5F6C68]">Bloqueados</div>
              <div className="text-2xl font-bold text-red-700 mt-1">{data.totalBlockedTickets}</div>
            </div>
            <div className="bg-white border border-[#E2E6E3] rounded-xl p-3.5">
              <div className="text-[#5F6C68]">Críticos / Alta</div>
              <div className="text-2xl font-bold text-amber-700 mt-1">{data.totalHighPriorityTickets}</div>
            </div>
            <div className="bg-white border border-[#E2E6E3] rounded-xl p-3.5">
              <div className="text-[#5F6C68]">Pendientes UAT</div>
              <div className="text-2xl font-bold text-sky-700 mt-1">{data.totalPendingUat}</div>
            </div>
            <div className="bg-white border border-[#E2E6E3] rounded-xl p-3.5">
              <div className="text-[#5F6C68]">Próximos despliegues</div>
              <div className="text-2xl font-bold text-[#0F4C3A] mt-1">{data.totalScheduledDeployments}</div>
            </div>
          </section>

          {data.alerts.length > 0 && (
            <section className="bg-white border border-[#E2E6E3] rounded-xl p-4 space-y-2.5 text-xs">
              <div className="font-bold text-[#1A2421] flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#C8102E]" />
                Atención inmediata ({data.alerts.length})
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {data.alerts.map((a, idx) => (
                  <Link
                    key={idx}
                    to={`/areas/${a.areaCode}`}
                    className="p-3 rounded-lg bg-[#F7F8F7] hover:bg-[#EAF3F0]/50 border border-[#E2E6E3] block"
                  >
                    <div className="font-bold text-[#0F4C3A]">{a.areaCode} · {a.title}</div>
                    <div className="text-[11px] text-[#5F6C68] mt-0.5">{a.detail}</div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      <section className="space-y-3">
        <h2 className="text-base font-bold text-[#1A2421]">Resumen por área</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {(data?.areas ?? []).map((area) => (
            <article key={area.areaCode} className="bg-white border border-[#E2E6E3] rounded-xl p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-[#1A2421]">{area.areaCode}</h3>
                  {radarMode && (
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${healthBadge(area.health)}`}>
                      {area.health}
                    </span>
                  )}
                </div>
                <Link to={`/areas/${area.areaCode}`} className="font-semibold text-[#0F4C3A] hover:underline">
                  Abrir ↗
                </Link>
              </div>

              <div className="grid grid-cols-5 gap-1.5 text-center">
                {[
                  ['Tiquetes', area.ticketsTotal],
                  ['ETC', area.etcTotal],
                  ['UAT', area.uatTotal],
                  ['CSR', area.csrTotal],
                  ['Despl.', area.deploymentsTotal],
                ].map(([label, val]) => (
                  <div key={String(label)} className="bg-[#F7F8F7] border border-[#EEF1EF] rounded-lg py-2">
                    <div className="text-[10px] text-[#5F6C68]">{label}</div>
                    <div className="font-bold text-sm text-[#1A2421]">{val}</div>
                  </div>
                ))}
              </div>

              {radarMode && (
                <div className="pt-2 border-t border-[#EEF1EF] flex flex-wrap gap-1.5 text-[11px]">
                  <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-semibold">
                    En progreso: {area.inProgressCount}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 font-semibold">
                    Bloqueados: {area.blockedCount}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[#EAF3F0] text-[#0F4C3A] border border-[#0F4C3A]/20 font-semibold">
                    Listos release: {area.readyReleaseCount}
                  </span>
                </div>
              )}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
