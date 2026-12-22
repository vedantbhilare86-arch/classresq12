import { useState } from 'react';
import { ArrowRight, Send } from 'lucide-react';
import { EXAMPLE_DISRUPTIONS } from '../../shared/seedData.ts';
import type { RescheduleProposal, WorkspaceState } from '../../shared/types.ts';
import { ProposalCard } from '../ProposalCard.tsx';
import { TimetableTable } from '../TimetableTable.tsx';

interface DashboardViewProps {
  workspace: WorkspaceState;
  activeProposal: RescheduleProposal | null;
  isAnalyzing: boolean;
  isConfirming: boolean;
  onAnalyze: (message: string) => Promise<void>;
  onConfirm: (proposalId: number) => Promise<void>;
  onCancel: (proposalId?: number) => Promise<void>;
  onNavigate: (tab: 'timetable' | 'assistant' | 'history' | 'resources') => void;
  onQuickReport: (text: string) => void;
}

export function DashboardView({
  workspace,
  activeProposal,
  isAnalyzing,
  isConfirming,
  onAnalyze,
  onConfirm,
  onCancel,
  onNavigate,
  onQuickReport,
}: DashboardViewProps) {
  const [input, setInput] = useState('');
  const { stats, lectures, history, user } = workspace;

  const recentChanges = history.slice(0, 4);
  const firstName = user.displayName.split(' ')[0] || 'Administrator';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isAnalyzing) return;
    await onAnalyze(input.trim());
    setInput('');
  };

  return (
    <div className="space-y-6">
      {/* Welcome Row */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <h2 className="text-2xl font-semibold text-[#24352B] tracking-tight">
            Welcome back, {firstName}
          </h2>
          <p className="text-sm text-[#77847B] mt-1">
            {user.department} · {user.institution}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('assistant')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#176B45] hover:underline whitespace-nowrap shrink-0"
        >
          Open AI Assistant
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* 4 Summary Statistic Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-[#E3EAE5] p-5">
          <div className="text-xs font-medium text-[#77847B]">
            Total lectures today
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold text-[#24352B] tabular-nums">
            {stats.totalLectures}
          </div>
          <div className="mt-1.5 text-xs text-[#77847B]">
            {stats.modifiedLectures > 0
              ? `${stats.modifiedLectures} updated today`
              : 'All running on schedule'}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#E3EAE5] p-5">
          <div className="text-xs font-medium text-[#77847B]">
            Available faculty
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold text-[#24352B] tabular-nums">
            {stats.availableFaculty}
          </div>
          <div className="mt-1.5 text-xs text-[#77847B] tabular-nums">
            Of {stats.totalFaculty} total with open slots
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#E3EAE5] p-5">
          <div className="text-xs font-medium text-[#77847B]">
            Available classrooms &amp; labs
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold text-[#24352B] tabular-nums">
            {stats.availableRooms}
          </div>
          <div className="mt-1.5 text-xs text-[#77847B] tabular-nums">
            {stats.availableClassrooms} classrooms · {stats.availableLabs}{' '}
            {stats.availableLabs === 1 ? 'lab' : 'labs'} free
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#E3EAE5] p-5">
          <div className="text-xs font-medium text-[#77847B]">
            Total schedule changes
          </div>
          <div className="mt-2 font-mono text-3xl font-semibold text-[#176B45] tabular-nums">
            {stats.totalChanges}
          </div>
          <div className="mt-1.5 text-xs text-[#77847B]">
            Confirmed and persisted
          </div>
        </div>
      </div>

      {/* Inline AI Disruption Reporting Section */}
      <div className="bg-white rounded-xl border border-[#E3EAE5] p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <h3 className="text-[15px] font-semibold text-[#24352B]">
              Report a Disruption
            </h3>
            <p className="text-xs text-[#77847B] mt-0.5">
              Describe a faculty absence or room issue to compute a clash-free reassignment
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Describe the timetable issue in simple English..."
            aria-label="Describe the timetable issue in simple English"
            className="flex-1 h-11 px-4 rounded-lg border border-[#E3EAE5] bg-[#FAFDFB] text-sm text-[#24352B] placeholder:text-[#77847B] focus:outline-none focus:ring-2 focus:ring-[#176B45]/20 focus:border-[#176B45]"
          />
          <button
            type="submit"
            disabled={isAnalyzing || !input.trim()}
            className="h-11 px-5 inline-flex items-center justify-center gap-2 rounded-lg bg-[#176B45] hover:bg-[#125838] disabled:opacity-60 text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Send className="w-4 h-4" />
            {isAnalyzing ? 'Analyzing...' : 'Find Solution'}
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
          <span className="text-[#77847B]">Examples:</span>
          {EXAMPLE_DISRUPTIONS.slice(0, 3).map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => setInput(ex)}
              className="text-[#176B45] hover:underline text-left"
            >
              {ex}
            </button>
          ))}
        </div>
      </div>

      {activeProposal && (
        <ProposalCard
          proposal={activeProposal}
          isSubmitting={isConfirming}
          onConfirm={onConfirm}
          onCancel={onCancel}
        />
      )}

      {/* Main Split: Timetable + Recent Schedule Changes */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8">
          <TimetableTable
            lectures={lectures}
            showFilters={false}
            compact={false}
            onReportDisruption={onQuickReport}
          />
        </div>

        <div className="xl:col-span-4 bg-white rounded-xl border border-[#E3EAE5] overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#E3EAE5]">
            <h3 className="text-[15px] font-semibold text-[#24352B]">
              Recent Schedule Changes
            </h3>
            {history.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('history')}
                className="text-xs font-medium text-[#176B45] hover:underline whitespace-nowrap"
              >
                View all
              </button>
            )}
          </div>

          {recentChanges.length === 0 ? (
            <div className="p-6 text-center">
              <p className="text-sm font-medium text-[#24352B]">
                No changes recorded yet
              </p>
              <p className="text-xs text-[#77847B] mt-1 leading-relaxed">
                Confirmed rescheduling updates and conflict checks will appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#E3EAE5]">
              {recentChanges.map((item) => (
                <div key={item.id} className="px-5 py-4">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-[#24352B] leading-snug">
                      {item.disruptionMessage}
                    </p>
                    <span
                      className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                        item.status === 'applied'
                          ? 'text-[#267A54]'
                          : item.status === 'no_solution'
                            ? 'text-[#C34F4F]'
                            : 'text-[#77847B]'
                      }`}
                    >
                      {item.status === 'applied'
                        ? 'Applied'
                        : item.status === 'no_solution'
                          ? 'No solution'
                          : 'No impact'}
                    </span>
                  </div>
                  <p className="text-xs text-[#77847B] mt-1 leading-relaxed">
                    {item.summary}
                  </p>
                  <p className="text-[11px] font-mono text-[#77847B] mt-1.5 tabular-nums">
                    {new Date(item.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}{' '}
                    · {item.resourceName}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
