import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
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
  type: 'BLOCKED' | 'UAT' | 'RELEASE' | string;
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

function getHealthMeta(health: AreaRadarCard['health'], t: (key: string) => string) {
  if (health === 'RED') {
    return { dot: 'bg-red-600', pill: 'bg-red-50 text-red-700 border-red-200', label: t('radar.healthRed') };
  }
  if (health === 'AMBER') {
    return { dot: 'bg-amber-500', pill: 'bg-amber-50 text-amber-800 border-amber-200', label: t('radar.healthAmber') };
  }
  return { dot: 'bg-emerald-600', pill: 'bg-emerald-50 text-emerald-700 border-emerald-200', label: t('radar.healthGreen') };
}

export function OverviewRadarPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [radarMode, setRadarMode] = useState(true);
  const [alertAreaFilter, setAlertAreaFilter] = useState('ALL');
  const [alertTypeFilter, setAlertTypeFilter] = useState<'ALL' | 'BLOCKED' | 'UAT' | 'RELEASE'>('ALL');
  const [dismissedKeys, setDismissedKeys] = useState<string[]>([]);
  const [previewArea, setPreviewArea] = useState<AreaRadarCard | null>(null);

  const { data } = useQuery({
    queryKey: ['dashboard-radar'],
    queryFn: async () => (await apiClient.get<RadarData>('/dashboard/radar')).data,
  });

  const alerts = (data?.alerts ?? []).filter((a, idx) => {
    const key = `${a.areaCode}-${a.title}-${idx}`;
    if (dismissedKeys.includes(key)) return false;
    if (alertAreaFilter !== 'ALL' && a.areaCode !== alertAreaFilter) return false;
    if (alertTypeFilter !== 'ALL' && a.type !== alertTypeFilter) return false;
    return true;
  });

  return (
    <div className="space-y-5 text-xs">
      {/* Hero Banner Verde Bosque con anillos de radar */}
      <section
        className="bg-[#0F4C3A] text-white rounded-xl px-6 sm:px-8 py-6 sm:py-7 relative overflow-hidden flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        style={{
          backgroundImage:
            'radial-gradient(circle at 88% 50%, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.08) 1px, transparent 1px), radial-gradient(circle at 88% 50%, rgba(255,255,255,0.06) 0, transparent 70px), radial-gradient(circle at 88% 50%, rgba(255,255,255,0.05) 0, transparent 130px), radial-gradient(circle at 88% 50%, rgba(255,255,255,0.04) 0, transparent 190px)',
        }}
      >
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-100/90 mb-1">
            BOGOTÁ FMS
          </p>
          <h1 className="text-2xl sm:text-[32px] font-bold tracking-tight leading-tight">
            {t('radar.heroTitle')}
          </h1>
          <p className="text-xs sm:text-sm text-emerald-50/90 mt-1">
            {t('radar.heroSubtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-center bg-black/20 p-1.5 rounded-xl border border-white/15">
          <button
            onClick={() => setRadarMode(true)}
            className={
              radarMode
                ? 'px-3.5 py-2 rounded-lg font-semibold bg-white text-[#0F4C3A] flex items-center gap-1.5'
                : 'px-3.5 py-2 rounded-lg font-medium text-emerald-50 hover:bg-white/10 flex items-center gap-1.5'
            }
          >
            <span className="w-2 h-2 rounded-full bg-emerald-600" />
            <span>{t('radar.modeActive')}</span>
          </button>
          <button
            onClick={() => setRadarMode(false)}
            className={
              !radarMode
                ? 'px-3.5 py-2 rounded-lg font-semibold bg-white text-[#0F4C3A]'
                : 'px-3.5 py-2 rounded-lg font-medium text-emerald-50 hover:bg-white/10'
            }
          >
            {t('radar.modeBasic')}
          </button>
        </div>
      </section>

      {radarMode && data && (
        <div className="space-y-4">
          {/* Franja Superior de 5 KPIs clicables */}
          <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <button
              onClick={() => {
                setAlertAreaFilter('ALL');
                setAlertTypeFilter('ALL');
              }}
              className="bg-white border border-[#E2E6E3] hover:border-[#0F4C3A] rounded-xl p-3.5 text-left transition"
            >
              <div className="flex items-center justify-between text-[11px] font-medium text-[#5F6C68]">
                <span>{t('radar.kpiActive')}</span>
                <span className="w-2 h-2 rounded-full bg-[#0F4C3A]" />
              </div>
              <div className="text-2xl font-bold text-[#1A2421] mt-1">{data.totalActiveTickets}</div>
              <p className="text-[11px] text-[#5F6C68] mt-0.5">{t('radar.kpiActiveSub')}</p>
            </button>

            <button
              onClick={() => setAlertTypeFilter('BLOCKED')}
              className="bg-white border border-[#E2E6E3] hover:border-red-300 rounded-xl p-3.5 text-left transition"
            >
              <div className="flex items-center justify-between text-[11px] font-medium text-[#5F6C68]">
                <span>{t('radar.kpiBlocked')}</span>
                <span className="w-2 h-2 rounded-full bg-red-600" />
              </div>
              <div className="text-2xl font-bold text-red-700 mt-1">{data.totalBlockedTickets}</div>
              <p className="text-[11px] text-red-700/80 mt-0.5">{t('radar.kpiBlockedSub')}</p>
            </button>

            <button
              onClick={() => setAlertTypeFilter('ALL')}
              className="bg-white border border-[#E2E6E3] hover:border-amber-300 rounded-xl p-3.5 text-left transition"
            >
              <div className="flex items-center justify-between text-[11px] font-medium text-[#5F6C68]">
                <span>{t('radar.kpiHigh')}</span>
                <span className="w-2 h-2 rounded-full bg-amber-500" />
              </div>
              <div className="text-2xl font-bold text-amber-700 mt-1">{data.totalHighPriorityTickets}</div>
              <p className="text-[11px] text-[#5F6C68] mt-0.5">{t('radar.kpiHighSub')}</p>
            </button>

            <button
              onClick={() => setAlertTypeFilter('UAT')}
              className="bg-white border border-[#E2E6E3] hover:border-sky-300 rounded-xl p-3.5 text-left transition"
            >
              <div className="flex items-center justify-between text-[11px] font-medium text-[#5F6C68]">
                <span>{t('radar.kpiPendingUat')}</span>
                <span className="w-2 h-2 rounded-full bg-sky-600" />
              </div>
              <div className="text-2xl font-bold text-sky-700 mt-1">{data.totalPendingUat}</div>
              <p className="text-[11px] text-[#5F6C68] mt-0.5">{t('radar.kpiPendingUatSub')}</p>
            </button>

            <button
              onClick={() => setAlertTypeFilter('RELEASE')}
              className="col-span-2 sm:col-span-1 bg-white border border-[#E2E6E3] hover:border-emerald-400 rounded-xl p-3.5 text-left transition"
            >
              <div className="flex items-center justify-between text-[11px] font-medium text-[#5F6C68]">
                <span>{t('radar.kpiDeployments')}</span>
                <span className="w-2 h-2 rounded-full bg-emerald-600" />
              </div>
              <div className="text-2xl font-bold text-[#0F4C3A] mt-1">{data.totalScheduledDeployments}</div>
              <p className="text-[11px] text-[#5F6C68] mt-0.5">{t('radar.kpiDeploymentsSub')}</p>
            </button>
          </section>

          {/* Barra Compacta de Atención Inmediata */}
          <section className="bg-white border border-[#E2E6E3] rounded-xl p-4 space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 pb-3 border-b border-[#EEF1EF]">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#C8102E]" />
                <h2 className="text-sm font-bold text-[#1A2421]">{t('radar.immediateAttention')}</h2>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#F8F9FA] border border-[#E2E6E3] text-[#5F6C68]">
                  {t('radar.noticeCount', { count: alerts.length })}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={alertAreaFilter}
                  onChange={(e) => setAlertAreaFilter(e.target.value)}
                  className="px-2.5 py-1 rounded-lg border border-[#E2E6E3] bg-[#F8F9FA]"
                >
                  <option value="ALL">{t('radar.allAreas')}</option>
                  {data.areas.map((a) => (
                    <option key={a.areaCode} value={a.areaCode}>{a.areaCode}</option>
                  ))}
                </select>

                <div className="inline-flex rounded-lg border border-[#E2E6E3] bg-[#F8F9FA] p-0.5 text-[11px]">
                  {[
                    ['ALL', t('radar.filterAll')],
                    ['BLOCKED', t('radar.filterBlocked')],
                    ['UAT', t('radar.filterUat')],
                    ['RELEASE', t('radar.filterRelease')],
                  ].map(([k, label]) => (
                    <button
                      key={k}
                      onClick={() => setAlertTypeFilter(k as typeof alertTypeFilter)}
                      className={
                        alertTypeFilter === k
                          ? 'px-2.5 py-1 rounded-md font-semibold bg-white text-[#0F4C3A]'
                          : 'px-2.5 py-1 rounded-md text-[#5F6C68] hover:text-[#1A2421]'
                      }
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {dismissedKeys.length > 0 && (
                  <button
                    onClick={() => setDismissedKeys([])}
                    className="text-[11px] text-[#0F4C3A] font-medium hover:underline px-1"
                  >
                    {t('radar.restoreNotices')}
                  </button>
                )}
              </div>
            </div>

            {alerts.length === 0 ? (
              <div className="py-4 text-center text-[#5F6C68] bg-[#F8F9FA] rounded-lg border border-dashed border-[#E2E6E3]">
                {t('radar.noNotices')}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                {alerts.map((a, idx) => {
                  const key = `${a.areaCode}-${a.title}-${idx}`;
                  const areaObj = data.areas.find((ar) => ar.areaCode === a.areaCode) ?? null;
                  return (
                    <div
                      key={key}
                      onClick={() => areaObj && setPreviewArea(areaObj)}
                      className="p-3 rounded-lg bg-[#F8F9FA] hover:bg-[#EAF3F0]/45 border border-[#E2E6E3] hover:border-[#0F4C3A]/40 transition cursor-pointer flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-bold px-1.5 py-0.2 rounded bg-white border border-[#E2E6E3]">
                            {a.areaCode}
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                              a.type === 'BLOCKED'
                                ? 'bg-red-50 text-red-700 border-red-200'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            }`}
                          >
                            {a.type}
                          </span>
                        </div>
                        <p className="font-semibold text-[#1A2421] truncate">{a.title}</p>
                        <p className="text-[11px] text-[#5F6C68] truncate">{a.detail}</p>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setDismissedKeys((prev) => [...prev, key]);
                        }}
                        className="text-[#5F6C68] hover:text-[#1A2421] p-1"
                        title={t('radar.dismissNotice')}
                      >
                        ✕
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Resumen por área */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base sm:text-lg font-bold text-[#1A2421]">{t('radar.areaSummaryTitle')}</h2>
          <span className="text-[#5F6C68]">
            {radarMode ? t('radar.areaSummaryRadarHint') : t('radar.areaSummaryBasicHint')}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {(data?.areas ?? []).map((area) => {
            const hMeta = getHealthMeta(area.health, t);
            return (
              <article
                key={area.areaCode}
                className="bg-white border border-[#E2E6E3] rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-4 hover:border-[#0F4C3A]/40 transition"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3.5">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm sm:text-base font-bold text-[#1A2421]">{area.areaCode}</h3>
                      {radarMode && (
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${hMeta.pill}`}>
                          {hMeta.label}
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => setPreviewArea(area)}
                      className="font-medium text-[#1A2421] hover:text-[#0F4C3A] inline-flex items-center gap-1"
                    >
                      {t('radar.openArea')}
                    </button>
                  </div>

                  <div className="grid grid-cols-5 gap-2 text-center">
                    {[
                      [t('radar.colTickets'), area.ticketsTotal],
                      ['ETC', area.etcTotal],
                      ['UAT', area.uatTotal],
                      ['CSR', area.csrTotal],
                      [t('radar.colDeploys'), area.deploymentsTotal],
                    ].map(([label, val]) => (
                      <div key={String(label)} className="bg-[#F8F9FA] border border-[#EEF1EF] rounded-lg py-2.5 px-1">
                        <div className="text-[11px] text-[#5F6C68]">{label}</div>
                        <div className="text-sm sm:text-base font-bold text-[#1A2421] mt-0.5">{val}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {radarMode && (
                  <div className="pt-3 border-t border-[#EEF1EF] flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                    <button
                      onClick={() => setPreviewArea(area)}
                      className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-semibold"
                    >
                      {t('radar.inProgress')}: {area.inProgressCount}
                    </button>
                    <button
                      onClick={() => setPreviewArea(area)}
                      className={`px-2 py-0.5 rounded-full border ${
                        area.blockedCount > 0
                          ? 'bg-red-50 text-red-700 border-red-200 font-bold'
                          : 'bg-[#F8F9FA] text-[#5F6C68] border-[#E2E6E3]'
                      }`}
                    >
                      {t('radar.blocked')}: {area.blockedCount}
                    </button>
                    <button
                      onClick={() => setPreviewArea(area)}
                      className="px-2 py-0.5 rounded-full bg-[#EAF3F0] text-[#0F4C3A] border border-[#0F4C3A]/20 font-semibold"
                    >
                      {t('radar.readyRelease')}: {area.readyReleaseCount}
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Drawer lateral de vista previa rápida del área */}
      {previewArea && (
        <div className="fixed inset-0 bg-black/35 z-40 flex justify-end" onClick={() => setPreviewArea(null)}>
          <aside className="w-full max-w-lg bg-white h-full border-l border-[#E2E6E3] shadow-2xl flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-[#E2E6E3] bg-[#F8F9FA] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold text-[#1A2421]">{previewArea.areaCode}</span>
                <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${getHealthMeta(previewArea.health, t).pill}`}>
                  {getHealthMeta(previewArea.health, t).label}
                </span>
              </div>
              <button onClick={() => setPreviewArea(null)} className="text-[#5F6C68] hover:text-[#1A2421]">✕</button>
            </div>

            <div className="flex-1 p-5 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl bg-[#F8F9FA] border border-[#E2E6E3]">
                  <span className="text-[11px] text-[#5F6C68] block">{t('radar.inProgress')}</span>
                  <span className="text-lg font-bold text-blue-700">{previewArea.inProgressCount}</span>
                </div>
                <div className="p-3 rounded-xl bg-[#F8F9FA] border border-[#E2E6E3]">
                  <span className="text-[11px] text-[#5F6C68] block">{t('radar.blocked')}</span>
                  <span className="text-lg font-bold text-red-700">{previewArea.blockedCount}</span>
                </div>
                <div className="p-3 rounded-xl bg-[#F8F9FA] border border-[#E2E6E3]">
                  <span className="text-[11px] text-[#5F6C68] block">{t('radar.readyRelease')}</span>
                  <span className="text-lg font-bold text-[#0F4C3A]">{previewArea.readyReleaseCount}</span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#EAF3F0]/60 border border-[#0F4C3A]/15 text-[#0F4C3A]">
                {t('radar.drawerHint', { area: previewArea.areaCode })}
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-[#E2E6E3] bg-[#F8F9FA] flex items-center justify-between">
              <button onClick={() => setPreviewArea(null)} className="px-3.5 py-1.5 rounded-lg border border-[#E2E6E3] bg-white">
                {t('common.close')}
              </button>
              <button
                onClick={() => {
                  const target = previewArea.areaCode;
                  setPreviewArea(null);
                  navigate(`/areas/${target}`);
                }}
                className="px-4 py-1.5 rounded-lg bg-[#0F4C3A] hover:bg-[#0A3629] text-white font-semibold"
              >
                {t('radar.goToAreaSpace')}
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
