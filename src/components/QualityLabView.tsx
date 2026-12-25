import { useState } from 'react';
import { ShieldCheck, AlertTriangle, CheckCircle2, ExternalLink, FilePlus2 } from 'lucide-react';
import type { GroundedSource, QCReport } from '../types';

interface ClaimItem {
  claim: string;
  status: 'VERIFIED' | 'UNVERIFIED';
  reason: string;
  sourceUrl: string;
}

interface QualityLabViewProps {
  onSaveAuditDocument: (payload: {
    title: string;
    content: string;
    verificationStatus: 'verified' | 'unverified' | 'mixed';
  }) => Promise<void>;
}

export function QualityLabView({ onSaveAuditDocument }: QualityLabViewProps) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');
  const [result, setResult] = useState<{
    qcReport: QCReport;
    claims: ClaimItem[];
    sources: GroundedSource[];
  } | null>(null);

  async function runAudit() {
    if (content.trim().length < 10) {
      setError('لطفاً متن، ایمیل یا گزارش موردنظر (حداقل ۱۰ کاراکتر) را وارد کنید.');
      return;
    }
    setError('');
    setSavedMsg('');
    setRunning(true);
    try {
      const resp = await fetch('/api/qc/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim() || 'ممیزی متن خارجی',
          content: content.trim(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'خطا در اجرای کنترل کیفیت.');
      }
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در ارتباط با سرور.');
    } finally {
      setRunning(false);
    }
  }

  async function handleSave() {
    if (!result) return;
    const verificationStatus: 'verified' | 'unverified' | 'mixed' =
      result.qcReport.unverifiedCount === 0
        ? 'verified'
        : result.qcReport.verifiedCount === 0
          ? 'unverified'
          : 'mixed';

    const reportText = [
      `گزارش ممیزی کنترل کیفیت: ${title.trim() || 'ممیزی متن خارجی'}`,
      `تأییدشده: ${result.qcReport.verifiedCount} | UNVERIFIED: ${result.qcReport.unverifiedCount}`,
      '',
      result.qcReport.summary,
      '',
      '--- فهرست ادعاها ---',
      ...result.claims.map(
        (c, i) => `${i + 1}. [${c.status}] ${c.claim}\n   دلیل: ${c.reason}\n   منبع: ${c.sourceUrl || 'ندارد'}`
      ),
    ].join('\n');

    await onSaveAuditDocument({
      title: `ممیزی QC: ${title.trim() || 'متن خارجی'}`,
      content: reportText,
      verificationStatus,
    });
    setSavedMsg('گزارش ممیزی در کتابخانه اسناد ذخیره شد.');
  }

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-start gap-3 mb-5">
          <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              آزمایشگاه مستقل کنترل کیفیت (Quality Control)
            </h1>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              هر خروجی دریافتی از ChatGPT، ایمیل‌های پیشنهادی یا گزارش‌های خارجی را اینجا وارد کنید تا
              عامل کنترل کیفیت با جست‌وجوی زنده وب، ادعاها را راستی‌آزمایی کند و موارد بدون سند را
              صریحاً <span className="font-mono text-amber-800 font-semibold">UNVERIFIED</span>{' '}
              علامت‌گذاری کند.
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label htmlFor="qc-title" className="block text-xs font-semibold text-slate-700 mb-1.5">
              عنوان گزارش یا سند
            </label>
            <input
              id="qc-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={200}
              placeholder="مثال: فهرست بورسیه‌های دکتری دریافت‌شده از ChatGPT"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div>
            <label htmlFor="qc-content" className="block text-xs font-semibold text-slate-700 mb-1.5">
              متن، لینک‌ها یا ادعاها جهت ممیزی
            </label>
            <textarea
              id="qc-content"
              rows={7}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              maxLength={12000}
              placeholder="متن گزارش، نام استادان، ددلاین‌ها یا آمارهایی که می‌خواهید اعتبارسنجی شوند را اینجا قرار دهید..."
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-[11px] text-slate-500">
              ممیزی با سهمیه رایگان Gemini Helium و Google Search انجام می‌شود.
            </span>
            <button
              type="button"
              onClick={() => void runAudit()}
              disabled={running}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-4 h-4" />
              {running ? 'در حال ممیزی با منابع وب...' : 'شروع ممیزی مستقل'}
            </button>
          </div>
        </div>
      </div>

      {result && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 mb-4">
              <div className="flex items-center gap-6 text-xs tabular-nums">
                <span>
                  ادعاهای تأییدشده:{' '}
                  <strong className="text-emerald-700 font-bold">
                    {result.qcReport.verifiedCount}
                  </strong>
                </span>
                <span>
                  موارد UNVERIFIED:{' '}
                  <strong className="text-amber-800 font-bold">
                    {result.qcReport.unverifiedCount}
                  </strong>
                </span>
                <span>
                  منابع یافت‌شده:{' '}
                  <strong className="text-slate-900 font-bold">{result.sources.length}</strong>
                </span>
              </div>

              <button
                type="button"
                onClick={() => void handleSave()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                ذخیره نتیجه در اسناد
              </button>
            </div>

            {savedMsg && (
              <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2 mb-4">
                {savedMsg}
              </p>
            )}

            <p className="text-sm text-slate-700 leading-[1.85] mb-4">{result.qcReport.summary}</p>

            {result.qcReport.issues.length > 0 && (
              <ul className="space-y-1 text-xs text-amber-900 bg-amber-50/70 border border-amber-200 rounded-lg p-4 list-disc list-inside leading-relaxed">
                {result.qcReport.issues.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-sm font-bold text-slate-900">تفکیک راستی‌آزمایی ادعاها</h2>
            </div>
            <div className="divide-y divide-slate-100">
              {result.claims.map((c, idx) => (
                <div key={idx} className="p-5 flex flex-col gap-2">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <p className="text-sm font-semibold text-slate-900 flex-1">{c.claim}</p>
                    <span
                      className={`inline-flex items-center gap-1 font-mono text-xs font-semibold shrink-0 ${
                        c.status === 'VERIFIED' ? 'text-emerald-700' : 'text-amber-800'
                      }`}
                    >
                      {c.status === 'VERIFIED' ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : (
                        <AlertTriangle className="w-4 h-4" />
                      )}
                      {c.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{c.reason}</p>
                  {c.sourceUrl && (
                    <a
                      href={c.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline w-fit"
                    >
                      مشاهده منبع
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
