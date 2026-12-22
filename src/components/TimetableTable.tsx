import { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { SLOT_META, type LectureRecord } from '../shared/types.ts';

interface TimetableTableProps {
  lectures: LectureRecord[];
  showFilters?: boolean;
  compact?: boolean;
  onReportDisruption?: (prefill: string) => void;
}

type FilterMode = 'all' | 'lecture' | 'lab' | 'modified';

export function TimetableTable({
  lectures,
  showFilters = true,
  compact = false,
  onReportDisruption,
}: TimetableTableProps) {
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [classFilter, setClassFilter] = useState<string>('all');

  const classes = useMemo(
    () => Array.from(new Set(lectures.map((l) => l.className))).sort(),
    [lectures]
  );

  const filteredLectures = useMemo(() => {
    return lectures.filter((l) => {
      if (classFilter !== 'all' && l.className !== classFilter) return false;
      if (filterMode === 'lecture' && l.type !== 'lecture') return false;
      if (filterMode === 'lab' && l.type !== 'lab') return false;
      if (filterMode === 'modified' && !l.isModified) return false;
      return true;
    });
  }, [lectures, filterMode, classFilter]);

  const modifiedCount = lectures.filter((l) => l.isModified).length;

  return (
    <div className="bg-white rounded-xl border border-[#E3EAE5] overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-5 py-4 border-b border-[#E3EAE5]">
        <div>
          <h2 className="text-[15px] font-semibold text-[#24352B]">
            Today&apos;s Timetable
          </h2>
          <p className="text-xs text-[#77847B] mt-0.5 tabular-nums">
            {lectures.length} scheduled sessions
            {modifiedCount > 0 ? ` · ${modifiedCount} updated today` : ''}
          </p>
        </div>

        {showFilters && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-0.5 p-1 bg-[#F1F7F3] rounded-lg border border-[#E3EAE5]">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'lecture', label: 'Lectures' },
                  { id: 'lab', label: 'Labs' },
                  { id: 'modified', label: 'Updated' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterMode(tab.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    filterMode === tab.id
                      ? 'bg-white text-[#176B45] shadow-xs'
                      : 'text-[#77847B] hover:text-[#24352B]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {classes.length > 1 && (
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                aria-label="Filter by class"
                className="h-8 px-2.5 text-xs font-medium bg-white border border-[#E3EAE5] rounded-lg text-[#24352B] focus:outline-none focus:ring-2 focus:ring-[#176B45]/20 focus:border-[#176B45]"
              >
                <option value="all">All Classes</option>
                {classes.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#E3EAE5] bg-[#FAFDFB] text-xs font-medium text-[#77847B]">
              <th className="py-3 px-5 whitespace-nowrap">Time</th>
              <th className="py-3 px-4 whitespace-nowrap">Class</th>
              <th className="py-3 px-4 whitespace-nowrap">Subject</th>
              <th className="py-3 px-4 whitespace-nowrap">Faculty</th>
              <th className="py-3 px-4 whitespace-nowrap">Room</th>
              <th className="py-3 px-4 whitespace-nowrap">Status</th>
              {!compact && onReportDisruption && (
                <th className="py-3 px-5 text-right whitespace-nowrap">Action</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E3EAE5] text-sm">
            {filteredLectures.length === 0 ? (
              <tr>
                <td
                  colSpan={compact || !onReportDisruption ? 6 : 7}
                  className="py-10 px-5 text-center"
                >
                  <p className="text-sm font-medium text-[#24352B]">
                    No sessions match the selected filter.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setFilterMode('all');
                      setClassFilter('all');
                    }}
                    className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#176B45] bg-[#EDF6F0] hover:bg-[#DCEFE3] rounded-lg transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset Filters
                  </button>
                </td>
              </tr>
            ) : (
              filteredLectures.map((lecture) => {
                const slotInfo = SLOT_META[lecture.timeSlot];
                const facultyChanged =
                  lecture.isModified &&
                  lecture.originalFaculty &&
                  lecture.originalFaculty !== lecture.facultyName;
                const roomChanged =
                  lecture.isModified &&
                  lecture.originalRoom &&
                  lecture.originalRoom !== lecture.roomName;

                return (
                  <tr
                    key={lecture.id}
                    className={`transition-colors ${
                      lecture.isModified
                        ? 'bg-[#EDF6F0] hover:bg-[#E4F2E9]'
                        : 'hover:bg-[#F8FBF9]'
                    }`}
                  >
                    <td className="py-3.5 px-5 font-mono text-xs text-[#24352B] tabular-nums whitespace-nowrap">
                      {slotInfo.label}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-[#24352B] whitespace-nowrap">
                      {lecture.className}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="font-medium text-[#24352B]">
                        {lecture.subject}
                      </span>
                      <span className="text-xs text-[#77847B] ml-2">
                        {lecture.type === 'lab' ? 'Lab' : 'Lecture'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="text-[#24352B] font-medium">
                        {lecture.facultyName}
                      </div>
                      {facultyChanged && (
                        <div className="text-[11px] text-[#267A54]">
                          Was {lecture.originalFaculty}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-[#24352B] tabular-nums whitespace-nowrap">
                      <div>{lecture.roomName}</div>
                      {roomChanged && (
                        <div className="text-[11px] font-sans text-[#267A54]">
                          Was {lecture.originalRoom}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {lecture.isModified ? (
                        <span className="text-xs font-medium text-[#267A54]">
                          Updated
                        </span>
                      ) : (
                        <span className="text-xs text-[#77847B]">Scheduled</span>
                      )}
                    </td>
                    {!compact && onReportDisruption && (
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            onReportDisruption(
                              `${lecture.facultyName} sir is absent between ${slotInfo.start} and ${slotInfo.end === 13 ? 1 : slotInfo.end}.`
                            )
                          }
                          className="text-xs font-medium text-[#176B45] hover:underline whitespace-nowrap"
                        >
                          Report issue
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
