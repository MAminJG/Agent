import type { AgentMeta, AgentId, MissionStatus, MissionPriority } from '../types';

export const AGENTS: AgentMeta[] = [
  {
    id: 'academic',
    name: 'پژوهش آکادمیک',
    englishName: 'Academic Research',
    role: 'فرصت‌های دکتری، استادان و بورسیه‌ها',
    description:
      'جست‌وجوی واقعی فرصت‌های دکتری دارای فاند، شناسایی استادان هم‌راستا با موضوع پژوهش، بررسی ددلاین‌ها و شرایط اپلای و تهیه پیش‌نویس ایمیل مکاتبه.',
    phase: 'عامل اصلی (فعال و آزمایش‌شده)',
    sampleTitle: 'یافتن فرصت‌های دکتری با فاند در هوش مصنوعی و اتوماسیون',
    sampleRegion: 'اروپا (آلمان، هلند، سوئیس، نروژ)',
    sampleConstraints: 'فاند کامل (Fully Funded)، زبان انگلیسی، ددلاین فعال ۲۰۲۶/۲۰۲۷',
    sampleBrief:
      'فرصت‌های دکتری (PhD) دارای فاند کامل در حوزه هوش مصنوعی کاربردی، سیستم‌های چندعاملی (Multi-Agent Systems) یا مهندسی سیستم‌ها را در دانشگاه‌های معتبر اروپا پیدا کن. استادان فعال، لینک رسمی موقعیت یا صفحه گروه پژوهشی، شرایط پذیرش و ددلاین را مقایسه کن و یک پیش‌نویس ایمیل رسمی انگلیسی برای مکاتبه با بهترین گزینه آماده کن.',
  },
  {
    id: 'business',
    name: 'توسعه کسب‌وکار',
    englishName: 'Business Development',
    role: 'مشتریان، پروژه‌ها و فرصت‌های تجاری',
    description:
      'شناسایی شرکت‌های نیازمند خدمات تخصصی، تحلیل بازار هدف، بررسی پروژه‌های بالقوه و تدوین پیش‌نویس پروپوزال یا پیام اولیه همکاری.',
    phase: 'عامل دوم (فعال)',
    sampleTitle: 'شناسایی مشتریان بالقوه اتوماسیون هوشمند برای شرکت‌های متوسط',
    sampleRegion: 'بازار بین‌المللی و استارتاپ‌های SaaS / B2B',
    sampleConstraints: 'پروژه‌های مشاوره‌ای یا پیاده‌سازی با بازه زمانی کوتاه، بدون هزینه تبلیغات',
    sampleBrief:
      'شرکت‌ها، شتاب‌دهنده‌ها یا پلتفرم‌های فعال در حوزه اتوماسیون فرآیند کسب‌وکار و تحلیل داده را شناسایی کن که ممکن است به همکاری پروژه‌ای یا مشاوره طراحی سیستم‌های AI نیاز داشته باشند. زمینه‌های واقعی همکاری و پیش‌نویس پیام معرفی حرفه‌ای را تهیه کن.',
  },
  {
    id: 'career',
    name: 'کاریابی و مسیر شغلی',
    englishName: 'Career',
    role: 'جست‌وجوی فرصت‌های شغلی و تحلیل تطابق',
    description:
      'یافتن موقعیت‌های شغلی فعال (ریموت یا دارای ویزا)، مقایسه نیازمندی‌ها و مهارت‌ها و آماده‌سازی پیش‌نویس کاورلتر.',
    phase: 'عامل سوم (فعال)',
    sampleTitle: 'فرصت‌های شغلی ریموت یا با اسپانسرشیپ در تحلیل داده و AI',
    sampleRegion: 'اروپا و موقعیت‌های Remote بین‌المللی',
    sampleConstraints: 'حقوق رقابتی، آگهی فعال و رسمی، زبان انگلیسی',
    sampleBrief:
      'آگهی‌های شغلی واقعی و فعال در حوزه Applied AI، Research Engineer یا Data Analyst را با امکان دورکاری بین‌المللی یا حمایت ویزا پیدا کن. لینک مستقیم، مهارت‌های کلیدی و تطابق را در جدول مقایسه ارائه بده و یک پیش‌نویس کوتاه معرفی (Cover Letter) آماده کن.',
  },
  {
    id: 'research',
    name: 'تحقیق علمی و تحلیل',
    englishName: 'Research',
    role: 'تحقیق عمیق، مقایسه و تهیه گزارش مدیریتی',
    description:
      'بررسی علمی و تحلیلی موضوعات پیچیده، استخراج داده‌های مستند، مقایسه ابزارها و روش‌ها و تدوین گزارش ساختاریافته برای تصمیم‌گیری مدیرعامل.',
    phase: 'عامل چهارم (فعال)',
    sampleTitle: 'مقایسه ابزارهای رایگان اتوماسیون Agentic و گردش‌کار چندعاملی',
    sampleRegion: 'اکوسیستم متن‌باز و سرویس‌های رایگان',
    sampleConstraints: 'هزینه صفر، بدون نیاز به سرور سنگین یا GPU محلی',
    sampleBrief:
      'ابزارها و فریم‌ورک‌های رایگان و متن‌باز برای ساخت گردش‌کارهای هوشمند (مثل n8n، LangGraph، CrewAI، Gemini free tier و ابزارهای مشابه) را بر اساس محدودیت سهمیه رایگان، سهولت اجرا روی ویندوز و نیاز به API پولی مقایسه کن و بهترین ترکیب عملی را پیشنهاد بده.',
  },
  {
    id: 'qc',
    name: 'کنترل کیفیت',
    englishName: 'Quality Control',
    role: 'راستی‌آزمایی منابع و علامت‌گذاری UNVERIFIED',
    description:
      'بازرسی مستقل گزارش‌ها و ادعاها، تطبیق لینک‌ها با منابع رسمی، شناسایی ادعاهای بدون سند و اعمال برچسب صریح UNVERIFIED روی هر داده تأییدنشده.',
    phase: 'عامل نظارتی (اجرای خودکار + مستقل)',
    sampleTitle: 'ممیزی صحت منابع و اعتبار لینک‌های یک گزارش پژوهشی',
    sampleRegion: 'بررسی کلیه ادعاهای آماری، ددلاین‌ها و ایمیل‌ها',
    sampleConstraints: 'علامت‌گذاری سخت‌گیرانه UNVERIFIED برای هر ادعای بدون منبع مستقیم',
    sampleBrief:
      'گزارش یا فهرست فرصت‌های ارائه‌شده را به‌صورت سخت‌گیرانه راستی‌آزمایی کن. منابع رسمی و معتبر را مشخص کن و هر ددلاین، مبلغ فاند، نام استاد یا آمار بدون لینک مستقیم تأییدشده را صریحاً با برچسب UNVERIFIED مشخص کن.',
  },
];

export const AGENT_MAP: Record<AgentId, AgentMeta> = AGENTS.reduce(
  (acc, agent) => {
    acc[agent.id] = agent;
    return acc;
  },
  {} as Record<AgentId, AgentMeta>
);

export const STATUS_LABELS: Record<MissionStatus, { label: string; className: string }> = {
  queued: { label: 'در صف اجرا', className: 'text-slate-600' },
  running: { label: 'در حال تحقیق و کنترل کیفیت', className: 'text-blue-700' },
  awaiting_approval: { label: 'منتظر تأیید مدیرعامل', className: 'text-amber-700' },
  approved: { label: 'تأیید نهایی شده', className: 'text-emerald-700' },
  revision_requested: { label: 'نیازمند بازنگری', className: 'text-amber-700' },
  rejected: { label: 'رد شده', className: 'text-red-700' },
  failed: { label: 'خطا در اجرا', className: 'text-red-700' },
};

export const PRIORITY_LABELS: Record<MissionPriority, string> = {
  high: 'فوری',
  medium: 'استاندارد',
  low: 'عادی',
};

export const CHANNEL_LABELS: Record<'email' | 'linkedin' | 'proposal', string> = {
  email: 'ایمیل رسمی',
  linkedin: 'پیام لینکدین',
  proposal: 'پروپوزال همکاری',
};

export const DOC_TYPE_LABELS: Record<'report' | 'correspondence_draft' | 'external_note' | 'qc_audit', string> = {
  report: 'گزارش مدیریتی',
  correspondence_draft: 'پیش‌نویس مکاتبه',
  external_note: 'یادداشت / خروجی خارجی',
  qc_audit: 'گزارش کنترل کیفیت',
};
