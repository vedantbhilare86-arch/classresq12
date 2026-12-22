import { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type { AnnouncementItem } from '../shared/types.ts';

interface AnnouncementPanelProps {
  announcements: AnnouncementItem[];
  title?: string;
}

export function AnnouncementPanel({
  announcements,
  title = 'Student Notice Generator',
}: AnnouncementPanelProps) {
  const [drafts, setDrafts] = useState<AnnouncementItem[]>(announcements);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  useEffect(() => {
    setDrafts(announcements);
  }, [announcements]);

  if (drafts.length === 0) return null;

  const handleCopy = async (text: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIndex(idx);
      window.setTimeout(() => setCopiedIndex(null), 2000);
    } catch {
      // Fallback for restricted clipboard contexts
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedIndex(idx);
      window.setTimeout(() => setCopiedIndex(null), 2000);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-[#E3EAE5] overflow-hidden">
      <div className="px-6 py-4 border-b border-[#E3EAE5]">
        <h3 className="text-[15px] font-semibold text-[#24352B]">{title}</h3>
        <p className="text-xs text-[#77847B] mt-0.5">
          Edit announcements before sharing with affected classes
        </p>
      </div>

      <div className="divide-y divide-[#E3EAE5]">
        {drafts.map((item, idx) => (
          <div key={`${item.className}-${idx}`} className="p-6">
            <div className="flex items-center justify-between gap-3 mb-3">
              <div className="text-sm font-semibold text-[#176B45]">
                Notice for {item.className}
              </div>
              <button
                type="button"
                onClick={() => handleCopy(item.message, idx)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#176B45] bg-[#EDF6F0] hover:bg-[#DCEFE3] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {copiedIndex === idx ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy Announcement
                  </>
                )}
              </button>
            </div>
            <textarea
              value={item.message}
              onChange={(e) => {
                const value = e.target.value;
                setDrafts((prev) =>
                  prev.map((d, i) => (i === idx ? { ...d, message: value } : d))
                );
              }}
              rows={5}
              aria-label={`Student announcement for ${item.className}`}
              className="w-full rounded-lg border border-[#E3EAE5] bg-[#FAFDFB] px-4 py-3 text-sm text-[#24352B] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#176B45]/20 focus:border-[#176B45] resize-y"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
