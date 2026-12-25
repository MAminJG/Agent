import { useState, useEffect, useMemo, useCallback } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  LayoutDashboard,
  ClipboardList,
  Users,
  ShieldCheck,
  FileText,
  UserCog,
  Plus,
  Search,
  Play,
  Menu,
  X,
  ArrowLeft,
  AlertTriangle,
} from 'lucide-react';
import { auth } from './lib/firebase';
import {
  createDocumentRecord,
  createMissionRecord,
  deleteDocumentRecord,
  deleteMissionRecord,
  fetchDocuments,
  fetchMissions,
  loadOrCreateUserProfile,
  markMissionRunning,
  saveCeoDecision,
  saveMissionFailure,
  saveMissionResult,
  saveMissionRevision,
  updateDocumentStatus,
  updateUserProfile,
} from './lib/firestoreRepo';
import { formatMissionMarkdown, formatPersianDate } from './lib/exportUtils';
import { AGENTS, AGENT_MAP, PRIORITY_LABELS, STATUS_LABELS } from './constants/agents';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthGate } from './components/AuthGate';
import { MissionModal } from './components/MissionModal';
import { MissionDetailView } from './components/MissionDetailView';
import { QualityLabView } from './components/QualityLabView';
import { DocumentsView } from './components/DocumentsView';
import { AgentsView } from './components/AgentsView';
import { ProfileView } from './components/ProfileView';
import type {
  AgentId,
  CorrespondenceDraft,
  DocType,
  Mission,
  MissionPriority,
  MissionStatus,
  UserProfile,
  WorkspaceDocument,
} from './types';

type NavView = 'dashboard' | 'missions' | 'agents' | 'qc' | 'documents' | 'profile';

const NAV_ITEMS: Array<{ id: NavView; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'پیشخوان مدیرعامل', icon: LayoutDashboard },
  { id: 'missions', label: 'مرکز مأموریت‌ها', icon: ClipboardList },
  { id: 'agents', label: 'کارمندان هوشمند', icon: Users },
  { id: 'qc', label: 'کنترل کیفیت مستقل', icon: ShieldCheck },
  { id: 'documents', label: 'اسناد و پیش‌نویس‌ها', icon: FileText },
  { id: 'profile', label: 'پروفایل مدیرعامل', icon: UserCog },
];

function HQWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [documents, setDocuments] = useState<WorkspaceDocument[]>([]);
  const [dataLoading, setDataLoading] = useState(false);

  const [view, setView] = useState<NavView>('dashboard');
  const [selectedMissionId, setSelectedMissionId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalDefaultAgent, setModalDefaultAgent] = useState<AgentId>('academic');
  const [creatingMission, setCreatingMission] = useState(false);
  const [executingIds, setExecutingIds] = useState<Record<string, boolean>>({});
  const [revisingId, setRevisingId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [agentFilter, setAgentFilter] = useState<'all' | AgentId>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | MissionStatus>('all');
  const [banner, setBanner] = useState<{ type: 'info' | 'error' | 'success'; text: string } | null>(
    null
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const refreshData = useCallback(async (currentUser: User) => {
    setDataLoading(true);
    try {
      const [loadedProfile, loadedMissions, loadedDocs] = await Promise.all([
        loadOrCreateUserProfile({
          uid: currentUser.uid,
          displayName: currentUser.displayName || 'مدیرعامل',
          email: currentUser.email || '',
        }),
        fetchMissions(currentUser.uid),
        fetchDocuments(currentUser.uid),
      ]);
      setProfile(loadedProfile);
      setMissions(loadedMissions);
      setDocuments(loadedDocs);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'خطا در دریافت داده‌ها از پایگاه داده.',
      });
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authReady && user) {
      void refreshData(user);
    } else if (authReady && !user) {
      setProfile(null);
      setMissions([]);
      setDocuments([]);
      setSelectedMissionId(null);
    }
  }, [authReady, user, refreshData]);

  const showBanner = useCallback((type: 'info' | 'error' | 'success', text: string) => {
    setBanner({ type, text });
    if (type !== 'error') {
      setTimeout(() => {
        setBanner((curr) => (curr?.text === text ? null : curr));
      }, 5000);
    }
  }, []);

  const executeMissionPipeline = useCallback(
    async (mission: Mission) => {
      setExecutingIds((prev) => ({ ...prev, [mission.id]: true }));
      setMissions((prev) =>
        prev.map((m) =>
          m.id === mission.id ? { ...m, status: 'running', lastError: '' } : m
        )
      );
      showBanner('info', `عامل «${AGENT_MAP[mission.agentId].name}» در حال تحقیق، تولید گزارش و کنترل کیفیت است...`);

      try {
        await markMissionRunning(mission.id);
        const resp = await fetch('/api/missions/run', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: mission.title,
            agentId: mission.agentId,
            brief: mission.brief,
            regionOrScope: mission.regionOrScope,
            constraints: mission.constraints,
            ceoInterests: profile?.researchInterests ?? '',
          }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data.error || 'اجرای مأموریت با خطا مواجه شد.');
        }

        await saveMissionResult(mission.id, data);
        setMissions((prev) =>
          prev.map((m) =>
            m.id === mission.id
              ? {
                  ...m,
                  status: 'awaiting_approval',
                  executiveSummary: data.executiveSummary,
                  findings: data.findings,
                  sources: data.sources,
                  comparisonRows: data.comparisonRows,
                  recommendedNextSteps: data.recommendedNextSteps,
                  qcReport: data.qcReport,
                  draft: data.draft,
                  lastError: '',
                  externalActionStatus: 'blocked_awaiting_ceo',
                  updatedAt: new Date(),
                }
              : m
          )
        );
        showBanner(
          'success',
          `مأموریت «${mission.title}» تکمیل و کنترل کیفیت شد و در کارتابل تأیید شما قرار گرفت.`
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : 'خطای نامشخص در اجرای مأموریت.';
        try {
          await saveMissionFailure(mission.id, message);
        } catch {
          // ignore secondary save failure
        }
        setMissions((prev) =>
          prev.map((m) =>
            m.id === mission.id
              ? { ...m, status: 'failed', lastError: message, updatedAt: new Date() }
              : m
          )
        );
        showBanner('error', message);
      } finally {
        setExecutingIds((prev) => {
          const next = { ...prev };
          delete next[mission.id];
          return next;
        });
      }
    },
    [profile?.researchInterests, showBanner]
  );

  async function handleCreateMission(payload: {
    title: string;
    agentId: AgentId;
    priority: MissionPriority;
    brief: string;
    regionOrScope: string;
    constraints: string;
    runNow: boolean;
  }) {
    if (!user) return;
    setCreatingMission(true);
    try {
      const created = await createMissionRecord(user.uid, {
        title: payload.title,
        agentId: payload.agentId,
        priority: payload.priority,
        brief: payload.brief,
        regionOrScope: payload.regionOrScope,
        constraints: payload.constraints,
        initialStatus: payload.runNow ? 'running' : 'queued',
      });
      setMissions((prev) => [created, ...prev]);
      setModalOpen(false);
      setSelectedMissionId(created.id);
      setView('missions');

      if (payload.runNow) {
        void executeMissionPipeline(created);
      } else {
        showBanner('success', `مأموریت «${created.title}» در صف اجرا ثبت شد.`);
      }
    } catch (err) {
      showBanner(
        'error',
        err instanceof Error ? err.message : 'ذخیره مأموریت در دیتابیس انجام نشد.'
      );
    } finally {
      setCreatingMission(false);
    }
  }

  async function handleReviseMission(mission: Mission, revisionNote: string) {
    setRevisingId(mission.id);
    try {
      const resp = await fetch('/api/missions/revise', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: mission.title,
          executiveSummary: mission.executiveSummary,
          draft: mission.draft,
          revisionNote,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'خطا در بازنگری گزارش.');
      }

      await saveMissionRevision(mission.id, {
        executiveSummary: data.executiveSummary,
        draft: data.draft,
        ceoNote: revisionNote,
      });

      setMissions((prev) =>
        prev.map((m) =>
          m.id === mission.id
            ? {
                ...m,
                status: 'awaiting_approval',
                executiveSummary: data.executiveSummary,
                draft: data.draft,
                updatedAt: new Date(),
              }
            : m
        )
      );
      showBanner('success', 'گزارش و پیش‌نویس بر اساس دستور بازنگری به‌روزرسانی شد.');
    } catch (err) {
      showBanner('error', err instanceof Error ? err.message : 'خطا در بازنگری هوشمند.');
    } finally {
      setRevisingId(null);
    }
  }

  async function handleCeoDecision(
    mission: Mission,
    decision: 'approved' | 'revision_requested' | 'rejected',
    ceoNote: string,
    draft?: CorrespondenceDraft
  ) {
    await saveCeoDecision(mission.id, { status: decision, ceoNote, draft });
    setMissions((prev) =>
      prev.map((m) =>
        m.id === mission.id
          ? {
              ...m,
              status: decision,
              ceoNote,
              draft: draft ?? m.draft,
              externalActionStatus:
                decision === 'approved'
                  ? 'approved_ready_manual_send'
                  : decision === 'rejected'
                    ? 'cancelled'
                    : 'blocked_awaiting_ceo',
              updatedAt: new Date(),
            }
          : m
      )
    );
  }

  async function handleSaveMissionToDocs(
    mission: Mission,
    kind: 'report' | 'correspondence_draft'
  ) {
    if (!user) return;
    const unverifiedCount = mission.qcReport?.unverifiedCount ?? 0;
    const verifiedCount = mission.qcReport?.verifiedCount ?? 0;
    const verificationStatus: 'verified' | 'unverified' | 'mixed' =
      verifiedCount > 0 && unverifiedCount === 0
        ? 'verified'
        : verifiedCount === 0
          ? 'unverified'
          : 'mixed';

    const content =
      kind === 'report'
        ? formatMissionMarkdown(mission)
        : `کانال: ${mission.draft?.channel ?? 'email'}\nگیرنده: ${mission.draft?.recipientHint ?? ''}\nموضوع: ${mission.draft?.subject ?? ''}\n\n${mission.draft?.body ?? ''}`;

    const created = await createDocumentRecord(user.uid, {
      missionId: mission.id,
      title:
        kind === 'report'
          ? `گزارش: ${mission.title}`
          : `پیش‌نویس: ${mission.draft?.subject || mission.title}`,
      docType: kind,
      content,
      verificationStatus,
      approvalStatus: mission.status === 'approved' ? 'approved' : 'draft',
      sourceAgent: mission.agentId,
    });
    setDocuments((prev) => [created, ...prev]);
    showBanner('success', 'در کتابخانه اسناد ذخیره شد.');
  }

  async function handleDeleteMission(missionId: string) {
    await deleteMissionRecord(missionId);
    setMissions((prev) => prev.filter((m) => m.id !== missionId));
    setSelectedMissionId(null);
    showBanner('success', 'مأموریت حذف شد.');
  }

  async function handleCreateDocument(payload: {
    title: string;
    docType: DocType;
    content: string;
    verificationStatus: 'verified' | 'unverified' | 'mixed';
  }) {
    if (!user) return;
    const created = await createDocumentRecord(user.uid, {
      ...payload,
      approvalStatus: 'draft',
      sourceAgent: payload.docType === 'qc_audit' ? 'qc' : 'external',
    });
    setDocuments((prev) => [created, ...prev]);
    showBanner('success', 'سند در کتابخانه ذخیره شد.');
  }

  async function handleApproveDocument(docId: string) {
    await updateDocumentStatus(docId, { approvalStatus: 'approved' });
    setDocuments((prev) =>
      prev.map((d) =>
        d.id === docId ? { ...d, approvalStatus: 'approved', updatedAt: new Date() } : d
      )
    );
    showBanner('success', 'سند تأیید نهایی شد.');
  }

  async function handleDeleteDocument(docId: string) {
    await deleteDocumentRecord(docId);
    setDocuments((prev) => prev.filter((d) => d.id !== docId));
    showBanner('success', 'سند حذف شد.');
  }

  async function handleSaveProfile(updates: {
    displayName: string;
    roleTitle: string;
    researchInterests: string;
    preferredLanguage: 'fa' | 'en';
  }) {
    if (!user) return;
    await updateUserProfile(user.uid, updates);
    setProfile((prev) => (prev ? { ...prev, ...updates, updatedAt: new Date() } : prev));
  }

  const filteredMissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return missions.filter((m) => {
      if (agentFilter !== 'all' && m.agentId !== agentFilter) return false;
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (
        q &&
        !m.title.toLowerCase().includes(q) &&
        !m.brief.toLowerCase().includes(q) &&
        !(m.regionOrScope ?? '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [missions, searchQuery, agentFilter, statusFilter]);

  const selectedMission = useMemo(
    () => missions.find((m) => m.id === selectedMissionId) ?? null,
    [missions, selectedMissionId]
  );

  const stats = useMemo(() => {
    const total = missions.length;
    const awaiting = missions.filter((m) => m.status === 'awaiting_approval').length;
    const approved = missions.filter((m) => m.status === 'approved').length;
    const unverifiedItems = missions.reduce(
      (sum, m) => sum + (m.qcReport?.unverifiedCount ?? 0),
      0
    );
    return { total, awaiting, approved, unverifiedItems };
  }, [missions]);

  const approvalQueue = useMemo(
    () => missions.filter((m) => m.status === 'awaiting_approval'),
    [missions]
  );

  function openNewMissionModal(agentId: AgentId = 'academic') {
    setModalDefaultAgent(agentId);
    setModalOpen(true);
  }

  function navigateTo(nextView: NavView) {
    setView(nextView);
    setSelectedMissionId(null);
    setMobileMenuOpen(false);
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F6F7F9] flex items-center justify-center">
        <p className="text-sm text-slate-500">در حال بارگذاری دفتر کار...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthGate />;
  }

  const currentNavLabel = selectedMission
    ? selectedMission.title
    : NAV_ITEMS.find((i) => i.id === view)?.label ?? 'پیشخوان مدیرعامل';

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-slate-900 flex">
      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Persistent RTL Sidebar (Right) */}
      <aside
        className={`fixed inset-y-0 right-0 z-50 w-64 bg-white border-l border-slate-200 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 shrink-0 ${
          mobileMenuOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between">
          <span className="text-sm font-bold text-slate-900 whitespace-nowrap truncate">
            دفتر کار هوشمند مدیرعامل
          </span>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md cursor-pointer"
            aria-label="بستن منو"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = view === item.id && !selectedMission;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200">
          <div className="text-xs font-semibold text-slate-900 truncate">
            {profile?.displayName || user.displayName || 'مدیرعامل'}
          </div>
          <div className="text-[11px] text-slate-500 truncate mt-0.5">
            {profile?.roleTitle || 'مدیرعامل (CEO)'}
          </div>
          <div className="text-[11px] text-slate-400 truncate mt-2 font-mono">
            {documents.length} سند · {missions.length} مأموریت
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -mr-2 text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
              aria-label="باز کردن منو"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-500 min-w-0">
              <span className="hidden sm:inline whitespace-nowrap">مرکز عملیات</span>
              <span className="hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="text-sm font-bold text-slate-900 truncate">
                {currentNavLabel}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openNewMissionModal('academic')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            مأموریت جدید
          </button>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 py-6 space-y-6">
          {banner && (
            <div
              className={`rounded-lg px-4 py-3 text-xs flex items-center justify-between gap-3 border ${
                banner.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-800'
                  : banner.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-blue-50 border-blue-200 text-blue-900'
              }`}
            >
              <span className="leading-relaxed">{banner.text}</span>
              <button
                type="button"
                onClick={() => setBanner(null)}
                className="text-current opacity-70 hover:opacity-100 cursor-pointer shrink-0"
                aria-label="بستن پیام"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {dataLoading ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse"
                  />
                ))}
              </div>
              <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
            </div>
          ) : selectedMission ? (
            <MissionDetailView
              mission={selectedMission}
              isExecuting={Boolean(executingIds[selectedMission.id])}
              isRevising={revisingId === selectedMission.id}
              onBack={() => setSelectedMissionId(null)}
              onRunMission={executeMissionPipeline}
              onReviseMission={handleReviseMission}
              onCeoDecision={handleCeoDecision}
              onSaveToDocuments={handleSaveMissionToDocs}
              onDelete={handleDeleteMission}
            />
          ) : view === 'dashboard' ? (
            <div className="space-y-6">
              {/* Executive KPI Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs text-slate-500 mb-2">کل مأموریت‌ها</div>
                  <div className="text-2xl font-bold text-slate-900 tabular-nums">
                    {stats.total}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs text-slate-500 mb-2">منتظر تأیید مدیرعامل</div>
                  <div className="text-2xl font-bold text-amber-700 tabular-nums">
                    {stats.awaiting}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs text-slate-500 mb-2">تأیید نهایی شده</div>
                  <div className="text-2xl font-bold text-emerald-700 tabular-nums">
                    {stats.approved}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="text-xs text-slate-500 mb-2">یافته‌های UNVERIFIED</div>
                  <div className="text-2xl font-bold text-slate-900 tabular-nums">
                    {stats.unverifiedItems}
                  </div>
                </div>
              </div>

              {/* Pilot Onboarding when no missions exist */}
              {missions.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                  <div className="max-w-2xl">
                    <p className="text-xs font-medium text-blue-700 mb-2">
                      گام اول · راه‌اندازی و آزمایش عامل اول
                    </p>
                    <h2 className="text-xl font-bold text-slate-900 mb-2">
                      اولین مأموریت واقعی را با عامل «پژوهش آکادمیک» اجرا کنید
                    </h2>
                    <p className="text-sm text-slate-600 leading-[1.85]">
                      با یک کلیک می‌توانید یک مأموریت آماده برای جست‌وجوی فرصت‌های دکتری دارای فاند،
                      مقایسه دانشگاه‌ها، ممیزی خودکار منابع توسط عامل کنترل کیفیت (با برچسب‌گذاری{' '}
                      <span className="font-mono text-amber-800 font-semibold">UNVERIFIED</span>) و
                      تولید پیش‌نویس ایمیل رسمی را اجرا و بررسی کنید.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openNewMissionModal('academic')}
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Play className="w-4 h-4" />
                    تعریف اولین مأموریت دکتری
                  </button>
                </div>
              ) : (
                <>
                  {/* Approval Queue */}
                  {approvalQueue.length > 0 && (
                    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                      <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                        <h2 className="text-sm font-bold text-slate-900">
                          کارتابل تأیید مدیرعامل ({approvalQueue.length})
                        </h2>
                        <span className="text-xs text-slate-500">
                          هیچ اقدامی بدون تأیید شما ارسال نمی‌شود
                        </span>
                      </div>
                      <div className="divide-y divide-slate-100">
                        {approvalQueue.map((mission) => (
                          <div
                            key={mission.id}
                            className="px-6 py-4 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                                <span>{AGENT_MAP[mission.agentId].name}</span>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums text-emerald-700 font-medium">
                                  تأییدشده: {mission.qcReport?.verifiedCount ?? 0}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums text-amber-800 font-medium">
                                  UNVERIFIED: {mission.qcReport?.unverifiedCount ?? 0}
                                </span>
                              </div>
                              <div className="text-sm font-semibold text-slate-900 truncate">
                                {mission.title}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => setSelectedMissionId(mission.id)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-900 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              بررسی و تصمیم‌گیری
                              <ArrowLeft className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Recent Missions Table */}
                  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                      <h2 className="text-sm font-bold text-slate-900">آخرین مأموریت‌ها</h2>
                      <button
                        type="button"
                        onClick={() => navigateTo('missions')}
                        className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                      >
                        مشاهده همه
                      </button>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-right border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                            <th className="py-3 px-5 whitespace-nowrap">عنوان مأموریت</th>
                            <th className="py-3 px-4 whitespace-nowrap">عامل مسئول</th>
                            <th className="py-3 px-4 whitespace-nowrap">وضعیت</th>
                            <th className="py-3 px-4 whitespace-nowrap">کنترل کیفیت</th>
                            <th className="py-3 px-4 whitespace-nowrap">به‌روزرسانی</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs">
                          {missions.slice(0, 6).map((mission) => (
                            <tr
                              key={mission.id}
                              onClick={() => setSelectedMissionId(mission.id)}
                              className="hover:bg-slate-50 transition-colors cursor-pointer"
                            >
                              <td className="py-3.5 px-5 font-semibold text-slate-900">
                                {mission.title}
                              </td>
                              <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                                {AGENT_MAP[mission.agentId].name}
                              </td>
                              <td
                                className={`py-3.5 px-4 font-semibold whitespace-nowrap ${STATUS_LABELS[mission.status].className}`}
                              >
                                {STATUS_LABELS[mission.status].label}
                              </td>
                              <td className="py-3.5 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                                {mission.qcReport ? (
                                  <span>
                                    {mission.qcReport.verifiedCount} تأیید ·{' '}
                                    <span className="text-amber-800">
                                      {mission.qcReport.unverifiedCount} UNVERIFIED
                                    </span>
                                  </span>
                                ) : (
                                  '—'
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-slate-500 tabular-nums whitespace-nowrap">
                                {formatPersianDate(mission.updatedAt)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}

              {/* Quick Agent Launch Strip */}
              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-bold text-slate-900">
                    دسترسی سریع به ۵ کارمند هوشمند
                  </h2>
                  <button
                    type="button"
                    onClick={() => navigateTo('agents')}
                    className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                  >
                    مدیریت Agentها
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  {AGENTS.map((agent) => (
                    <button
                      key={agent.id}
                      type="button"
                      onClick={() => openNewMissionModal(agent.id)}
                      className="text-right p-4 border border-slate-200 rounded-lg hover:border-blue-500 hover:bg-blue-50/40 transition-colors cursor-pointer"
                    >
                      <div className="text-xs font-bold text-slate-900 truncate">{agent.name}</div>
                      <div className="text-[11px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                        {agent.role}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : view === 'missions' ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[240px] max-w-md">
                  <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="جست‌وجو در عنوان، شرح یا بازار هدف..."
                    className="w-full pr-9 pl-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={agentFilter}
                    onChange={(e) => setAgentFilter(e.target.value as 'all' | AgentId)}
                    className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                  >
                    <option value="all">همه Agentها</option>
                    {AGENTS.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as 'all' | MissionStatus)}
                    className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg"
                  >
                    <option value="all">همه وضعیت‌ها</option>
                    {(Object.keys(STATUS_LABELS) as MissionStatus[]).map((st) => (
                      <option key={st} value={st}>
                        {STATUS_LABELS[st].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                {filteredMissions.length === 0 ? (
                  <div className="p-12 text-center">
                    <AlertTriangle className="w-7 h-7 text-slate-300 mx-auto mb-2.5" />
                    <p className="text-sm font-semibold text-slate-900 mb-1">
                      مأموریتی با این فیلتر پیدا نشد
                    </p>
                    <p className="text-xs text-slate-500 mb-4">
                      می‌توانید فیلترها را پاک کنید یا یک مأموریت جدید برای یکی از Agentها ثبت کنید.
                    </p>
                    <button
                      type="button"
                      onClick={() => openNewMissionModal('academic')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      تعریف مأموریت جدید
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-right border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                          <th className="py-3 px-5 whitespace-nowrap">عنوان مأموریت</th>
                          <th className="py-3 px-4 whitespace-nowrap">عامل مسئول</th>
                          <th className="py-3 px-4 whitespace-nowrap">اولویت</th>
                          <th className="py-3 px-4 whitespace-nowrap">وضعیت</th>
                          <th className="py-3 px-4 whitespace-nowrap">نتیجه QC</th>
                          <th className="py-3 px-4 whitespace-nowrap">تاریخ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs">
                        {filteredMissions.map((mission) => (
                          <tr
                            key={mission.id}
                            onClick={() => setSelectedMissionId(mission.id)}
                            className="hover:bg-slate-50 transition-colors cursor-pointer"
                          >
                            <td className="py-3.5 px-5 font-semibold text-slate-900">
                              {mission.title}
                            </td>
                            <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                              {AGENT_MAP[mission.agentId].name}
                            </td>
                            <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                              {PRIORITY_LABELS[mission.priority]}
                            </td>
                            <td
                              className={`py-3.5 px-4 font-semibold whitespace-nowrap ${STATUS_LABELS[mission.status].className}`}
                            >
                              {STATUS_LABELS[mission.status].label}
                            </td>
                            <td className="py-3.5 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                              {mission.qcReport ? (
                                <span>
                                  {mission.qcReport.verifiedCount} تأیید ·{' '}
                                  <span className="text-amber-800">
                                    {mission.qcReport.unverifiedCount} UNVERIFIED
                                  </span>
                                </span>
                              ) : (
                                '—'
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-slate-500 tabular-nums whitespace-nowrap">
                              {formatPersianDate(mission.updatedAt)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : view === 'agents' ? (
            <AgentsView
              missions={missions}
              onStartMissionForAgent={(agentId) => openNewMissionModal(agentId)}
            />
          ) : view === 'qc' ? (
            <QualityLabView
              onSaveAuditDocument={async (payload) => {
                await handleCreateDocument({
                  title: payload.title,
                  docType: 'qc_audit',
                  content: payload.content,
                  verificationStatus: payload.verificationStatus,
                });
              }}
            />
          ) : view === 'documents' ? (
            <DocumentsView
              documents={documents}
              onCreateDocument={handleCreateDocument}
              onApproveDocument={handleApproveDocument}
              onDeleteDocument={handleDeleteDocument}
            />
          ) : profile ? (
            <ProfileView
              profile={profile}
              onSaveProfile={handleSaveProfile}
              onSignOut={async () => {
                await signOut(auth);
              }}
            />
          ) : null}
        </main>
      </div>

      <MissionModal
        isOpen={modalOpen}
        defaultAgentId={modalDefaultAgent}
        submitting={creatingMission}
        onClose={() => setModalOpen(false)}
        onSubmit={handleCreateMission}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <HQWorkspace />
    </ErrorBoundary>
  );
}
