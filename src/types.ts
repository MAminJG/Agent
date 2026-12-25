export type AgentId = 'academic' | 'business' | 'career' | 'research' | 'qc';

export type MissionPriority = 'high' | 'medium' | 'low';

export type MissionStatus =
  | 'queued'
  | 'running'
  | 'awaiting_approval'
  | 'approved'
  | 'revision_requested'
  | 'rejected'
  | 'failed';

export type ExternalActionStatus =
  | 'blocked_awaiting_ceo'
  | 'approved_ready_manual_send'
  | 'cancelled';

export interface GroundedSource {
  title: string;
  url: string;
  domain: string;
}

export interface MissionFinding {
  title: string;
  organization: string;
  deadlineOrBudget: string;
  fitSummary: string;
  details: string;
  sourceUrl: string;
  sourceTitle: string;
  verificationStatus: 'VERIFIED' | 'UNVERIFIED';
  verificationNote: string;
}

export interface ComparisonRow {
  item: string;
  organization: string;
  keyStrength: string;
  keyRisk: string;
  deadlineOrCost: string;
  verificationStatus: 'VERIFIED' | 'UNVERIFIED';
}

export interface QCReport {
  overallStatus: 'approved_for_ceo' | 'needs_review' | 'flagged';
  verifiedCount: number;
  unverifiedCount: number;
  summary: string;
  issues: string[];
  auditedAt: string;
}

export interface CorrespondenceDraft {
  channel: 'email' | 'linkedin' | 'proposal';
  recipientHint: string;
  subject: string;
  body: string;
}

export interface Mission {
  id: string;
  ownerId: string;
  title: string;
  agentId: AgentId;
  priority: MissionPriority;
  brief: string;
  regionOrScope?: string;
  constraints?: string;
  status: MissionStatus;
  executiveSummary?: string;
  findings?: MissionFinding[];
  sources?: GroundedSource[];
  comparisonRows?: ComparisonRow[];
  recommendedNextSteps?: string[];
  qcReport?: QCReport;
  draft?: CorrespondenceDraft;
  ceoNote?: string;
  externalActionStatus: ExternalActionStatus;
  lastError?: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export type DocType = 'report' | 'correspondence_draft' | 'external_note' | 'qc_audit';

export interface WorkspaceDocument {
  id: string;
  ownerId: string;
  missionId?: string;
  title: string;
  docType: DocType;
  content: string;
  verificationStatus: 'verified' | 'unverified' | 'mixed';
  approvalStatus: 'draft' | 'approved' | 'rejected';
  sourceAgent: AgentId | 'external';
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface UserProfile {
  ownerId: string;
  displayName: string;
  email?: string;
  roleTitle?: string;
  researchInterests?: string;
  preferredLanguage: 'fa' | 'en';
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface AgentMeta {
  id: AgentId;
  name: string;
  englishName: string;
  role: string;
  description: string;
  phase: string;
  sampleTitle: string;
  sampleRegion: string;
  sampleConstraints: string;
  sampleBrief: string;
}
