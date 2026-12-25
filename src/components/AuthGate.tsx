import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { ShieldCheck, FileSearch, CheckSquare, ArrowLeft } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { AGENTS } from '../constants/agents';

export function AuthGate() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSignIn() {
    setError('');
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('popup-closed-by-user')) {
        setError('پنجره ورود بسته شد. برای ادامه دوباره تلاش کنید.');
      } else {
        setError('ورود با حساب گوگل انجام نشد. لطفاً مجدداً امتحان کنید.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-slate-900 flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between border-b border-slate-200/80">
        <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          دفتر کار هوشمند مدیرعامل
        </span>
        <button
          type="button"
          onClick={handleSignIn}
          disabled={loading}
          className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {loading ? 'در حال ورود...' : 'ورود با گوگل'}
        </button>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-12 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-center">
          <p className="text-xs font-medium text-slate-500 mb-4">
            سامانه چندعاملی با سهمیه رایگان · کنترل کامل مدیرعامل
          </p>
          <h1
            className="text-3xl sm:text-4xl lg:text-[42px] font-bold text-slate-900 leading-[1.3] mb-5"
            style={{ textWrap: 'balance' }}
          >
            مأموریت را تعریف کنید؛ تحقیق، کنترل کیفیت و پیش‌نویس آماده تأیید تحویل بگیرید.
          </h1>
          <p className="text-base text-slate-600 leading-[1.85] max-w-2xl mb-8">
            این دفتر کار هوشمند، پنج کارمند تخصصی را از تعریف مأموریت تا جست‌وجوی وب واقعی،
            مقایسه فرصت‌ها، ممیزی مستقل منابع (با علامت‌گذاری صریح{' '}
            <span className="font-mono text-sm font-medium text-amber-800">UNVERIFIED</span>) و
            آماده‌سازی پیش‌نویس مکاتبات هماهنگ می‌کند. هیچ پیام یا ایمیلی بدون تأیید صریح شما ارسال
            نمی‌شود.
          </p>

          <div className="flex flex-wrap items-center gap-4 mb-6">
            <button
              type="button"
              onClick={handleSignIn}
              disabled={loading}
              className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{loading ? 'در حال اتصال به گوگل...' : 'شروع کار و ورود به داشبورد'}</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          </div>

          {error && (
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5 max-w-md mb-4">
              {error}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-8 mt-4 border-t border-slate-200">
            <div>
              <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm mb-1">
                <FileSearch className="w-4 h-4 text-blue-700 shrink-0" />
                <span>تحقیق زنده با منبع</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                اتصال مستقیم به جست‌وجوی وب بدون نیاز به کپی‌کردن دستی پرامپت.
              </p>
            </div>
            <div>
              <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm mb-1">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>ممیزی سخت‌گیرانه QC</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                هر ادعای بدون لینک رسمی به‌طور خودکار UNVERIFIED علامت‌گذاری می‌شود.
              </p>
            </div>
            <div>
              <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm mb-1">
                <CheckSquare className="w-4 h-4 text-slate-700 shrink-0" />
                <span>دروازه تأیید مدیرعامل</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                کلیه پیش‌نویس‌ها و خروجی‌ها تا تأیید نهایی شما مسدود و خصوصی می‌مانند.
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col justify-center">
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-sm font-bold text-slate-900 pb-4 border-b border-slate-200 mb-4">
              ساختار کارمندان هوشمند (۵ Agent)
            </h2>
            <div className="divide-y divide-slate-100">
              {AGENTS.map((agent, index) => (
                <div key={agent.id} className="py-3.5 first:pt-0 last:pb-0 flex items-start gap-3">
                  <span className="font-mono text-xs text-slate-400 tabular-nums pt-0.5 shrink-0">
                    0{index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">{agent.name}</span>
                      <span className="font-mono text-[11px] text-slate-400 truncate">
                        {agent.englishName}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{agent.role}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
