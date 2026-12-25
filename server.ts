import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-helium';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

type AgentId = 'academic' | 'business' | 'career' | 'research' | 'qc';

interface GroundedSource {
  title: string;
  url: string;
  domain: string;
}

interface MissionFinding {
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

interface ComparisonRow {
  item: string;
  organization: string;
  keyStrength: string;
  keyRisk: string;
  deadlineOrCost: string;
  verificationStatus: 'VERIFIED' | 'UNVERIFIED';
}

interface CorrespondenceDraft {
  channel: 'email' | 'linkedin' | 'proposal';
  recipientHint: string;
  subject: string;
  body: string;
}

interface QCReport {
  overallStatus: 'approved_for_ceo' | 'needs_review' | 'flagged';
  verifiedCount: number;
  unverifiedCount: number;
  summary: string;
  issues: string[];
  auditedAt: string;
}

const AGENT_PROMPTS: Record<AgentId, string> = {
  academic: `شما کارمند ارشد پژوهش آکادمیک (Academic Research Agent) در دفتر کار هوشمند مدیرعامل هستید.
مأموریت شما: جست‌وجوی واقعی و دقیق فرصت‌های دکتری (PhD) دارای فاند، موقعیت‌های پژوهشی، بورسیه‌ها و استادان فعال در حوزه درخواستی.
قوانین حیاتی:
- فقط از نتایج واقعی جست‌وجوی وب استفاده کن. هیچ استاد، دانشگاه، ایمیل، مبلغ فاند یا ددلاینی را از خودت نساز.
- برای هر فرصت، لینک مستقیم رسمی، دانشگاه/مؤسسه، ددلاین یا وضعیت فاند و دلیل تناسب را ثبت کن.
- هر جزئیاتی که در منابع رسمی تأیید نشده را صریحاً UNVERIFIED علامت بزن.`,
  business: `شما کارمند ارشد توسعه کسب‌وکار (Business Development Agent) در دفتر کار هوشمند مدیرعامل هستید.
مأموریت شما: شناسایی شرکت‌ها، مشتریان بالقوه، شرکای تجاری و پروژه‌های واقعی متناسب با مأموریت.
قوانین حیاتی:
- فقط از اطلاعات واقعی جست‌وجوی وب استفاده کن. نام شرکت، محصول یا نیاز تجاری جعلی نساز.
- برای هر فرصت، لینک رسمی، توضیح نیاز تجاری، ریسک‌ها و یک پیشنهاد همکاری عملی ارائه بده.
- هر ادعای بدون منبع مستقیم را UNVERIFIED علامت بزن.`,
  career: `شما کارمند ارشد کاریابی و مسیر شغلی (Career Agent) در دفتر کار هوشمند مدیرعامل هستید.
مأموریت شما: جست‌وجوی واقعی آگهی‌های شغلی، موقعیت‌های ریموت یا دارای ویزا و تحلیل تطابق مهارت‌ها.
قوانین حیاتی:
- فقط آگهی‌ها و صفحات استخدامی واقعی را گزارش کن.
- اگر وضعیت فعال‌بودن آگهی، حقوق یا اسپانسرشیپ ویزا نامشخص است، آن را صریحاً UNVERIFIED علامت بزن.`,
  research: `شما کارمند ارشد تحقیق علمی و تحلیل (Research Agent) در دفتر کار هوشمند مدیرعامل هستید.
مأموریت شما: تحقیق ساختاریافته، مقایسه روش‌ها/ابزارها/بازارها و تدوین گزارش اجرایی دقیق برای تصمیم‌گیری مدیرعامل.
قوانین حیاتی:
- هر آمار، محدودیت سهمیه رایگان، قیمت یا ویژگی فنی را با منبع رسمی پشتیبان کن.
- داده‌های بدون سند معتبر را صریحاً UNVERIFIED علامت بزن.`,
  qc: `شما کارمند مستقل کنترل کیفیت (Quality Control Agent) هستید.
مأموریت شما: بررسی سخت‌گیرانه ادعاها، لینک‌ها و منابع گزارش یا متن ورودی در برابر نتایج جست‌وجوی وب.
قوانین حیاتی:
- هیچ ادعای بدون لینک معتبر یا منبع رسمی را به‌عنوان VERIFIED قبول نکن.
- تمام موارد مشکوک، قدیمی یا بدون سند را صریحاً UNVERIFIED علامت بزن و دلایل آن را دقیقاً بنویس.`,
};

function safeTrim(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function getDomain(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

function normalizeUrlForCompare(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    u.hash = '';
    const cleaned = u.toString().replace(/\/+$/, '');
    return cleaned.toLowerCase();
  } catch {
    return '';
  }
}

function isValidHttpUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

function extractGroundedSources(interaction: {
  steps?: Array<{
    type?: string;
    content?: Array<{
      type?: string;
      annotations?: Array<{ type?: string; url?: string; title?: string }>;
    }>;
  }>;
}): GroundedSource[] {
  const seen = new Set<string>();
  const sources: GroundedSource[] = [];

  for (const step of interaction.steps ?? []) {
    if (step.type === 'model_output') {
      for (const block of step.content ?? []) {
        if (block.type === 'text') {
          for (const ann of block.annotations ?? []) {
            if (ann.type === 'url_citation' && ann.url && isValidHttpUrl(ann.url)) {
              const normalized = normalizeUrlForCompare(ann.url);
              if (normalized && !seen.has(normalized)) {
                seen.add(normalized);
                const domain = getDomain(ann.url);
                sources.push({
                  title: safeTrim(ann.title || domain || 'منبع وب', 180),
                  url: safeTrim(ann.url, 600),
                  domain: safeTrim(domain, 120),
                });
                if (sources.length >= 30) return sources;
              }
            }
          }
        }
      }
    }
  }
  return sources;
}

async function callWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('DEADLINE_EXCEEDED') ||
        msg.includes('ECONNRESET') ||
        msg.includes('fetch failed');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      const delayMs = 800 * Math.pow(2, attempt);
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  throw lastError;
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('API key not valid') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'کلید API سرویس Gemini نامعتبر یا بدون مجوز است. لطفاً تنظیمات کلید را در بخش Secrets بررسی کنید.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'سهمیه رایگان سرویس Gemini موقتاً پر شده است. کمی صبر کنید و دوباره امتحان کنید.',
    };
  }
  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 500,
      message: 'کلید GEMINI_API_KEY در محیط سرور تنظیم نشده است.',
    };
  }
  return {
    status: 502,
    message: `خطا در ارتباط با سرویس هوش مصنوعی: ${raw.slice(0, 260)}`,
  };
}

function parseJsonSafe<T>(text: string | undefined, fallback: T): T {
  if (!text) return fallback;
  const cleaned = text
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    return fallback;
  }
}

function enforceSourceVerification(
  findings: MissionFinding[],
  sources: GroundedSource[]
): MissionFinding[] {
  const groundedUrls = new Set(sources.map((s) => normalizeUrlForCompare(s.url)).filter(Boolean));
  const groundedDomains = new Set(sources.map((s) => s.domain.toLowerCase()).filter(Boolean));

  return findings.slice(0, 12).map((item) => {
    const rawUrl = safeTrim(item.sourceUrl, 600);
    const hasValidUrl = rawUrl.length > 0 && isValidHttpUrl(rawUrl);
    const normUrl = hasValidUrl ? normalizeUrlForCompare(rawUrl) : '';
    const domain = hasValidUrl ? getDomain(rawUrl).toLowerCase() : '';
    const exactMatch = Boolean(normUrl && groundedUrls.has(normUrl));
    const domainMatch = Boolean(domain && groundedDomains.has(domain));

    let verificationStatus: 'VERIFIED' | 'UNVERIFIED' =
      item.verificationStatus === 'VERIFIED' ? 'VERIFIED' : 'UNVERIFIED';
    let verificationNote = safeTrim(item.verificationNote, 300);

    if (!hasValidUrl) {
      verificationStatus = 'UNVERIFIED';
      verificationNote = 'UNVERIFIED: لینک منبع مستقیم در خروجی جست‌وجو ثبت نشده است.';
    } else if (!exactMatch && !domainMatch) {
      verificationStatus = 'UNVERIFIED';
      verificationNote =
        'UNVERIFIED: این نشانی در فهرست منابع مستقیم بازگشتی از Google Search تطابق نداشت و نیازمند بررسی دستی است.';
    } else if (!exactMatch && domainMatch) {
      verificationStatus = 'UNVERIFIED';
      verificationNote =
        verificationNote ||
        'UNVERIFIED: دامنه معتبر است اما صفحه دقیق باید به‌صورت دستی توسط مدیرعامل بررسی شود.';
    } else if (!verificationNote) {
      verificationNote = 'منبع دقیق در نتایج زنده Google Search تأیید شد.';
    }

    return {
      title: safeTrim(item.title, 180) || 'مورد بدون عنوان',
      organization: safeTrim(item.organization, 140) || 'نامشخص',
      deadlineOrBudget: safeTrim(item.deadlineOrBudget, 140) || 'UNVERIFIED',
      fitSummary: safeTrim(item.fitSummary, 350),
      details: safeTrim(item.details, 900),
      sourceUrl: hasValidUrl ? rawUrl : '',
      sourceTitle: safeTrim(item.sourceTitle || (hasValidUrl ? getDomain(rawUrl) : ''), 160),
      verificationStatus,
      verificationNote,
    };
  });
}

function sanitizeComparisonRows(
  rows: ComparisonRow[],
  findings: MissionFinding[]
): ComparisonRow[] {
  const verifiedTitles = new Set(
    findings.filter((f) => f.verificationStatus === 'VERIFIED').map((f) => f.title.toLowerCase())
  );
  return rows.slice(0, 10).map((row) => {
    const title = safeTrim(row.item, 140) || 'مورد';
    const inferredVerified =
      row.verificationStatus === 'VERIFIED' &&
      (verifiedTitles.size === 0 ||
        Array.from(verifiedTitles).some(
          (vt) => vt.includes(title.toLowerCase()) || title.toLowerCase().includes(vt)
        ));
    return {
      item: title,
      organization: safeTrim(row.organization, 120) || 'نامشخص',
      keyStrength: safeTrim(row.keyStrength, 220),
      keyRisk: safeTrim(row.keyRisk, 220),
      deadlineOrCost: safeTrim(row.deadlineOrCost, 120) || 'UNVERIFIED',
      verificationStatus: inferredVerified ? 'VERIFIED' : 'UNVERIFIED',
    };
  });
}

function sanitizeDraft(raw: Partial<CorrespondenceDraft> | undefined): CorrespondenceDraft {
  const ch = raw?.channel;
  const channel: 'email' | 'linkedin' | 'proposal' =
    ch === 'linkedin' || ch === 'proposal' ? ch : 'email';
  return {
    channel,
    recipientHint: safeTrim(raw?.recipientHint, 200) || 'گیرنده هدف (نیازمند تأیید نهایی)',
    subject: safeTrim(raw?.subject, 200) || 'Draft Inquiry',
    body: safeTrim(raw?.body, 3000) || '',
  };
}

const app = express();
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    model: MODEL_NAME,
    configured: Boolean(process.env.GEMINI_API_KEY),
  });
});

app.post('/api/missions/run', async (req: Request, res: Response) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({
      error: 'کلید GEMINI_API_KEY در محیط سرور تنظیم نشده است.',
    });
    return;
  }

  const title = safeTrim(req.body?.title, 200);
  const agentIdRaw = req.body?.agentId;
  const validAgents: AgentId[] = ['academic', 'business', 'career', 'research', 'qc'];
  const agentId: AgentId = validAgents.includes(agentIdRaw) ? agentIdRaw : 'academic';
  const brief = safeTrim(req.body?.brief, 4000);
  const regionOrScope = safeTrim(req.body?.regionOrScope, 300);
  const constraints = safeTrim(req.body?.constraints, 1000);
  const ceoInterests = safeTrim(req.body?.ceoInterests, 1500);

  if (title.length < 2 || brief.length < 5) {
    res.status(400).json({
      error: 'لطفاً عنوان و شرح مأموریت را به‌صورت کامل وارد کنید.',
    });
    return;
  }

  try {
    // Stage 1: Live Web Search & Grounded Investigation
    const stage1Prompt = [
      `عنوان مأموریت: ${title}`,
      `شرح و هدف مأموریت: ${brief}`,
      regionOrScope ? `محدوده جغرافیایی یا بازار هدف: ${regionOrScope}` : '',
      constraints ? `محدودیت‌ها و معیارهای مدیرعامل: ${constraints}` : '',
      ceoInterests ? `پروفایل / علایق تخصصی مدیرعامل: ${ceoInterests}` : '',
      `تاریخ امروز: ${new Date().toISOString().slice(0, 10)}`,
      '',
      'دستورالعمل:',
      '1. با کمک ابزار Google Search، اطلاعات کاملاً واقعی، جدید و قابل استناد پیدا کن (حداقل 4 تا 6 فرصت یا مورد کلیدی).',
      '2. برای هر مورد دقیقاً عنوان، سازمان/دانشگاه، لینک رسمی، ددلاین یا هزینه/فاند، نقاط قوت و ریسک‌ها را بنویس.',
      '3. اگر اطلاعاتی مانند مبلغ فاند، ددلاین یا ایمیل رسمی به‌صورت قطعی در صفحه رسمی پیدا نشد، صریحاً عبارت UNVERIFIED را بنویس.',
      '4. هیچ لینک یا نامی را حدس نزن یا جعل نکن.',
    ]
      .filter(Boolean)
      .join('\n');

    const researchInteraction = await callWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        system_instruction: AGENT_PROMPTS[agentId],
        input: stage1Prompt,
        tools: [{ type: 'google_search' }],
        store: false,
      })
    );

    const rawResearchText = safeTrim(researchInteraction.output_text, 16000);
    const sources = extractGroundedSources(researchInteraction as never);

    if (!rawResearchText) {
      res.status(502).json({
        error: 'پاسخ معتبری از مرحله جست‌وجوی هوشمند دریافت نشد. لطفاً دوباره تلاش کنید.',
      });
      return;
    }

    // Stage 2: Structured Report Synthesis & Draft Preparation
    const sourceListText =
      sources.length > 0
        ? sources.map((s, i) => `${i + 1}. ${s.title} — ${s.url}`).join('\n')
        : 'هیچ لینک مستقیم از Google Search بازگردانده نشد. تمام موارد را باید UNVERIFIED علامت‌گذاری کنی.';

    const stage2Prompt = `بر اساس متن تحقیق زیر و فهرست دقیق منابع تأییدشده، یک گزارش مدیریتی ساختاریافته به زبان فارسی تهیه کن.
قانون بسیار مهم: فقط از لینک‌هایی که عیناً در «فهرست منابع مستقیم» زیر آمده‌اند در فیلد sourceUrl استفاده کن. اگر برای موردی لینک دقیق وجود ندارد، sourceUrl را خالی بگذار و verificationStatus را "UNVERIFIED" قرار بده.
همچنین یک پیش‌نویس مکاتبه حرفه‌ای (در صورتی که موضوع بین‌المللی/آکادمیک یا B2B است به زبان انگلیسی رسمی، در غیر این صورت به زبان فارسی رسمی) آماده کن تا مدیرعامل پیش از هر ارسال دستی آن را بازبینی کند.

عنوان مأموریت: ${title}
عامل اجراکننده: ${agentId}

--- متن تحقیق مرحله ۱ ---
${rawResearchText}

--- فهرست منابع مستقیم (Google Search Citations) ---
${sourceListText}`;

    const synthesisSchema = {
      type: 'object',
      properties: {
        executiveSummary: {
          type: 'string',
          description: 'خلاصه مدیریتی فارسی در 3 تا 5 جمله شفاف و بدون اغراق.',
        },
        findings: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              organization: { type: 'string' },
              deadlineOrBudget: { type: 'string' },
              fitSummary: { type: 'string' },
              details: { type: 'string' },
              sourceUrl: { type: 'string' },
              sourceTitle: { type: 'string' },
              verificationStatus: { type: 'string', enum: ['VERIFIED', 'UNVERIFIED'] },
              verificationNote: { type: 'string' },
            },
            required: [
              'title',
              'organization',
              'deadlineOrBudget',
              'fitSummary',
              'details',
              'sourceUrl',
              'sourceTitle',
              'verificationStatus',
              'verificationNote',
            ],
          },
        },
        comparisonRows: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              item: { type: 'string' },
              organization: { type: 'string' },
              keyStrength: { type: 'string' },
              keyRisk: { type: 'string' },
              deadlineOrCost: { type: 'string' },
              verificationStatus: { type: 'string', enum: ['VERIFIED', 'UNVERIFIED'] },
            },
            required: [
              'item',
              'organization',
              'keyStrength',
              'keyRisk',
              'deadlineOrCost',
              'verificationStatus',
            ],
          },
        },
        recommendedNextSteps: {
          type: 'array',
          items: { type: 'string' },
        },
        draft: {
          type: 'object',
          properties: {
            channel: { type: 'string', enum: ['email', 'linkedin', 'proposal'] },
            recipientHint: { type: 'string' },
            subject: { type: 'string' },
            body: { type: 'string' },
          },
          required: ['channel', 'recipientHint', 'subject', 'body'],
        },
      },
      required: [
        'executiveSummary',
        'findings',
        'comparisonRows',
        'recommendedNextSteps',
        'draft',
      ],
    };

    const synthesisInteraction = await callWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        system_instruction:
          'تو تحلیلگر ساختاریافته دفتر کار هوشمند هستی. خروجی را دقیقاً مطابق JSON Schema برگردان و هرگز لینک یا ادعای تأییدنشده را VERIFIED علامت نزن.',
        input: stage2Prompt,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: synthesisSchema,
        },
        store: false,
      })
    );

    const parsed = parseJsonSafe<{
      executiveSummary?: string;
      findings?: MissionFinding[];
      comparisonRows?: ComparisonRow[];
      recommendedNextSteps?: string[];
      draft?: Partial<CorrespondenceDraft>;
    }>(synthesisInteraction.output_text, {});

    // Deterministic cross-check against real Google Search citations
    const checkedFindings = enforceSourceVerification(parsed.findings ?? [], sources);
    const checkedRows = sanitizeComparisonRows(parsed.comparisonRows ?? [], checkedFindings);
    const draft = sanitizeDraft(parsed.draft);
    const recommendedNextSteps = (parsed.recommendedNextSteps ?? [])
      .map((s) => safeTrim(s, 300))
      .filter(Boolean)
      .slice(0, 10);

    // Stage 3: Independent Quality Control Agent Audit
    const verifiedCount = checkedFindings.filter((f) => f.verificationStatus === 'VERIFIED').length;
    const unverifiedCount = checkedFindings.filter(
      (f) => f.verificationStatus === 'UNVERIFIED'
    ).length;

    const qcSchema = {
      type: 'object',
      properties: {
        overallStatus: {
          type: 'string',
          enum: ['approved_for_ceo', 'needs_review', 'flagged'],
        },
        summary: { type: 'string' },
        issues: {
          type: 'array',
          items: { type: 'string' },
        },
      },
      required: ['overallStatus', 'summary', 'issues'],
    };

    const qcPrompt = `گزارش تهیه‌شده برای مأموریت «${title}» را ممیزی مستقل کن:
تعداد یافته‌های تطابق‌یافته با منابع Google Search: ${verifiedCount}
تعداد یافته‌های UNVERIFIED: ${unverifiedCount}
تعداد منابع مستقیم بازگشتی: ${sources.length}

خلاصه گزارش:
${safeTrim(parsed.executiveSummary, 2500)}

یافته‌ها:
${JSON.stringify(
  checkedFindings.map((f) => ({
    title: f.title,
    organization: f.organization,
    deadlineOrBudget: f.deadlineOrBudget,
    sourceUrl: f.sourceUrl,
    status: f.verificationStatus,
    note: f.verificationNote,
  }))
)}

پیش‌نویس مکاتبه:
موضوع: ${draft.subject}
متن: ${draft.body.slice(0, 1200)}

مواردی که باید بررسی کنی:
- آیا ادعاهای بدون منبع دقیق به‌درستی UNVERIFIED هستند؟
- آیا در پیش‌نویس مکاتبه هیچ ادعای جعلی درباره سابقه مدیرعامل یا وعده تأییدنشده نوشته شده است؟
- آیا مواردی مثل ددلاین یا مبلغ فاند نیازمند چک نهایی دستی در صفحه رسمی است؟
خروجی را کوتاه، دقیق و به زبان فارسی بنویس.`;

    const qcInteraction = await callWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        system_instruction: AGENT_PROMPTS.qc,
        input: qcPrompt,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: qcSchema,
        },
        store: false,
      })
    );

    const parsedQc = parseJsonSafe<{
      overallStatus?: 'approved_for_ceo' | 'needs_review' | 'flagged';
      summary?: string;
      issues?: string[];
    }>(qcInteraction.output_text, {});

    let finalQcStatus: QCReport['overallStatus'] =
      parsedQc.overallStatus === 'approved_for_ceo' ||
      parsedQc.overallStatus === 'needs_review' ||
      parsedQc.overallStatus === 'flagged'
        ? parsedQc.overallStatus
        : 'needs_review';

    // Strict guardrail: never auto-mark fully approved if zero verified findings
    if (verifiedCount === 0 && finalQcStatus === 'approved_for_ceo') {
      finalQcStatus = 'flagged';
    } else if (unverifiedCount > verifiedCount && finalQcStatus === 'approved_for_ceo') {
      finalQcStatus = 'needs_review';
    }

    const qcReport: QCReport = {
      overallStatus: finalQcStatus,
      verifiedCount,
      unverifiedCount,
      summary:
        safeTrim(parsedQc.summary, 1200) ||
        'بازرسی اولیه کنترل کیفیت انجام شد. موارد بدون تطابق مستقیم با برچسب UNVERIFIED مشخص شده‌اند.',
      issues: (parsedQc.issues ?? [])
        .map((i) => safeTrim(i, 300))
        .filter(Boolean)
        .slice(0, 10),
      auditedAt: new Date().toISOString(),
    };

    res.json({
      executiveSummary:
        safeTrim(parsed.executiveSummary, 4500) || rawResearchText.slice(0, 2000),
      findings: checkedFindings,
      sources,
      comparisonRows: checkedRows,
      recommendedNextSteps,
      draft,
      qcReport,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/missions/revise', async (req: Request, res: Response) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({ error: 'کلید GEMINI_API_KEY تنظیم نشده است.' });
    return;
  }

  const title = safeTrim(req.body?.title, 200);
  const currentSummary = safeTrim(req.body?.executiveSummary, 4500);
  const currentDraft = req.body?.draft as Partial<CorrespondenceDraft> | undefined;
  const revisionNote = safeTrim(req.body?.revisionNote, 2000);

  if (!revisionNote || revisionNote.length < 3) {
    res.status(400).json({ error: 'لطفاً دستور بازنگری مدیرعامل را وارد کنید.' });
    return;
  }

  try {
    const schema = {
      type: 'object',
      properties: {
        executiveSummary: { type: 'string' },
        draft: {
          type: 'object',
          properties: {
            channel: { type: 'string', enum: ['email', 'linkedin', 'proposal'] },
            recipientHint: { type: 'string' },
            subject: { type: 'string' },
            body: { type: 'string' },
          },
          required: ['channel', 'recipientHint', 'subject', 'body'],
        },
        changeNote: { type: 'string' },
      },
      required: ['executiveSummary', 'draft', 'changeNote'],
    };

    const interaction = await callWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        system_instruction:
          'تو دستیار ویرایش و بازنگری دفتر کار هوشمند مدیرعامل هستی. هیچ داده یا منبع جدید جعلی اضافه نکن و دقیقاً طبق نظر مدیرعامل، خلاصه مدیریتی و پیش‌نویس مکاتبه را اصلاح کن.',
        input: `عنوان مأموریت: ${title}
خلاصه فعلی: ${currentSummary}
پیش‌نویس فعلی:
- کانال: ${safeTrim(currentDraft?.channel, 40)}
- گیرنده: ${safeTrim(currentDraft?.recipientHint, 200)}
- موضوع: ${safeTrim(currentDraft?.subject, 200)}
- متن: ${safeTrim(currentDraft?.body, 3000)}

دستور بازنگری مدیرعامل:
${revisionNote}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
        store: false,
      })
    );

    const parsed = parseJsonSafe<{
      executiveSummary?: string;
      draft?: Partial<CorrespondenceDraft>;
      changeNote?: string;
    }>(interaction.output_text, {});

    res.json({
      executiveSummary: safeTrim(parsed.executiveSummary, 4500) || currentSummary,
      draft: sanitizeDraft(parsed.draft ?? currentDraft),
      changeNote: safeTrim(parsed.changeNote, 500),
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/qc/audit', async (req: Request, res: Response) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({ error: 'کلید GEMINI_API_KEY تنظیم نشده است.' });
    return;
  }

  const title = safeTrim(req.body?.title, 200) || 'ممیزی متن خارجی';
  const content = safeTrim(req.body?.content, 12000);

  if (content.length < 10) {
    res.status(400).json({ error: 'متن یا گزارش موردنظر برای بررسی خیلی کوتاه است.' });
    return;
  }

  try {
    // Stage 1: Independent live search check
    const searchRes = await callWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        system_instruction: AGENT_PROMPTS.qc,
        input: `ادعاها، لینک‌ها، نام سازمان‌ها، ددلاین‌ها و آمارهای موجود در متن زیر را با Google Search بررسی کن. مشخص کن کدام ادعاها سند واقعی دارند و کدام ادعاها بدون منبع معتبر یا مشکوک هستند (حتماً برچسب UNVERIFIED بگذار):\n\nعنوان: ${title}\n\n${content}`,
        tools: [{ type: 'google_search' }],
        store: false,
      })
    );

    const sources = extractGroundedSources(searchRes as never);
    const analysisNotes = safeTrim(searchRes.output_text, 12000);

    // Stage 2: Structured QC report
    const schema = {
      type: 'object',
      properties: {
        overallStatus: { type: 'string', enum: ['approved_for_ceo', 'needs_review', 'flagged'] },
        verifiedCount: { type: 'integer' },
        unverifiedCount: { type: 'integer' },
        summary: { type: 'string' },
        issues: {
          type: 'array',
          items: { type: 'string' },
        },
        claims: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              claim: { type: 'string' },
              status: { type: 'string', enum: ['VERIFIED', 'UNVERIFIED'] },
              reason: { type: 'string' },
              sourceUrl: { type: 'string' },
            },
            required: ['claim', 'status', 'reason', 'sourceUrl'],
          },
        },
      },
      required: ['overallStatus', 'verifiedCount', 'unverifiedCount', 'summary', 'issues', 'claims'],
    };

    const structuredRes = await callWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        system_instruction:
          'خروجی ممیزی کنترل کیفیت را به زبان فارسی و دقیقاً مطابق JSON Schema تولید کن. هر ادعای بدون لینک معتبر در فهرست منابع را UNVERIFIED ثبت کن.',
        input: `یادداشت ممیزی:\n${analysisNotes}\n\nمنابع زنده یافت‌شده:\n${sources
          .map((s) => `- ${s.title}: ${s.url}`)
          .join('\n') || 'هیچ منبع مستقیمی یافت نشد.'}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
        store: false,
      })
    );

    const parsed = parseJsonSafe<{
      overallStatus?: 'approved_for_ceo' | 'needs_review' | 'flagged';
      summary?: string;
      issues?: string[];
      claims?: Array<{
        claim: string;
        status: 'VERIFIED' | 'UNVERIFIED';
        reason: string;
        sourceUrl: string;
      }>;
    }>(structuredRes.output_text, {});

    const groundedUrls = new Set(sources.map((s) => normalizeUrlForCompare(s.url)).filter(Boolean));
    const verifiedClaims = (parsed.claims ?? []).slice(0, 20).map((c) => {
      const url = safeTrim(c.sourceUrl, 600);
      const isGrounded = Boolean(url && isValidHttpUrl(url) && groundedUrls.has(normalizeUrlForCompare(url)));
      return {
        claim: safeTrim(c.claim, 500),
        status: c.status === 'VERIFIED' && isGrounded ? ('VERIFIED' as const) : ('UNVERIFIED' as const),
        reason: safeTrim(c.reason, 400) || (isGrounded ? 'دارای منبع مستقیم' : 'UNVERIFIED: منبع مستقیم تأیید نشد.'),
        sourceUrl: isGrounded ? url : '',
      };
    });

    const verifiedCount = verifiedClaims.filter((c) => c.status === 'VERIFIED').length;
    const unverifiedCount = verifiedClaims.filter((c) => c.status === 'UNVERIFIED').length;

    let overallStatus: QCReport['overallStatus'] =
      parsed.overallStatus === 'approved_for_ceo' ||
      parsed.overallStatus === 'needs_review' ||
      parsed.overallStatus === 'flagged'
        ? parsed.overallStatus
        : 'needs_review';
    if (verifiedCount === 0) overallStatus = 'flagged';
    else if (unverifiedCount > verifiedCount && overallStatus === 'approved_for_ceo') {
      overallStatus = 'needs_review';
    }

    res.json({
      qcReport: {
        overallStatus,
        verifiedCount,
        unverifiedCount,
        summary: safeTrim(parsed.summary, 1500) || analysisNotes.slice(0, 800),
        issues: (parsed.issues ?? []).map((i) => safeTrim(i, 300)).filter(Boolean).slice(0, 12),
        auditedAt: new Date().toISOString(),
      },
      claims: verifiedClaims,
      sources,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    // HMR is disabled in this runtime environment; serve a clean no-WebSocket
    // shim for /@vite/client so CSS updates and module hot contexts work
    // without triggering failing WebSocket connection errors.
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function injectQuery(url, queryToInject) {
  if (!url || (!url.startsWith('.') && !url.startsWith('/'))) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const hashIndex = url.indexOf('#');
  const hash = hashIndex >= 0 ? url.slice(hashIndex) : '';
  const queryIndex = url.indexOf('?');
  const search = queryIndex >= 0 ? url.slice(queryIndex + 1, hashIndex >= 0 ? hashIndex : undefined) : '';
  return pathname + '?' + queryToInject + (search ? '&' + search : '') + hash;
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

void startServer();
