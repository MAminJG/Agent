import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './firestoreError';
import type {
  AgentId,
  ComparisonRow,
  CorrespondenceDraft,
  DocType,
  ExternalActionStatus,
  GroundedSource,
  Mission,
  MissionFinding,
  MissionPriority,
  MissionStatus,
  QCReport,
  UserProfile,
  WorkspaceDocument,
} from '../types';

function toDate(val: unknown): Date | null {
  if (!val) return null;
  if (typeof (val as Timestamp).toDate === 'function') {
    return (val as Timestamp).toDate();
  }
  if (val instanceof Date) return val;
  return null;
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function clampStr(val: string | undefined, maxLen: number): string {
  return (val ?? '').trim().slice(0, maxLen);
}

function mapMissionDoc(id: string, data: Record<string, unknown>): Mission {
  return {
    id,
    ownerId: String(data.ownerId ?? ''),
    title: String(data.title ?? ''),
    agentId: (data.agentId as AgentId) ?? 'academic',
    priority: (data.priority as MissionPriority) ?? 'medium',
    brief: String(data.brief ?? ''),
    regionOrScope: typeof data.regionOrScope === 'string' ? data.regionOrScope : '',
    constraints: typeof data.constraints === 'string' ? data.constraints : '',
    status: (data.status as MissionStatus) ?? 'queued',
    executiveSummary: typeof data.executiveSummary === 'string' ? data.executiveSummary : '',
    findings: Array.isArray(data.findings) ? (data.findings as MissionFinding[]) : [],
    sources: Array.isArray(data.sources) ? (data.sources as GroundedSource[]) : [],
    comparisonRows: Array.isArray(data.comparisonRows)
      ? (data.comparisonRows as ComparisonRow[])
      : [],
    recommendedNextSteps: Array.isArray(data.recommendedNextSteps)
      ? (data.recommendedNextSteps as string[])
      : [],
    qcReport: data.qcReport as QCReport | undefined,
    draft: data.draft as CorrespondenceDraft | undefined,
    ceoNote: typeof data.ceoNote === 'string' ? data.ceoNote : '',
    externalActionStatus:
      (data.externalActionStatus as ExternalActionStatus) ?? 'blocked_awaiting_ceo',
    lastError: typeof data.lastError === 'string' ? data.lastError : '',
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapDocumentDoc(id: string, data: Record<string, unknown>): WorkspaceDocument {
  return {
    id,
    ownerId: String(data.ownerId ?? ''),
    missionId: typeof data.missionId === 'string' ? data.missionId : '',
    title: String(data.title ?? ''),
    docType: (data.docType as DocType) ?? 'report',
    content: String(data.content ?? ''),
    verificationStatus:
      (data.verificationStatus as 'verified' | 'unverified' | 'mixed') ?? 'unverified',
    approvalStatus: (data.approvalStatus as 'draft' | 'approved' | 'rejected') ?? 'draft',
    sourceAgent: (data.sourceAgent as AgentId | 'external') ?? 'external',
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

export async function loadOrCreateUserProfile(params: {
  uid: string;
  displayName: string;
  email: string;
}): Promise<UserProfile> {
  const path = `users/${params.uid}`;
  const ref = doc(db, 'users', params.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as Record<string, unknown>;
      return {
        ownerId: String(data.ownerId ?? params.uid),
        displayName: String(data.displayName ?? params.displayName),
        email: typeof data.email === 'string' ? data.email : params.email,
        roleTitle: typeof data.roleTitle === 'string' ? data.roleTitle : 'مدیرعامل (CEO)',
        researchInterests:
          typeof data.researchInterests === 'string' ? data.researchInterests : '',
        preferredLanguage: data.preferredLanguage === 'en' ? 'en' : 'fa',
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
      };
    }

    const payload = {
      ownerId: params.uid,
      displayName: clampStr(params.displayName || 'مدیرعامل', 120),
      email: clampStr(params.email, 200),
      roleTitle: 'مدیرعامل (CEO)',
      researchInterests: '',
      preferredLanguage: 'fa' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      ownerId: params.uid,
      displayName: payload.displayName,
      email: payload.email,
      roleTitle: payload.roleTitle,
      researchInterests: '',
      preferredLanguage: 'fa',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: {
    displayName: string;
    roleTitle: string;
    researchInterests: string;
    preferredLanguage: 'fa' | 'en';
  }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: clampStr(updates.displayName || 'مدیرعامل', 120),
      roleTitle: clampStr(updates.roleTitle, 120),
      researchInterests: clampStr(updates.researchInterests, 1500),
      preferredLanguage: updates.preferredLanguage,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchMissions(uid: string): Promise<Mission[]> {
  const path = 'missions';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => mapMissionDoc(d.id, d.data() as Record<string, unknown>));
    return items.sort((a, b) => (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createMissionRecord(
  uid: string,
  input: {
    title: string;
    agentId: AgentId;
    priority: MissionPriority;
    brief: string;
    regionOrScope: string;
    constraints: string;
    initialStatus: 'queued' | 'running';
  }
): Promise<Mission> {
  const id = makeDocId('mis');
  const path = `missions/${id}`;
  const payload = {
    ownerId: uid,
    title: clampStr(input.title, 200),
    agentId: input.agentId,
    priority: input.priority,
    brief: clampStr(input.brief, 4000),
    regionOrScope: clampStr(input.regionOrScope, 300),
    constraints: clampStr(input.constraints, 1000),
    status: input.initialStatus,
    externalActionStatus: 'blocked_awaiting_ceo' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'missions', id), payload);
    return {
      id,
      ownerId: uid,
      title: payload.title,
      agentId: payload.agentId,
      priority: payload.priority,
      brief: payload.brief,
      regionOrScope: payload.regionOrScope,
      constraints: payload.constraints,
      status: payload.status,
      findings: [],
      sources: [],
      comparisonRows: [],
      recommendedNextSteps: [],
      externalActionStatus: 'blocked_awaiting_ceo',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function markMissionRunning(missionId: string): Promise<void> {
  const path = `missions/${missionId}`;
  try {
    await updateDoc(doc(db, 'missions', missionId), {
      status: 'running',
      lastError: '',
      externalActionStatus: 'blocked_awaiting_ceo',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveMissionResult(
  missionId: string,
  result: {
    executiveSummary: string;
    findings: MissionFinding[];
    sources: GroundedSource[];
    comparisonRows: ComparisonRow[];
    recommendedNextSteps: string[];
    qcReport: QCReport;
    draft: CorrespondenceDraft;
  }
): Promise<void> {
  const path = `missions/${missionId}`;
  try {
    await updateDoc(doc(db, 'missions', missionId), {
      status: 'awaiting_approval',
      executiveSummary: clampStr(result.executiveSummary, 5000),
      findings: result.findings.slice(0, 25),
      sources: result.sources.slice(0, 30),
      comparisonRows: result.comparisonRows.slice(0, 15),
      recommendedNextSteps: result.recommendedNextSteps.slice(0, 12),
      qcReport: result.qcReport,
      draft: result.draft,
      lastError: '',
      externalActionStatus: 'blocked_awaiting_ceo',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveMissionFailure(missionId: string, errorMessage: string): Promise<void> {
  const path = `missions/${missionId}`;
  try {
    await updateDoc(doc(db, 'missions', missionId), {
      status: 'failed',
      lastError: clampStr(errorMessage, 1000),
      externalActionStatus: 'blocked_awaiting_ceo',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveMissionRevision(
  missionId: string,
  payload: {
    executiveSummary: string;
    draft: CorrespondenceDraft;
    ceoNote?: string;
  }
): Promise<void> {
  const path = `missions/${missionId}`;
  try {
    await updateDoc(doc(db, 'missions', missionId), {
      status: 'awaiting_approval',
      executiveSummary: clampStr(payload.executiveSummary, 5000),
      draft: payload.draft,
      lastError: '',
      externalActionStatus: 'blocked_awaiting_ceo',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveCeoDecision(
  missionId: string,
  decision: {
    status: 'approved' | 'revision_requested' | 'rejected';
    ceoNote: string;
    draft?: CorrespondenceDraft;
  }
): Promise<void> {
  const path = `missions/${missionId}`;
  const externalActionStatus: ExternalActionStatus =
    decision.status === 'approved'
      ? 'approved_ready_manual_send'
      : decision.status === 'rejected'
        ? 'cancelled'
        : 'blocked_awaiting_ceo';

  const body: Record<string, unknown> = {
    status: decision.status,
    ceoNote: clampStr(decision.ceoNote, 2000),
    externalActionStatus,
    updatedAt: serverTimestamp(),
  };
  if (decision.draft) {
    body.draft = decision.draft;
  }

  try {
    await updateDoc(doc(db, 'missions', missionId), body);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteMissionRecord(missionId: string): Promise<void> {
  const path = `missions/${missionId}`;
  try {
    await deleteDoc(doc(db, 'missions', missionId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchDocuments(uid: string): Promise<WorkspaceDocument[]> {
  const path = 'documents';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => mapDocumentDoc(d.id, d.data() as Record<string, unknown>));
    return items.sort((a, b) => (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createDocumentRecord(
  uid: string,
  input: {
    missionId?: string;
    title: string;
    docType: DocType;
    content: string;
    verificationStatus: 'verified' | 'unverified' | 'mixed';
    approvalStatus: 'draft' | 'approved' | 'rejected';
    sourceAgent: AgentId | 'external';
  }
): Promise<WorkspaceDocument> {
  const id = makeDocId('doc');
  const path = `documents/${id}`;
  const cleanMissionId = (input.missionId ?? '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const payload = {
    ownerId: uid,
    missionId: cleanMissionId,
    title: clampStr(input.title, 200),
    docType: input.docType,
    content: clampStr(input.content, 30000),
    verificationStatus: input.verificationStatus,
    approvalStatus: input.approvalStatus,
    sourceAgent: input.sourceAgent,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'documents', id), payload);
    return {
      id,
      ownerId: uid,
      missionId: cleanMissionId,
      title: payload.title,
      docType: payload.docType,
      content: payload.content,
      verificationStatus: payload.verificationStatus,
      approvalStatus: payload.approvalStatus,
      sourceAgent: payload.sourceAgent,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateDocumentStatus(
  docId: string,
  updates: {
    approvalStatus?: 'draft' | 'approved' | 'rejected';
    verificationStatus?: 'verified' | 'unverified' | 'mixed';
    title?: string;
    content?: string;
  }
): Promise<void> {
  const path = `documents/${docId}`;
  const body: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.approvalStatus) body.approvalStatus = updates.approvalStatus;
  if (updates.verificationStatus) body.verificationStatus = updates.verificationStatus;
  if (updates.title) body.title = clampStr(updates.title, 200);
  if (updates.content !== undefined) body.content = clampStr(updates.content, 30000);

  try {
    await updateDoc(doc(db, 'documents', docId), body);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteDocumentRecord(docId: string): Promise<void> {
  const path = `documents/${docId}`;
  try {
    await deleteDoc(doc(db, 'documents', docId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
