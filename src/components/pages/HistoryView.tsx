import { useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp } from 'lucide-react';
import { formatShortHour } from '../../shared/scheduler.ts';
import { SLOT_META, type WorkspaceState } from '../../shared/types.ts';
import { AnnouncementPanel } from '../AnnouncementPanel.tsx';

interface HistoryViewProps {
  workspace: WorkspaceState;
  onNavigateAssistant: () => void;
}

export function HistoryView({ workspace, onNavigateAssistant }: HistoryViewProps) {
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'applied' | 'no_solution'>('all');

  const items = workspace.history.filter((h) => {
    if (statusFilter === 'all') return true;
    return h.status === statusFilter;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <p className="text-sm text-[#77847B] tabular-nums">
            {workspace.history.length} total recorded{' '}
            {workspace.history.length === 1 ? 'event' : 'events'}
          </p>
        </div>

        <div className="inline-flex items-center gap-0.5 p-1 bg-white rounded-lg border border-[#E3EAE5] self-start sm:self-auto">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'applied', label: 'Applied' },
              { id: 'no_solution', label: 'No Solution' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                statusFilter === tab.id
                  ? 'bg-[#176B45] text-white'
                  : 'text-[#77847B] hover:text-[#24352B]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#E3EAE5] p-12 text-center">
          <h3 className="text-base font-semibold text-[#24352B]">
            No schedule changes found
          </h3>
          <p className="text-sm text-[#77847B] mt-1 max-w-md mx-auto">
            Report a disruption from the AI Assistant to see a chronological timeline of every
            proposal, modification, and student announcement here.
          </p>
          <button
            type="button"
            onClick={onNavigateAssistant}
            className="mt-5 px-4 py-2 text-sm font-medium text-white bg-[#176B45] hover:bg-[#125838] rounded-lg transition-colors whitespace-nowrap"
          >
            Report a Disruption
          </button>
        </div>
      ) : (
        <div className="relative pl-6 sm:pl-8 space-y-5">
          {/* Vertical hairline timeline */}
          <div
            aria-hidden="true"
            className="absolute left-2 sm:left-3 top-2 bottom-2 w-px bg-[#DCEFE3]"
          />

          {items.map((item) => {
            const isExpanded = expandedId === item.id;
            const statusText =
              item.status === 'applied'
                ? 'Applied'
                : item.status === 'no_solution'
                  ? 'No valid solution'
                  : 'No lectures impacted';
            const statusClass =
              item.status === 'applied'
                ? 'text-[#267A54]'
                : item.status === 'no_solution'
                  ? 'text-[#C34F4F]'
                  : 'text-[#77847B]';

            return (
              <div key={item.id} className="relative">
                {/* Timeline node */}
                <span
                  aria-hidden="true"
                  className={`absolute -left-[21px] sm:-left-[25px] top-6 w-2.5 h-2.5 rounded-full border-2 border-white ${
                    item.status === 'applied'
                      ? 'bg-[#176B45]'
                      : item.status === 'no_solution'
                        ? 'bg-[#C34F4F]'
                        : 'bg-[#77847B]'
                  }`}
                />

                <div className="bg-white rounded-xl border border-[#E3EAE5] overflow-hidden">
                  <div className="p-5 sm:p-6">
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                      <div>
                        <p className="text-[15px] font-semibold text-[#24352B]">
                          &ldquo;{item.disruptionMessage}&rdquo;
                        </p>
                        <p className="text-xs text-[#77847B] mt-1 tabular-nums">
                          {new Date(item.createdAt).toLocaleString([], {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })}{' '}
                          · {item.resourceName} ({formatShortHour(item.startTime)}–
                          {formatShortHour(item.endTime)}) ·{' '}
                          {item.parserSource === 'gemini' ? 'Gemini AI' : 'Local Parser'}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-semibold whitespace-nowrap shrink-0 ${statusClass}`}
                      >
                        {statusText}
                      </span>
                    </div>

                    {item.changes.length > 0 && (
                      <div className="mt-4 pt-4 border-t border-[#E3EAE5] space-y-3">
                        {item.changes.map((c, idx) => (
                          <div key={`${item.id}-${c.lectureId}-${idx}`} className="text-sm">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold text-[#24352B]">
                                {c.className} · {c.subject}
                              </span>
                              <span className="font-mono text-xs text-[#77847B] tabular-nums">
                                {SLOT_META[c.timeSlot].label}
                              </span>
                            </div>

                            {c.resolved ? (
                              <div className="mt-1.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
                                <span className="inline-flex items-center gap-1.5 text-[#24352B]">
                                  <span className="text-[#77847B]">Faculty:</span>
                                  <span>{c.originalFaculty}</span>
                                  <ArrowRight className="w-3 h-3 text-[#176B45]" />
                                  <span className="font-semibold text-[#176B45]">
                                    {c.newFaculty}
                                  </span>
                                </span>
                                <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[#24352B]">
                                  <span className="font-sans text-[#77847B]">Room:</span>
                                  <span>{c.originalRoom}</span>
                                  <ArrowRight className="w-3 h-3 text-[#176B45]" />
                                  <span className="font-semibold text-[#176B45]">
                                    {c.newRoom}
                                  </span>
                                </span>
                              </div>
                            ) : (
                              <p className="mt-1 text-xs text-[#C34F4F]">
                                {c.conflictExplanation || c.reason}
                              </p>
                            )}

                            <p className="mt-1 text-xs text-[#77847B] leading-relaxed">
                              {c.reason}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    {item.changes.length === 0 && (
                      <p className="mt-3 text-sm text-[#77847B] leading-relaxed">
                        {item.summary}
                      </p>
                    )}

                    {item.announcements.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : item.id)}
                        className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#176B45] hover:underline"
                      >
                        {isExpanded ? (
                          <>
                            <ChevronUp className="w-3.5 h-3.5" />
                            Hide student announcements
                          </>
                        ) : (
                          <>
                            <ChevronDown className="w-3.5 h-3.5" />
                            View student announcements ({item.announcements.length})
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {isExpanded && item.announcements.length > 0 && (
                    <div className="border-t border-[#E3EAE5] bg-[#FAFDFB] p-5">
                      <AnnouncementPanel
                        announcements={item.announcements}
                        title="Saved Announcements"
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
