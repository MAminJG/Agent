import { useState, useEffect } from 'react';
import { LogOut, Save, CheckCircle2 } from 'lucide-react';
import type { UserProfile } from '../types';

interface ProfileViewProps {
  profile: UserProfile;
  onSaveProfile: (updates: {
    displayName: string;
    roleTitle: string;
    researchInterests: string;
    preferredLanguage: 'fa' | 'en';
  }) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function ProfileView({ profile, onSaveProfile, onSignOut }: ProfileViewProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [roleTitle, setRoleTitle] = useState(profile.roleTitle ?? 'مدیرعامل (CEO)');
  const [researchInterests, setResearchInterests] = useState(profile.researchInterests ?? '');
  const [preferredLanguage, setPreferredLanguage] = useState<'fa' | 'en'>(
    profile.preferredLanguage
  );
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setRoleTitle(profile.roleTitle ?? 'مدیرعامل (CEO)');
    setResearchInterests(profile.researchInterests ?? '');
    setPreferredLanguage(profile.preferredLanguage);
  }, [profile]);

  async function handleSave() {
    setSaving(true);
    setSaved(false);
    try {
      await onSaveProfile({
        displayName: displayName.trim() || 'مدیرعامل',
        roleTitle: roleTitle.trim(),
        researchInterests: researchInterests.trim(),
        preferredLanguage,
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="pb-4 border-b border-slate-100">
          <h1 className="text-lg font-bold text-slate-900">پروفایل و حافظه تخصصی مدیرعامل</h1>
          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
            اطلاعات تخصصی که اینجا ثبت می‌کنید، هنگام اجرای مأموریت‌ها به‌عنوان زمینه کاری به Agentها
            منتقل می‌شود تا فرصت‌های دکتری، شغلی و تجاری دقیقاً متناسب با سابقه شما پیدا شوند.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">نام نمایشی</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={120}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">سمت</label>
            <input
              type="text"
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
              maxLength={120}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              ایمیل حساب گوگل
            </label>
            <input
              type="text"
              value={profile.email ?? '—'}
              disabled
              dir="ltr"
              className="w-full px-3.5 py-2 text-sm border border-slate-200 bg-slate-50 text-slate-500 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              زبان ترجیحی گزارش
            </label>
            <select
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value as 'fa' | 'en')}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="fa">فارسی</option>
              <option value="en">انگلیسی</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            علایق پژوهشی، مهارت‌ها و اولویت‌های کسب‌وکار (زمینه کاری Agentها)
          </label>
          <textarea
            rows={5}
            value={researchInterests}
            onChange={(e) => setResearchInterests(e.target.value)}
            maxLength={1500}
            placeholder="مثال: کارشناسی ارشد مهندسی، علاقه‌مند به سیستم‌های چندعاملی، تحلیل داده و اتوماسیون فرآیندهای کسب‌وکار. تمرکز روی فاند کامل در اروپا یا پروژه‌های مشاوره‌ای بین‌المللی."
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg leading-relaxed"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
          {saved ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="w-4 h-4" />
              تغییرات ذخیره شد
            </span>
          ) : (
            <span className="text-xs text-slate-400">
              داده‌ها به‌صورت خصوصی فقط برای حساب شما ذخیره می‌شوند.
            </span>
          )}

          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'در حال ذخیره...' : 'ذخیره تنظیمات'}
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900">خروج از حساب کاربری</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            پس از خروج، دسترسی به مأموریت‌ها و اسناد خصوصی شما بسته می‌شود.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void onSignOut()}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-red-700 bg-white border border-slate-300 rounded-lg hover:bg-red-50 hover:border-red-200 cursor-pointer whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          خروج از حساب
        </button>
      </div>
    </div>
  );
}
