import { useState, useEffect } from 'react';
import { X, Play, Clock, Sparkles } from 'lucide-react';
import { AGENTS, AGENT_MAP } from '../constants/agents';
import type { AgentId, MissionPriority } from '../types';

interface MissionModalProps {
  isOpen: boolean;
  defaultAgentId?: AgentId;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    title: string;
    agentId: AgentId;
    priority: MissionPriority;
    brief: string;
    regionOrScope: string;
    constraints: string;
    runNow: boolean;
  }) => Promise<void>;
}

export function MissionModal({
  isOpen,
  defaultAgentId = 'academic',
  submitting,
  onClose,
  onSubmit,
}: MissionModalProps) {
  const [agentId, setAgentId] = useState<AgentId>(defaultAgentId);
  const [priority, setPriority] = useState<MissionPriority>('high');
  const [title, setTitle] = useState('');
  const [regionOrScope, setRegionOrScope] = useState('');
  const [constraints, setConstraints] = useState('');
  const [brief, setBrief] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setAgentId(defaultAgentId);
      setError('');
    }
  }, [isOpen, defaultAgentId]);

  if (!isOpen) return null;

  const selectedAgent = AGENT_MAP[agentId];

  function loadSample() {
    setTitle(selectedAgent.sampleTitle);
    setRegionOrScope(selectedAgent.sampleRegion);
    setConstraints(selectedAgent.sampleConstraints);
    setBrief(selectedAgent.sampleBrief);
    setError('');
  }

  async function handleAction(runNow: boolean) {
    if (title.trim().length < 2) {
      setError('عنوان مأموریت را وارد کنید (حداقل ۲ کاراکتر).');
      return;
    }
    if (brief.trim().length < 5) {
      setError('شرح و هدف مأموریت را بنویسید (حداقل ۵ کاراکتر).');
      return;
    }
    setError('');
    await onSubmit({
      title: title.trim(),
      agentId,
      priority,
      brief: brief.trim(),
      regionOrScope: regionOrScope.trim(),
      constraints: constraints.trim(),
      runNow,
    });
    setTitle('');
    setRegionOrScope('');
    setConstraints('');
    setBrief('');
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mission-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="mission-modal-title" className="text-base font-bold text-slate-900">
              تعریف مأموریت جدید
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              پس از اجرا، گزارش ابتدا توسط کنترل کیفیت ممیزی و سپس برای تأیید شما ارسال می‌شود.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            aria-label="بستن"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-slate-700">
                انتخاب عامل (Agent) مسئول
              </label>
              <button
                type="button"
                onClick={loadSample}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                بارگذاری نمونه آزمایشی این عامل
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {AGENTS.map((agent) => {
                const active = agent.id === agentId;
                return (
                  <button
                    key={agent.id}
                    type="button"
                    onClick={() => setAgentId(agent.id)}
                    className={`text-right px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-blue-50 border-blue-600 text-slate-900'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs font-semibold truncate">{agent.name}</div>
                    <div className="text-[11px] text-slate-500 font-mono truncate mt-0.5">
                      {agent.englishName}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="m-title" className="block text-xs font-semibold text-slate-700 mb-1.5">
                عنوان مأموریت
              </label>
              <input
                id="m-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={200}
                placeholder="مثال: یافتن دکتری با فاند در هوش مصنوعی اروپا"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label htmlFor="m-priority" className="block text-xs font-semibold text-slate-700 mb-1.5">
                اولویت اجرا
              </label>
              <select
                id="m-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as MissionPriority)}
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                <option value="high">فوری</option>
                <option value="medium">استاندارد</option>
                <option value="low">عادی</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="m-region" className="block text-xs font-semibold text-slate-700 mb-1.5">
                محدوده جغرافیایی یا بازار هدف
              </label>
              <input
                id="m-region"
                type="text"
                value={regionOrScope}
                onChange={(e) => setRegionOrScope(e.target.value)}
                maxLength={300}
                placeholder="مثال: آلمان، هلند، سوئیس یا Remote"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
            <div>
              <label htmlFor="m-constraints" className="block text-xs font-semibold text-slate-700 mb-1.5">
                محدودیت‌ها و معیارهای پذیرش
              </label>
              <input
                id="m-constraints"
                type="text"
                value={constraints}
                onChange={(e) => setConstraints(e.target.value)}
                maxLength={1000}
                placeholder="مثال: فاند کامل، ددلاین فعال، زبان انگلیسی"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>

          <div>
            <label htmlFor="m-brief" className="block text-xs font-semibold text-slate-700 mb-1.5">
              شرح دقیق مأموریت و خروجی مورد انتظار
            </label>
            <textarea
              id="m-brief"
              rows={5}
              value={brief}
              onChange={(e) => setBrief(e.target.value)}
              maxLength={4000}
              placeholder="بنویسید Agent دقیقاً چه چیزی جست‌وجو کند، چه مواردی مقایسه شوند و چه پیش‌نویسی آماده شود..."
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 leading-relaxed"
            />
          </div>

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2">
              {error}
            </p>
          )}
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[11px] text-slate-500">
            هیچ ایمیل یا اقدام خارجی بدون تأیید صریح شما ارسال نخواهد شد.
          </p>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleAction(false)}
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Clock className="w-3.5 h-3.5" />
              ذخیره در صف
            </button>
            <button
              type="button"
              onClick={() => void handleAction(true)}
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              {submitting ? 'در حال ثبت...' : 'ثبت و اجرای خودکار'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
