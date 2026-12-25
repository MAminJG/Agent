import type { Mission } from '../types';
import { AGENT_MAP, STATUS_LABELS } from '../constants/agents';

export function formatMissionMarkdown(mission: Mission): string {
  const agent = AGENT_MAP[mission.agentId];
  const lines: string[] = [
    `# ${mission.title}`,
    '',
    `- **عامل اجراکننده:** ${agent.name} (${agent.englishName})`,
    `- **وضعیت:** ${STATUS_LABELS[mission.status].label}`,
    `- **محدوده هدف:** ${mission.regionOrScope || 'مشخص نشده'}`,
    `- **محدودیت‌ها:** ${mission.constraints || 'مشخص نشده'}`,
    `- **وضعیت اقدام خارجی:** ${
      mission.externalActionStatus === 'approved_ready_manual_send'
        ? 'تأیید‌شده توسط مدیرعامل (آماده ارسال دستی)'
        : 'مسدود تا تأیید صریح مدیرعامل'
    }`,
    '',
    '## شرح مأموریت',
    mission.brief,
    '',
  ];

  if (mission.executiveSummary) {
    lines.push('## خلاصه مدیریتی', mission.executiveSummary, '');
  }

  if (mission.findings && mission.findings.length > 0) {
    lines.push('## یافته‌های مستند');
    mission.findings.forEach((f, idx) => {
      lines.push(
        `### ${idx + 1}. ${f.title} [${f.verificationStatus}]`,
        `- سازمان / دانشگاه: ${f.organization}`,
        `- ددلاین / بودجه: ${f.deadlineOrBudget}`,
        `- تناسب: ${f.fitSummary}`,
        `- جزئیات: ${f.details}`,
        `- منبع: ${f.sourceUrl || 'بدون لینک مستقیم (UNVERIFIED)'}`,
        `- یادداشت کنترل کیفیت: ${f.verificationNote}`,
        ''
      );
    });
  }

  if (mission.qcReport) {
    lines.push(
      '## گزارش کنترل کیفیت (QC)',
      `- نتیجه: ${mission.qcReport.overallStatus}`,
      `- موارد تأییدشده: ${mission.qcReport.verifiedCount} | تأییدنشده (UNVERIFIED): ${mission.qcReport.unverifiedCount}`,
      `- جمع‌بندی: ${mission.qcReport.summary}`,
      ''
    );
    if (mission.qcReport.issues.length > 0) {
      lines.push('### هشدارها و موارد نیازمند بررسی:');
      mission.qcReport.issues.forEach((issue) => lines.push(`- ${issue}`));
      lines.push('');
    }
  }

  if (mission.draft) {
    lines.push(
      '## پیش‌نویس مکاتبه (نیازمند تأیید مدیرعامل)',
      `- کانال: ${mission.draft.channel}`,
      `- گیرنده: ${mission.draft.recipientHint}`,
      `- موضوع: ${mission.draft.subject}`,
      '',
      mission.draft.body,
      ''
    );
  }

  if (mission.sources && mission.sources.length > 0) {
    lines.push('## فهرست منابع مستقیم');
    mission.sources.forEach((s, i) => lines.push(`${i + 1}. [${s.title}](${s.url})`));
  }

  return lines.join('\n');
}

export function downloadTextFile(filename: string, content: string, mime = 'text/markdown;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function formatPersianDate(date: Date | null): string {
  if (!date) return '—';
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}
