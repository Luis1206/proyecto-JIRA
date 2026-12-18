export const WORKFLOW_LABELS: Record<string, string> = {
  TO_DO: 'Por hacer',
  IN_ANALYSIS: 'En análisis',
  IN_PROGRESS: 'En progreso',
  IN_QA: 'En revisión / QA',
  BLOCKED: 'Bloqueado',
  RESOLVED: 'Resuelto',
};

export const PRIORITY_LABELS: Record<string, string> = {
  CRITICAL: 'Crítica',
  HIGH: 'Alta',
  MEDIUM: 'Media',
  LOW: 'Baja',
};

export function getPriorityBadge(priority: string): string {
  switch (priority) {
    case 'CRITICAL':
      return 'bg-red-50 text-red-700 border-red-200';
    case 'HIGH':
      return 'bg-orange-50 text-orange-700 border-orange-200';
    case 'MEDIUM':
      return 'bg-sky-50 text-sky-700 border-sky-200';
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200';
  }
}

export function getStatusBadge(state: string): string {
  switch (state) {
    case 'BLOCKED':
      return 'bg-red-50 text-red-700 border-red-200';
    case 'IN_PROGRESS':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'IN_QA':
    case 'IN_ANALYSIS':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'RESOLVED':
      return 'bg-[#EAF3F0] text-[#0F4C3A] border-[#0F4C3A]/25';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}
