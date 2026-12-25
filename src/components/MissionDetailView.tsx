import { useState, useEffect } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Copy,
  Check,
  Download,
  Play,
  RotateCcw,
  Trash2,
  FilePlus2,
  ShieldAlert,
  XCircle,
  Lock,
} from 'lucide-react';
import { AGENT_MAP, CHANNEL_LABELS, PRIORITY_LABELS, STATUS_LABELS } from '../constants/agents';
import { downloadTextFile, formatMissionMarkdown, formatPersianDate } from '../lib/exportUtils';
import type { CorrespondenceDraft, Mission } from '../types';

interface MissionDetailViewProps {
  mission: Mission;
  isExecuting: boolean;
  isRevising: boolean;
  onBack: () => void;
  onRunMission: (mission: Mission) => Promise<void>;
  onReviseMission: (mission: Mission, revisionNote: string) => Promise<void>;
  onCeoDecision: (
    mission: Mission,
    decision: 'approved' | 'revision_requested' | 'rejected',
    ceoNote: string,
    draft?: CorrespondenceDraft
  ) => Promise<void>;
  onSaveToDocuments: (
    mission: Mission,
    kind: 'report' | 'correspondence_draft'
  ) => Promise<void>;
  onDelete: (missionId: string) => Promise<void>;
}

type DetailTab = 'overview' | 'comparison' | 'qc' | 'draft';

export function MissionDetailView({
  mission,
  isExecuting,
  isRevising,
  onBack,
  onRunMission,
  onReviseMission,
  onCeoDecision,
  onSaveToDocuments,
  onDelete,
}: MissionDetailViewProps) {
  const [tab, setTab] = useState<DetailTab>('overview');
  const [ceoNote, setCeoNote] = useState(mission.ceoNote ?? '');
  const [draftSubject, setDraftSubject] = useState(mission.draft?.subject ?? '');
  const [draftRecipient, setDraftRecipient] = useState(mission.draft?.recipientHint ?? '');
  const [draftBody, setDraftBody] = useState(mission.draft?.body ?? '');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    setCeoNote(mission.ceoNote ?? '');
    setDraftSubject(mission.draft?.subject ?? '');
    setDraftRecipient(mission.draft?.recipientHint ?? '');
    setDraftBody(mission.draft?.body ?? '');
    setFeedback('');
    setConfirmDelete(false);
  }, [mission.id, mission.ceoNote, mission.draft]);

  const agent = AGENT_MAP[mission.agentId];
  const statusMeta = STATUS_LABELS[mission.status];
  const isTerminal = mission.status === 'approved' || mission.status === 'rejected';
  const findings = mission.findings ?? [];
  const sources = mission.sources ?? [];
  const comparisonRows = mission.comparisonRows ?? [];
  const nextSteps = mission.recommendedNextSteps ?? [];
  const verifiedCount = findings.filter((f) => f.verificationStatus === 'VERIFIED').length;
  const unverifiedCount = findings.filter((f) => f.verificationStatus === 'UNVERIFIED').length;

  function copyText(text: string, key: string) {
    void navigator.clipboard.writeText(text).then(() => {
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 1800);
    });
  }

  function currentEditedDraft(): CorrespondenceDraft {
    return {
      channel: mission.draft?.channel ?? 'email',
      recipientHint: draftRecipient.trim(),
      subject: draftSubject.trim(),
      body: draftBody,
    };
  }

  async function handleDecision(decision: 'approved' | 'revision_requested' | 'rejected') {
    setActionBusy(true);
    setFeedback('');
    try {
      await onCeoDecision(mission, decision, ceoNote.trim(), currentEditedDraft());
      setFeedback(
        decision === 'approved'
          ? 'تأیید نهایی مدیرعامل ثبت شد. پیش‌نویس آماده ارسال دستی توسط شماست.'
          : decision === 'rejected'
            ? 'مأموریت رد و ارسال خارجی لغو شد.'
            : 'درخواست بازنگری ثبت شد.'
      );
    } finally {
      setActionBusy(false);
    }
  }

  async function handleAutoRevise() {
    if (ceoNote.trim().length < 3) {
      setFeedback('ابتدا دستور اصلاح یا بازنگری را در کادر «یادداشت مدیرعامل» بنویسید.');
      return;
    }
    setFeedback('');
    await onReviseMission(mission, ceoNote.trim());
    setFeedback('گزارش و پیش‌نویس بر اساس دستور شما بازنگری شد.');
  }

  async function handleArchive(kind: 'report' | 'correspondence_draft') {
    setActionBusy(true);
    setFeedback('');
    try {
      await onSaveToDocuments(mission, kind);
      setFeedback(
        kind === 'report'
          ? 'گزارش کامل در کتابخانه اسناد ذخیره شد.'
          : 'پیش‌نویس مکاتبه در کتابخانه اسناد ذخیره شد.'
      );
    } finally {
      setActionBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Back & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer whitespace-nowrap"
        >
          <ArrowRight className="w-4 h-4" />
          بازگشت به فهرست مأموریت‌ها
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => downloadTextFile(`mission-${mission.id}.md`, formatMissionMarkdown(mission))}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            خروجی Markdown
          </button>

          {!isTerminal && (
            <button
              type="button"
              onClick={() => void onRunMission(mission)}
              disabled={isExecuting || isRevising}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              {isExecuting
                ? 'در حال تحقیق و کنترل کیفیت...'
                : mission.executiveSummary
                  ? 'اجرای مجدد با جست‌وجوی تازه'
                  : 'اجرای خودکار مأموریت'}
            </button>
          )}

          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-white border border-slate-200 rounded-lg hover:bg-red-50 hover:border-red-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              حذف
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void onDelete(mission.id)}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-red-700 rounded-lg hover:bg-red-800 cursor-pointer whitespace-nowrap"
              >
                تأیید حذف
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer whitespace-nowrap"
              >
                انصراف
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mission Header Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 mb-2">
          <span className="font-medium text-slate-700">{agent.name}</span>
          <span aria-hidden="true">·</span>
          <span>اولویت {PRIORITY_LABELS[mission.priority]}</span>
          <span aria-hidden="true">·</span>
          <span className={`font-semibold ${statusMeta.className}`}>{statusMeta.label}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{formatPersianDate(mission.updatedAt)}</span>
        </div>

        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 leading-snug mb-3">
          {mission.title}
        </h1>

        <p className="text-sm text-slate-600 leading-[1.85] max-w-4xl mb-4">{mission.brief}</p>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-4 border-t border-slate-100 text-xs text-slate-500">
          {mission.regionOrScope && (
            <span>
              <strong className="font-semibold text-slate-700">محدوده هدف:</strong>{' '}
              {mission.regionOrScope}
            </span>
          )}
          {mission.constraints && (
            <span>
              <strong className="font-semibold text-slate-700">معیارها:</strong>{' '}
              {mission.constraints}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
            <Lock className="w-3.5 h-3.5 text-amber-700" />
            {mission.externalActionStatus === 'approved_ready_manual_send'
              ? 'تأیید‌شده توسط مدیرعامل (آماده ارسال دستی)'
              : mission.externalActionStatus === 'cancelled'
                ? 'ارسال خارجی لغو شده است'
                : 'ارسال خارجی تا تأیید صریح مدیرعامل مسدود است'}
          </span>
        </div>

        {mission.lastError && (
          <div className="mt-4 bg-red-50 border border-red-200 rounded-lg px-4 py-3 flex items-start gap-2.5 text-xs text-red-800">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{mission.lastError}</span>
          </div>
        )}

        {(isExecuting || mission.status === 'running') && (
          <div className="mt-4 bg-blue-50 border border-blue-200 rounded-lg px-4 py-3 text-xs text-blue-900 leading-relaxed">
            <strong>چرخه خودکار در حال اجراست:</strong> مرحله ۱ (جست‌وجوی زنده وب) ← مرحله ۲ (ساختاردهی
            گزارش و پیش‌نویس) ← مرحله ۳ (ممیزی مستقل کنترل کیفیت و علامت‌گذاری UNVERIFIED). لطفاً چند
            ثانیه صبر کنید.
          </div>
        )}
      </div>

      {/* Segmented Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
        {(
          [
            { id: 'overview', label: `خلاصه و یافته‌ها (${findings.length})` },
            { id: 'comparison', label: `ماتریس مقایسه (${comparisonRows.length})` },
            { id: 'qc', label: `کنترل کیفیت و منابع (${sources.length})` },
            { id: 'draft', label: 'پیش‌نویس و تأیید مدیرعامل' },
          ] as Array<{ id: DetailTab; label: string }>
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
              tab === item.id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === 'overview' && (
        <div className="space-y-6">
          {!mission.executiveSummary && findings.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
              <p className="text-sm font-semibold text-slate-900 mb-2">
                این مأموریت هنوز اجرا نشده است
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed mb-5">
                با کلیک روی دکمه زیر، عامل «{agent.name}» جست‌وجوی وب واقعی انجام می‌دهد، گزارش
                ساختاریافته تهیه می‌کند و نتیجه را برای ممیزی به کنترل کیفیت می‌سپارد.
              </p>
              <button
                type="button"
                onClick={() => void onRunMission(mission)}
                disabled={isExecuting}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-60 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                {isExecuting ? 'در حال اجرا...' : 'اجرای خودکار مأموریت'}
              </button>
            </div>
          ) : (
            <>
              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-100 mb-4">
                  <h2 className="text-sm font-bold text-slate-900">خلاصه مدیریتی</h2>
                  <div className="flex items-center gap-3 text-xs tabular-nums">
                    <span className="text-emerald-700 font-medium">
                      تأییدشده: {verifiedCount}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="text-amber-800 font-medium">
                      UNVERIFIED: {unverifiedCount}
                    </span>
                  </div>
                </div>
                <p className="text-sm text-slate-700 leading-[1.9] whitespace-pre-line">
                  {mission.executiveSummary}
                </p>

                {nextSteps.length > 0 && (
                  <div className="mt-5 pt-4 border-t border-slate-100">
                    <h3 className="text-xs font-bold text-slate-900 mb-2.5">
                      اقدامات پیشنهادی بعدی برای مدیرعامل
                    </h3>
                    <ol className="space-y-1.5 text-xs text-slate-700 list-decimal list-inside leading-relaxed">
                      {nextSteps.map((step, idx) => (
                        <li key={idx}>{step}</li>
                      ))}
                    </ol>
                  </div>
                )}

                <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void handleArchive('report')}
                    disabled={actionBusy}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    <FilePlus2 className="w-3.5 h-3.5" />
                    ذخیره در کتابخانه اسناد
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(formatMissionMarkdown(mission), `md-${mission.id}`)
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    {copiedId === `md-${mission.id}` ? (
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedId === `md-${mission.id}`
                      ? 'کپی شد'
                      : 'کپی گزارش برای ChatGPT / یادداشت'}
                  </button>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900">یافته‌ها و فرصت‌های شناسایی‌شده</h2>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {findings.length} مورد
                  </span>
                </div>
                <div className="divide-y divide-slate-200">
                  {findings.map((finding, idx) => {
                    const isVerified = finding.verificationStatus === 'VERIFIED';
                    return (
                      <div key={idx} className="p-6">
                        <div className="flex flex-wrap items-start justify-between gap-3 mb-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                              <span className="font-medium text-slate-700">
                                {finding.organization}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{finding.deadlineOrBudget}</span>
                            </div>
                            <h3 className="text-base font-bold text-slate-900">{finding.title}</h3>
                          </div>

                          <span
                            className={`inline-flex items-center gap-1.5 text-xs font-mono font-semibold whitespace-nowrap shrink-0 ${
                              isVerified ? 'text-emerald-700' : 'text-amber-800'
                            }`}
                          >
                            {isVerified ? (
                              <CheckCircle2 className="w-4 h-4" />
                            ) : (
                              <AlertTriangle className="w-4 h-4" />
                            )}
                            {isVerified ? 'VERIFIED' : 'UNVERIFIED'}
                          </span>
                        </div>

                        {finding.fitSummary && (
                          <p className="text-xs font-medium text-slate-800 mb-2">
                            تناسب: {finding.fitSummary}
                          </p>
                        )}
                        <p className="text-sm text-slate-600 leading-[1.8] mb-3">
                          {finding.details}
                        </p>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 text-xs">
                          <span className="text-slate-500 leading-relaxed">
                            <strong className="font-medium text-slate-700">یادداشت QC:</strong>{' '}
                            {finding.verificationNote}
                          </span>
                          {finding.sourceUrl ? (
                            <a
                              href={finding.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0"
                            >
                              <span>{finding.sourceTitle || 'مشاهده منبع رسمی'}</span>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          ) : (
                            <span className="text-amber-800 font-mono text-[11px]">
                              بدون لینک مستقیم
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'comparison' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-sm font-bold text-slate-900">ماتریس مقایسه گزینه‌ها</h2>
          </div>
          {comparisonRows.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              هنوز ردیف مقایسه‌ای برای این مأموریت تولید نشده است.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4 whitespace-nowrap">مورد</th>
                    <th className="py-3 px-4 whitespace-nowrap">سازمان / دانشگاه</th>
                    <th className="py-3 px-4 whitespace-nowrap">نقطه قوت کلیدی</th>
                    <th className="py-3 px-4 whitespace-nowrap">ریسک / محدودیت</th>
                    <th className="py-3 px-4 whitespace-nowrap">ددلاین / هزینه</th>
                    <th className="py-3 px-4 whitespace-nowrap">راستی‌آزمایی</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                  {comparisonRows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4 font-semibold text-slate-900">{row.item}</td>
                      <td className="py-3.5 px-4">{row.organization}</td>
                      <td className="py-3.5 px-4 leading-relaxed">{row.keyStrength}</td>
                      <td className="py-3.5 px-4 leading-relaxed text-slate-600">{row.keyRisk}</td>
                      <td className="py-3.5 px-4 tabular-nums whitespace-nowrap">
                        {row.deadlineOrCost}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 font-mono font-semibold ${
                            row.verificationStatus === 'VERIFIED'
                              ? 'text-emerald-700'
                              : 'text-amber-800'
                          }`}
                        >
                          {row.verificationStatus === 'VERIFIED' ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <AlertTriangle className="w-3.5 h-3.5" />
                          )}
                          {row.verificationStatus}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'qc' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100 mb-4">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-slate-700" />
                <h2 className="text-sm font-bold text-slate-900">
                  گزارش مستقل عامل کنترل کیفیت (Quality Control)
                </h2>
              </div>
              {mission.qcReport && (
                <span
                  className={`text-xs font-semibold ${
                    mission.qcReport.overallStatus === 'approved_for_ceo'
                      ? 'text-emerald-700'
                      : mission.qcReport.overallStatus === 'flagged'
                        ? 'text-red-700'
                        : 'text-amber-800'
                  }`}
                >
                  {mission.qcReport.overallStatus === 'approved_for_ceo'
                    ? 'قابل ارائه برای تأیید مدیرعامل'
                    : mission.qcReport.overallStatus === 'flagged'
                      ? 'هشدار جدی — نیازمند بررسی دستی'
                      : 'نیازمند بررسی موارد UNVERIFIED'}
                </span>
              )}
            </div>

            {!mission.qcReport ? (
              <p className="text-xs text-slate-500">
                گزارش کنترل کیفیت پس از اجرای مأموریت به‌صورت خودکار اینجا ثبت می‌شود.
              </p>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-5 mb-5 border-b border-slate-100">
                  <div>
                    <div className="text-xs text-slate-500 mb-1">یافته‌های تأییدشده</div>
                    <div className="text-2xl font-bold text-emerald-700 tabular-nums">
                      {mission.qcReport.verifiedCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500 mb-1">موارد UNVERIFIED</div>
                    <div className="text-2xl font-bold text-amber-800 tabular-nums">
                      {mission.qcReport.unverifiedCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500 mb-1">منابع مستقیم وب</div>
                    <div className="text-2xl font-bold text-slate-900 tabular-nums">
                      {sources.length}
                    </div>
                  </div>
                </div>

                <p className="text-sm text-slate-700 leading-[1.85] mb-4">
                  {mission.qcReport.summary}
                </p>

                {mission.qcReport.issues.length > 0 && (
                  <div className="bg-amber-50/70 border border-amber-200 rounded-lg p-4">
                    <h3 className="text-xs font-bold text-amber-900 mb-2">
                      موارد نیازمند دقت و بازبینی مدیرعامل
                    </h3>
                    <ul className="space-y-1.5 text-xs text-amber-900 list-disc list-inside leading-relaxed">
                      {mission.qcReport.issues.map((issue, idx) => (
                        <li key={idx}>{issue}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-sm font-bold text-slate-900">
                منابع مستقیم استخراج‌شده از جست‌وجوی Google Search
              </h2>
            </div>
            {sources.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                هنوز لینک مستقیم وب ثبت نشده است. در چنین حالتی تمام ادعاها به‌صورت خودکار UNVERIFIED
                علامت‌گذاری می‌شوند.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {sources.map((src, idx) => (
                  <div
                    key={idx}
                    className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-slate-900 truncate">
                        {src.title}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 truncate mt-0.5" dir="ltr">
                        {src.url}
                      </div>
                    </div>
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0"
                    >
                      باز کردن
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'draft' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-bold text-slate-900">پیش‌نویس مکاتبه پیشنهادی</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  کانال: {CHANNEL_LABELS[mission.draft?.channel ?? 'email']} · این متن صرفاً پیش‌نویس
                  است و هیچ ارسالی به‌صورت خودکار انجام نمی‌شود.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    copyText(
                      `Subject: ${draftSubject}\nTo: ${draftRecipient}\n\n${draftBody}`,
                      `draft-${mission.id}`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                >
                  {copiedId === `draft-${mission.id}` ? (
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedId === `draft-${mission.id}` ? 'کپی شد' : 'کپی پیش‌نویس'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleArchive('correspondence_draft')}
                  disabled={actionBusy || !draftBody.trim()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <FilePlus2 className="w-3.5 h-3.5" />
                  آرشیو در اسناد
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                گیرنده پیشنهادی
              </label>
              <input
                type="text"
                value={draftRecipient}
                disabled={isTerminal}
                onChange={(e) => setDraftRecipient(e.target.value)}
                dir="auto"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">موضوع</label>
              <input
                type="text"
                value={draftSubject}
                disabled={isTerminal}
                onChange={(e) => setDraftSubject(e.target.value)}
                dir="auto"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">متن پیش‌نویس</label>
              <textarea
                rows={12}
                value={draftBody}
                disabled={isTerminal}
                onChange={(e) => setDraftBody(e.target.value)}
                dir="auto"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg leading-relaxed disabled:bg-slate-50"
              />
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 pb-3 border-b border-slate-100">
              کارتابل تصمیم و تأیید مدیرعامل
            </h2>

            <div className="text-xs text-slate-600 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-3.5">
              وضعیت فعلی:{' '}
              <strong className={statusMeta.className}>{statusMeta.label}</strong>
              <br />
              کنترل ارسال خارجی:{' '}
              <strong className="text-slate-900">
                {mission.externalActionStatus === 'approved_ready_manual_send'
                  ? 'تأیید‌شده برای ارسال دستی'
                  : mission.externalActionStatus === 'cancelled'
                    ? 'لغو‌شده'
                    : 'مسدود (بدون مجوز ارسال)'}
              </strong>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                یادداشت مدیرعامل یا دستور بازنگری
              </label>
              <textarea
                rows={4}
                value={ceoNote}
                disabled={isTerminal}
                onChange={(e) => setCeoNote(e.target.value)}
                placeholder="مثال: لحن ایمیل را کوتاه‌تر کن و تمرکز را روی تجربه سیستم‌های چندعاملی بگذار..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg leading-relaxed disabled:bg-slate-50"
              />
            </div>

            {feedback && (
              <p className="text-xs text-slate-800 bg-blue-50 border border-blue-200 rounded-lg px-3.5 py-2.5 leading-relaxed">
                {feedback}
              </p>
            )}

            {isTerminal ? (
              <p className="text-xs text-slate-500 leading-relaxed pt-2">
                این مأموریت در وضعیت نهایی ({statusMeta.label}) قفل شده است تا سابقه تصمیمات
                مدیریتی حفظ شود.
              </p>
            ) : (
              <div className="space-y-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => void handleDecision('approved')}
                  disabled={actionBusy || isRevising || !mission.executiveSummary}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  تأیید نهایی مدیرعامل (آماده ارسال دستی)
                </button>

                <button
                  type="button"
                  onClick={() => void handleAutoRevise()}
                  disabled={actionBusy || isRevising || !mission.executiveSummary}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-blue-800 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  {isRevising
                    ? 'در حال بازنگری هوشمند...'
                    : 'بازنگری خودکار گزارش و پیش‌نویس طبق یادداشت'}
                </button>

                <button
                  type="button"
                  onClick={() => void handleDecision('rejected')}
                  disabled={actionBusy || isRevising}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-red-700 bg-white border border-slate-300 rounded-lg hover:bg-red-50 hover:border-red-200 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <XCircle className="w-4 h-4" />
                  رد مأموریت و لغو اقدام
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
