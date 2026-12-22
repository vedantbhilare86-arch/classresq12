import { AlertCircle, ArrowRight, Check, CheckCircle2, Info, X } from 'lucide-react';
import { formatShortHour } from '../shared/scheduler.ts';
import { SLOT_META, type RescheduleProposal } from '../shared/types.ts';

interface ProposalCardProps {
  proposal: RescheduleProposal;
  isSubmitting?: boolean;
  onConfirm: (proposalId: number) => void;
  onCancel: (proposalId?: number) => void;
}

export function ProposalCard({
  proposal,
  isSubmitting = false,
  onConfirm,
  onCancel,
}: ProposalCardProps) {
  const { parsed, status } = proposal;
  const windowLabel =
    parsed.startTime && parsed.endTime
      ? `${formatShortHour(parsed.startTime)} to ${formatShortHour(parsed.endTime)}`
      : 'Not specified';

  // Ambiguous / Needs Clarification state
  if (status === 'needs_clarification') {
    return (
      <div className="bg-white rounded-xl border border-[#E3EAE5] p-6">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#EDF6F0] text-[#176B45] flex items-center justify-center shrink-0">
            <Info className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-semibold text-[#24352B]">
              Clarification Needed
            </h3>
            <p className="text-sm text-[#77847B] mt-1 leading-relaxed">
              {parsed.clarificationQuestion || proposal.summary}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onCancel(proposal.proposalId)}
            aria-label="Dismiss message"
            className="text-[#77847B] hover:text-[#24352B] p-1 rounded-md transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // No Valid Solution Found state
  if (status === 'no_solution') {
    return (
      <div className="bg-[#FCECEC] rounded-xl border border-[#EFCFCF] p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-white text-[#C34F4F] border border-[#EFCFCF] flex items-center justify-center shrink-0">
              <AlertCircle className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[#C34F4F] tracking-tight">
                NO VALID SOLUTION FOUND
              </h3>
              <p className="text-xs text-[#8D3838] mt-1">
                {parsed.resourceName} ({parsed.resourceType}) · {windowLabel} · Source:{' '}
                {parsed.parserSource === 'gemini' ? 'Gemini AI' : 'Local Parser'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onCancel(proposal.proposalId)}
            className="px-3 py-1.5 text-xs font-medium text-[#8D3838] hover:bg-white/70 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Dismiss
          </button>
        </div>

        <p className="text-sm text-[#5E2828] mt-4 leading-relaxed">
          {proposal.noSolutionExplanation ||
            'No conflict-free replacement exists for the affected sessions with current faculty and room availability.'}
        </p>

        {proposal.changes.length > 0 && (
          <div className="mt-5 pt-4 border-t border-[#EFCFCF] divide-y divide-[#EFCFCF]">
            {proposal.changes.map((c) => (
              <div key={c.lectureId} className="py-3 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-semibold text-[#5E2828]">
                    {c.className} · {c.subject}
                  </span>
                  <span className="font-mono text-xs text-[#8D3838] tabular-nums">
                    {SLOT_META[c.timeSlot].label}
                  </span>
                </div>
                <p className="text-xs text-[#8D3838] mt-1 leading-relaxed">
                  {c.conflictExplanation || c.reason}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // No lectures impacted, offer to record resource unavailability
  if (status === 'no_impact') {
    return (
      <div className="bg-white rounded-xl border border-[#E3EAE5] p-6">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#EDF6F0] text-[#267A54] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4.5 h-4.5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-semibold text-[#24352B]">
              No Scheduled Lectures Affected
            </h3>
            <p className="text-xs text-[#77847B] mt-0.5">
              {parsed.resourceName} ({parsed.resourceType}) · {windowLabel} · Source:{' '}
              {parsed.parserSource === 'gemini' ? 'Gemini AI' : 'Local Parser'}
            </p>
            <p className="text-sm text-[#24352B] mt-3 leading-relaxed">
              {proposal.summary}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              {proposal.proposalId && (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => onConfirm(proposal.proposalId!)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#176B45] hover:bg-[#125838] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Check className="w-4 h-4" />
                  Confirm Unavailability
                </button>
              )}
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => onCancel(proposal.proposalId)}
                className="px-4 py-2 text-sm font-medium text-[#24352B] bg-[#F1F7F3] hover:bg-[#DCEFE3] rounded-lg transition-colors whitespace-nowrap"
              >
                Cancel Proposal
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Valid Solution Preview Card
  return (
    <div className="bg-white rounded-xl border border-[#176B45]/30 overflow-hidden">
      <div className="px-6 py-4 bg-[#EDF6F0] border-b border-[#DCEFE3] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-[#123C2C]">
            Solution Preview
          </h3>
          <p className="text-xs text-[#267A54] mt-0.5">
            Validated with zero clashes · {parsed.resourceName} ({windowLabel}) ·{' '}
            {parsed.parserSource === 'gemini' ? 'Gemini AI' : 'Local Parser'}
          </p>
        </div>
        <span className="text-xs font-medium text-[#176B45] whitespace-nowrap">
          Pending confirmation
        </span>
      </div>

      <div className="divide-y divide-[#E3EAE5]">
        {proposal.changes.map((change) => (
          <div key={change.lectureId} className="px-6 py-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4 className="text-[15px] font-semibold text-[#24352B]">
                {change.className} — {change.subject}
              </h4>
              <span className="font-mono text-xs text-[#77847B] tabular-nums">
                {SLOT_META[change.timeSlot].label}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4 pt-4 border-t border-[#E3EAE5]">
              <div>
                <div className="text-xs text-[#77847B]">Faculty Assignment</div>
                <div className="mt-1 flex items-center gap-2 text-sm">
                  <span
                    className={
                      change.originalFaculty !== change.newFaculty
                        ? 'text-[#77847B] line-through'
                        : 'text-[#24352B] font-medium'
                    }
                  >
                    {change.originalFaculty}
                  </span>
                  {change.originalFaculty !== change.newFaculty && (
                    <>
                      <ArrowRight className="w-3.5 h-3.5 text-[#176B45] shrink-0" />
                      <span className="font-semibold text-[#176B45]">
                        {change.newFaculty}
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div>
                <div className="text-xs text-[#77847B]">Room Assignment</div>
                <div className="mt-1 flex items-center gap-2 text-sm font-mono tabular-nums">
                  <span
                    className={
                      change.originalRoom !== change.newRoom
                        ? 'text-[#77847B] line-through'
                        : 'text-[#24352B] font-medium'
                    }
                  >
                    {change.originalRoom}
                  </span>
                  {change.originalRoom !== change.newRoom && (
                    <>
                      <ArrowRight className="w-3.5 h-3.5 text-[#176B45] shrink-0" />
                      <span className="font-semibold text-[#176B45]">
                        {change.newRoom}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-4 text-xs text-[#77847B] leading-relaxed">
              <span className="font-medium text-[#24352B]">Reason: </span>
              {change.reason}
            </div>
          </div>
        ))}
      </div>

      <div className="px-6 py-4 bg-[#FAFDFB] border-t border-[#E3EAE5] flex flex-wrap items-center justify-end gap-3">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => onCancel(proposal.proposalId)}
          className="px-4 py-2 text-sm font-medium text-[#24352B] bg-white border border-[#E3EAE5] hover:bg-[#F1F7F3] rounded-lg transition-colors whitespace-nowrap"
        >
          Cancel Proposal
        </button>
        <button
          type="button"
          disabled={isSubmitting || !proposal.proposalId}
          onClick={() => proposal.proposalId && onConfirm(proposal.proposalId)}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#176B45] hover:bg-[#125838] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
        >
          <Check className="w-4 h-4" />
          {isSubmitting ? 'Applying...' : 'Confirm Changes'}
        </button>
      </div>
    </div>
  );
}
