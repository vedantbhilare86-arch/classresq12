import { useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import { formatShortHour } from '../../shared/scheduler.ts';
import { EXAMPLE_DISRUPTIONS } from '../../shared/seedData.ts';
import type {
  AnnouncementItem,
  RescheduleProposal,
  WorkspaceState,
} from '../../shared/types.ts';
import { AnnouncementPanel } from '../AnnouncementPanel.tsx';
import { ProposalCard } from '../ProposalCard.tsx';
import { TimetableTable } from '../TimetableTable.tsx';

interface AssistantViewProps {
  workspace: WorkspaceState;
  prefillMessage: string;
  onClearPrefill: () => void;
  activeProposal: RescheduleProposal | null;
  latestAnnouncements: AnnouncementItem[];
  isAnalyzing: boolean;
  isConfirming: boolean;
  onAnalyze: (message: string) => Promise<void>;
  onConfirm: (proposalId: number) => Promise<void>;
  onCancel: (proposalId?: number) => Promise<void>;
}

export function AssistantView({
  workspace,
  prefillMessage,
  onClearPrefill,
  activeProposal,
  latestAnnouncements,
  isAnalyzing,
  isConfirming,
  onAnalyze,
  onConfirm,
  onCancel,
}: AssistantViewProps) {
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (prefillMessage) {
      setMessage(prefillMessage);
      onClearPrefill();
    }
  }, [prefillMessage, onClearPrefill]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || isAnalyzing) return;
    await onAnalyze(message.trim());
  };

  return (
    <div className="space-y-6">
      {/* Main Reporting Form */}
      <div className="bg-white rounded-xl border border-[#E3EAE5] p-6">
        <h2 className="text-xl font-semibold text-[#24352B] tracking-tight">
          Report a Disruption
        </h2>
        <p className="text-sm text-[#77847B] mt-1 max-w-2xl">
          Describe faculty leave, classroom closures, or lab equipment issues in natural language.
          AI extracts the structured disruption parameters, and the independent scheduling engine
          validates every clash before any change is applied.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={3}
              placeholder="Describe the timetable issue in simple English..."
              aria-label="Report a timetable disruption"
              className="w-full rounded-xl border border-[#E3EAE5] bg-[#FAFDFB] px-4 py-3 text-sm text-[#24352B] placeholder:text-[#77847B] focus:outline-none focus:ring-2 focus:ring-[#176B45]/20 focus:border-[#176B45] resize-none"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="text-xs text-[#77847B]">
              Uses latest saved schedule ({workspace.lectures.length} sessions ·{' '}
              {workspace.stats.totalChanges} confirmed changes)
            </div>
            <button
              type="submit"
              disabled={isAnalyzing || !message.trim()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#176B45] hover:bg-[#125838] disabled:opacity-60 text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" />
              {isAnalyzing ? 'Analyzing Disruption...' : 'Analyze & Propose Solution'}
            </button>
          </div>
        </form>

        {/* Example Scenarios */}
        <div className="mt-6 pt-5 border-t border-[#E3EAE5]">
          <div className="text-xs font-medium text-[#77847B] mb-3">
            Try an example scenario
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {EXAMPLE_DISRUPTIONS.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => setMessage(example)}
                className="text-left px-4 py-2.5 rounded-lg border border-[#E3EAE5] bg-[#FAFDFB] hover:bg-[#EDF6F0] hover:border-[#DCEFE3] text-sm text-[#24352B] transition-colors"
              >
                {example}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Extracted Structured JSON Summary */}
      {activeProposal && !activeProposal.parsed.needsClarification && (
        <div className="bg-white rounded-xl border border-[#E3EAE5] p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
            <h3 className="text-[15px] font-semibold text-[#24352B]">
              Extracted Disruption Parameters
            </h3>
            <span className="text-xs text-[#77847B]">
              Parsed via{' '}
              {activeProposal.parsed.parserSource === 'gemini'
                ? 'Gemini AI'
                : 'Local Fallback Parser'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
            <div>
              <div className="text-xs text-[#77847B]">Unavailable Resource</div>
              <div className="font-semibold text-[#24352B] mt-1">
                {activeProposal.parsed.resourceName}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#77847B]">Resource Type</div>
              <div className="font-medium text-[#24352B] mt-1 capitalize">
                {activeProposal.parsed.resourceType}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#77847B]">Time Window</div>
              <div className="font-mono text-xs text-[#24352B] mt-1.5 tabular-nums">
                {activeProposal.parsed.startTime && activeProposal.parsed.endTime
                  ? `${formatShortHour(activeProposal.parsed.startTime)} – ${formatShortHour(
                      activeProposal.parsed.endTime
                    )}`
                  : 'All day'}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#77847B]">Affected Lectures</div>
              <div className="font-mono text-sm font-semibold text-[#24352B] mt-1 tabular-nums">
                {activeProposal.affectedLectures.length}
              </div>
            </div>
          </div>

          <details className="mt-4 pt-3 border-t border-[#E3EAE5]">
            <summary className="text-xs font-medium text-[#176B45] cursor-pointer select-none">
              View structured JSON output
            </summary>
            <pre className="mt-3 p-4 rounded-lg bg-[#F1F7F3] text-xs font-mono text-[#24352B] overflow-x-auto leading-relaxed">
              {JSON.stringify(
                {
                  unavailableResource: activeProposal.parsed.resourceName,
                  resourceType: activeProposal.parsed.resourceType,
                  startTime: activeProposal.parsed.startTime,
                  endTime: activeProposal.parsed.endTime,
                  affectedSlots: activeProposal.parsed.affectedSlots,
                  affectedLectures: activeProposal.affectedLectures.map((l) => ({
                    time: l.timeSlot,
                    class: l.className,
                    subject: l.subject,
                    faculty: l.facultyName,
                    room: l.roomName,
                    type: l.type,
                  })),
                },
                null,
                2
              )}
            </pre>
          </details>
        </div>
      )}

      {/* Solution Preview / Error / Clarification Card */}
      {activeProposal && (
        <ProposalCard
          proposal={activeProposal}
          isSubmitting={isConfirming}
          onConfirm={onConfirm}
          onCancel={onCancel}
        />
      )}

      {/* Student Notice Generator after confirmation */}
      {latestAnnouncements.length > 0 && (
        <AnnouncementPanel announcements={latestAnnouncements} />
      )}

      {/* Current Live Timetable reference */}
      <TimetableTable lectures={workspace.lectures} showFilters={false} compact />
    </div>
  );
}
