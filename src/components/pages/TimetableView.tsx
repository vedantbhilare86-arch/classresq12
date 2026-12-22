import { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { SLOT_META, TIME_SLOTS, type WorkspaceState } from '../../shared/types.ts';
import { TimetableTable } from '../TimetableTable.tsx';

interface TimetableViewProps {
  workspace: WorkspaceState;
  onQuickReport: (prefill: string) => void;
}

export function TimetableView({ workspace, onQuickReport }: TimetableViewProps) {
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const { lectures, validationIssues } = workspace;

  const classes = useMemo(
    () => Array.from(new Set(lectures.map((l) => l.className))).sort(),
    [lectures]
  );

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <p className="text-sm text-[#77847B]">
            {validationIssues.length === 0 ? (
              <span className="inline-flex items-center gap-1.5 text-[#267A54] font-medium">
                <CheckCircle2 className="w-4 h-4" />
                Timetable validated — zero conflicts detected
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[#C34F4F] font-medium">
                <AlertCircle className="w-4 h-4" />
                {validationIssues.length}{' '}
                {validationIssues.length === 1 ? 'conflict' : 'conflicts'} detected
              </span>
            )}
          </p>
        </div>

        <div className="inline-flex items-center gap-0.5 p-1 bg-white rounded-lg border border-[#E3EAE5] self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              viewMode === 'table'
                ? 'bg-[#176B45] text-white'
                : 'text-[#77847B] hover:text-[#24352B]'
            }`}
          >
            List View
          </button>
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              viewMode === 'grid'
                ? 'bg-[#176B45] text-white'
                : 'text-[#77847B] hover:text-[#24352B]'
            }`}
          >
            Matrix Grid
          </button>
        </div>
      </div>

      {validationIssues.length > 0 && (
        <div className="bg-[#FCECEC] rounded-xl border border-[#EFCFCF] p-4 space-y-1.5">
          {validationIssues.map((issue, idx) => (
            <p key={idx} className="text-sm text-[#8D3838]">
              {issue.message}
            </p>
          ))}
        </div>
      )}

      {viewMode === 'table' ? (
        <TimetableTable
          lectures={lectures}
          showFilters
          onReportDisruption={onQuickReport}
        />
      ) : (
        <div className="bg-white rounded-xl border border-[#E3EAE5] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left min-w-[640px]">
              <thead>
                <tr className="bg-[#FAFDFB] border-b border-[#E3EAE5] text-xs font-medium text-[#77847B]">
                  <th className="py-3.5 px-5 w-44">Time Slot</th>
                  {classes.map((cls) => (
                    <th key={cls} className="py-3.5 px-5 border-l border-[#E3EAE5]">
                      {cls}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3EAE5]">
                {TIME_SLOTS.map((slot) => (
                  <tr key={slot}>
                    <td className="py-5 px-5 font-mono text-xs text-[#24352B] tabular-nums align-top whitespace-nowrap">
                      {SLOT_META[slot].label}
                    </td>
                    {classes.map((cls) => {
                      const entry = lectures.find(
                        (l) => l.timeSlot === slot && l.className === cls
                      );
                      if (!entry) {
                        return (
                          <td
                            key={cls}
                            className="py-5 px-5 border-l border-[#E3EAE5] text-xs text-[#77847B] align-top"
                          >
                            Free period
                          </td>
                        );
                      }
                      return (
                        <td
                          key={cls}
                          className={`py-4 px-5 border-l border-[#E3EAE5] align-top ${
                            entry.isModified ? 'bg-[#EDF6F0]' : ''
                          }`}
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-sm font-semibold text-[#24352B]">
                              {entry.subject}
                            </span>
                            {entry.isModified && (
                              <span className="text-[11px] font-medium text-[#267A54]">
                                Updated
                              </span>
                            )}
                          </div>
                          <div className="mt-1 text-xs text-[#77847B]">
                            {entry.facultyName} · {entry.roomName} ·{' '}
                            {entry.type === 'lab' ? 'Lab' : 'Lecture'}
                          </div>
                          {entry.isModified && entry.originalFaculty && (
                            <div className="mt-1 text-[11px] text-[#267A54]">
                              Previously {entry.originalFaculty} in {entry.originalRoom}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
