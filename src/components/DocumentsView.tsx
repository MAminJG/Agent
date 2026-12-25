import { useState } from 'react';
import {
  FileText,
  Plus,
  Search,
  Copy,
  Check,
  Download,
  Trash2,
  CheckCircle2,
  X,
} from 'lucide-react';
import { DOC_TYPE_LABELS } from '../constants/agents';
import { downloadTextFile, formatPersianDate } from '../lib/exportUtils';
import type { DocType, WorkspaceDocument } from '../types';

interface DocumentsViewProps {
  documents: WorkspaceDocument[];
  onCreateDocument: (payload: {
    title: string;
    docType: DocType;
    content: string;
    verificationStatus: 'verified' | 'unverified' | 'mixed';
  }) => Promise<void>;
  onApproveDocument: (docId: string) => Promise<void>;
  onDeleteDocument: (docId: string) => Promise<void>;
}

export function DocumentsView({
  documents,
  onCreateDocument,
  onApproveDocument,
  onDeleteDocument,
}: DocumentsViewProps) {
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'all' | DocType>('all');
  const [selectedId, setSelectedId] = useState<string | null>(documents[0]?.id ?? null);
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<DocType>('external_note');
  const [newContent, setNewContent] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = documents.filter((d) => {
    const matchesType = filterType === 'all' || d.docType === filterType;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q || d.title.toLowerCase().includes(q) || d.content.toLowerCase().includes(q);
    return matchesType && matchesSearch;
  });

  const selected = filtered.find((d) => d.id === selectedId) ?? filtered[0] ?? null;

  async function handleCreate() {
    if (newTitle.trim().length < 2 || !newContent.trim()) return;
    await onCreateDocument({
      title: newTitle.trim(),
      docType: newType,
      content: newContent.trim(),
      verificationStatus: 'unverified',
    });
    setNewTitle('');
    setNewContent('');
    setCreating(false);
  }

  function handleCopy(text: string, id: string) {
    void navigator.clipboard.writeText(text).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جست‌وجو در اسناد و پیش‌نویس‌ها..."
              className="w-full pr-9 pl-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
            {(
              [
                { id: 'all', label: 'همه' },
                { id: 'report', label: 'گزارش‌ها' },
                { id: 'correspondence_draft', label: 'پیش‌نویس‌ها' },
                { id: 'qc_audit', label: 'ممیزی QC' },
                { id: 'external_note', label: 'یادداشت / خارجی' },
              ] as Array<{ id: 'all' | DocType; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilterType(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filterType === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setCreating((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          {creating ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
          {creating ? 'بستن فرم' : 'ثبت سند یا تحلیل خارجی'}
        </button>
      </div>

      {creating && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-bold text-slate-900">ثبت سند، یادداشت یا خروجی ChatGPT</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              maxLength={200}
              placeholder="عنوان سند"
              className="sm:col-span-2 px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value as DocType)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="external_note">یادداشت / خروجی خارجی</option>
              <option value="correspondence_draft">پیش‌نویس مکاتبه</option>
              <option value="report">گزارش مدیریتی</option>
              <option value="qc_audit">گزارش کنترل کیفیت</option>
            </select>
          </div>
          <textarea
            rows={5}
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            maxLength={30000}
            placeholder="متن سند یا تحلیل دریافتی را اینجا وارد کنید..."
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg leading-relaxed"
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => void handleCreate()}
              disabled={newTitle.trim().length < 2 || !newContent.trim()}
              className="px-5 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
            >
              ذخیره در آرشیو
            </button>
          </div>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <FileText className="w-8 h-8 text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-900 mb-1">هنوز سندی در این بخش نیست</p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            پس از اجرای مأموریت‌ها می‌توانید گزارش‌ها، ممیزی‌های کنترل کیفیت یا پیش‌نویس مکاتبات را
            اینجا آرشیو و مدیریت کنید.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 text-xs font-semibold text-slate-600 tabular-nums">
              {filtered.length} سند ثبت‌شده
            </div>
            <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
              {filtered.map((docItem) => {
                const active = selected?.id === docItem.id;
                return (
                  <button
                    key={docItem.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(docItem.id);
                      setConfirmDeleteId(null);
                    }}
                    className={`w-full text-right px-4 py-3.5 transition-colors cursor-pointer ${
                      active ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {docItem.title}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 mt-1 tabular-nums">
                      <span>{DOC_TYPE_LABELS[docItem.docType]}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          docItem.approvalStatus === 'approved'
                            ? 'text-emerald-700 font-medium'
                            : 'text-slate-500'
                        }
                      >
                        {docItem.approvalStatus === 'approved'
                          ? 'تأیید‌شده'
                          : docItem.approvalStatus === 'rejected'
                            ? 'رد‌شده'
                            : 'پیش‌نویس'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatPersianDate(docItem.updatedAt)}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {selected && (
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                    <span>{DOC_TYPE_LABELS[selected.docType]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">
                      {selected.verificationStatus === 'verified'
                        ? 'VERIFIED'
                        : selected.verificationStatus === 'mixed'
                          ? 'MIXED'
                          : 'UNVERIFIED'}
                    </span>
                  </div>
                  <h2 className="text-lg font-bold text-slate-900">{selected.title}</h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy(selected.content, selected.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                  >
                    {copiedId === selected.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedId === selected.id ? 'کپی شد' : 'کپی'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(`doc-${selected.id}.md`, selected.content)
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    دانلود
                  </button>
                </div>
              </div>

              <pre className="whitespace-pre-wrap font-sans text-sm text-slate-700 leading-[1.85] max-h-[420px] overflow-y-auto" dir="auto">
                {selected.content}
              </pre>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
                {selected.approvalStatus !== 'approved' ? (
                  <button
                    type="button"
                    onClick={() => void onApproveDocument(selected.id)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 cursor-pointer whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    تأیید نهایی سند
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="w-4 h-4" />
                    تأیید نهایی شده و قفل‌شده
                  </span>
                )}

                {confirmDeleteId !== selected.id ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(selected.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    حذف
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        void onDeleteDocument(selected.id);
                        setConfirmDeleteId(null);
                      }}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-red-700 rounded-lg hover:bg-red-800 cursor-pointer"
                    >
                      تأیید حذف
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      انصراف
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
