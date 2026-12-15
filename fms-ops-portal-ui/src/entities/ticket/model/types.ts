export type TicketWorkflowState =
  | 'TO_DO'
  | 'IN_ANALYSIS'
  | 'IN_PROGRESS'
  | 'IN_QA'
  | 'BLOCKED'
  | 'RESOLVED';

export type TicketPriority = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export interface ImportDiffItem {
  ticketNumber: string;
  subject: string;
  externalStatus: string;
}

export interface ImportPreviewResult {
  fileName: string;
  encoding: string;
  toAdd: ImportDiffItem[];
  toKeep: ImportDiffItem[];
  toCloseByAbsence: ImportDiffItem[];
}

export interface InboxTicket {
  id: string;
  ticketNumber: string;
  subject: string;
  externalStatus: string;
  origin: 'CSV' | 'MANUAL';
  closedByAbsence: boolean;
  assignedAreas: string[];
  updatedAt: string;
}

export interface AreaTicketCard {
  assignmentId: string;
  ticketId: string;
  ticketNumber: string;
  subject: string;
  description: string;
  origin: 'CSV' | 'MANUAL';
  closedByAbsence: boolean;
  areaCode: string;
  workflowState: TicketWorkflowState;
  priority: TicketPriority;
  assigneeId: string | null;
  assigneeName: string | null;
  blockedReason: string | null;
  dueDate: string | null;
  subtasksDone: number;
  subtasksTotal: number;
  commentsCount: number;
  updatedAt: string;
}

export interface TicketSubtask {
  id: string;
  title: string;
  done: boolean;
  position: number;
}

export interface TicketComment {
  id: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: string;
}

export interface TicketAuditLog {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  fromValue: string | null;
  toValue: string | null;
  createdAt: string;
}

export interface AreaTicketDetail {
  card: AreaTicketCard;
  subtasks: TicketSubtask[];
  comments: TicketComment[];
  auditLogs: TicketAuditLog[];
}
