import { ArrowLeft } from 'lucide-react';
import { AGENTS } from '../constants/agents';
import type { AgentId, Mission } from '../types';

interface AgentsViewProps {
  missions: Mission[];
  onStartMissionForAgent: (agentId: AgentId) => void;
}

export function AgentsView({ missions, onStartMissionForAgent }: AgentsViewProps) {
  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h1 className="text-lg font-bold text-slate-900 mb-1.5">
          تیم پنج‌نفره Agentهای هوشمند دفتر کار
        </h1>
        <p className="text-xs text-slate-600 leading-relaxed max-w-3xl">
          تمامی عامل‌ها روی سهمیه رایگان Gemini Helium همراه با جست‌وجوی وب زنده (Google Search
          Grounding) اجرا می‌شوند. خروجی هر مأموریت پیش از رسیدن به کارتابل شما، از فیلتر مستقل
          کنترل کیفیت عبور می‌کند و موارد بدون منبع معتبر صریحاً{' '}
          <span className="font-mono text-amber-800 font-semibold">UNVERIFIED</span> علامت‌گذاری
          می‌شوند.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {AGENTS.map((agent, index) => {
          const agentMissions = missions.filter((m) => m.agentId === agent.id);
          const approvedCount = agentMissions.filter((m) => m.status === 'approved').length;
          const pendingCount = agentMissions.filter(
            (m) => m.status === 'awaiting_approval'
          ).length;

          return (
            <div
              key={agent.id}
              className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-3">
                  <span className="font-mono tabular-nums">0{index + 1} · {agent.englishName}</span>
                  <span>{agent.phase}</span>
                </div>
                <h2 className="text-base font-bold text-slate-900 mb-1">{agent.name}</h2>
                <p className="text-xs font-medium text-slate-600 mb-3">{agent.role}</p>
                <p className="text-sm text-slate-600 leading-[1.8] mb-5">{agent.description}</p>
              </div>

              <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 text-xs text-slate-500 tabular-nums">
                  <span>کل مأموریت: {agentMissions.length}</span>
                  <span aria-hidden="true">·</span>
                  <span>منتظر تأیید: {pendingCount}</span>
                  <span aria-hidden="true">·</span>
                  <span>تأیید‌شده: {approvedCount}</span>
                </div>

                <button
                  type="button"
                  onClick={() => onStartMissionForAgent(agent.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>تعریف مأموریت</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
