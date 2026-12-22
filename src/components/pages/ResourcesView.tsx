import { useState } from 'react';
import { SLOT_META, TIME_SLOTS, type TimeSlot, type WorkspaceState } from '../../shared/types.ts';

interface ResourcesViewProps {
  workspace: WorkspaceState;
  onToggleSlot: (
    resourceId: number,
    resourceType: 'faculty' | 'room',
    nextUnavailable: TimeSlot[],
    reason: string | null
  ) => Promise<void>;
}

export function ResourcesView({ workspace, onToggleSlot }: ResourcesViewProps) {
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const { faculty, rooms, lectures } = workspace;

  const handleToggle = async (
    resourceId: number,
    resourceType: 'faculty' | 'room',
    slot: TimeSlot,
    currentUnavailable: TimeSlot[],
    resourceName: string
  ) => {
    const key = `${resourceType}-${resourceId}-${slot}`;
    setBusyKey(key);
    try {
      const isCurrentlyBlocked = currentUnavailable.includes(slot);
      const nextUnavailable = isCurrentlyBlocked
        ? currentUnavailable.filter((s) => s !== slot)
        : [...currentUnavailable, slot];
      await onToggleSlot(
        resourceId,
        resourceType,
        nextUnavailable,
        nextUnavailable.length > 0 ? `${resourceName} marked unavailable by admin` : null
      );
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Faculty Roster */}
      <section className="bg-white rounded-xl border border-[#E3EAE5] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E3EAE5]">
          <h2 className="text-[15px] font-semibold text-[#24352B]">
            Faculty Members
          </h2>
          <p className="text-xs text-[#77847B] mt-0.5 tabular-nums">
            {faculty.length} faculty members · Click any slot to mark unavailable or restore availability
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-[#E3EAE5] bg-[#FAFDFB] text-xs font-medium text-[#77847B]">
                <th className="py-3 px-6">Faculty</th>
                <th className="py-3 px-4">Subjects</th>
                {TIME_SLOTS.map((slot) => (
                  <th key={slot} className="py-3 px-4 font-mono tabular-nums">
                    {SLOT_META[slot].shortLabel}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3EAE5] text-sm">
              {faculty.map((member) => (
                <tr key={member.id} className="hover:bg-[#F8FBF9] transition-colors">
                  <td className="py-4 px-6">
                    <div className="font-semibold text-[#24352B]">{member.name}</div>
                    <div className="text-xs text-[#77847B]">{member.department}</div>
                  </td>
                  <td className="py-4 px-4 text-xs text-[#24352B]">
                    {member.subjects.join(' · ')}
                  </td>
                  {TIME_SLOTS.map((slot) => {
                    const isBaseAvailable = member.availableSlots.includes(slot);
                    const isBlocked = member.unavailableSlots.includes(slot);
                    const assigned = lectures.find(
                      (l) =>
                        l.timeSlot === slot &&
                        l.facultyName.toLowerCase() === member.name.toLowerCase()
                    );
                    const key = `faculty-${member.id}-${slot}`;

                    let label = 'Off-duty';
                    let style = 'bg-[#F6F8F7] text-[#77847B] border-[#E3EAE5]';
                    if (isBlocked) {
                      label = 'Unavailable';
                      style = 'bg-[#FCECEC] text-[#C34F4F] border-[#EFCFCF]';
                    } else if (assigned) {
                      label = `${assigned.className} ${assigned.subject}`;
                      style = 'bg-[#EDF6F0] text-[#176B45] border-[#DCEFE3]';
                    } else if (isBaseAvailable) {
                      label = 'Available';
                      style = 'bg-white text-[#267A54] border-[#DCEFE3] hover:bg-[#EDF6F0]';
                    }

                    return (
                      <td key={slot} className="py-4 px-4">
                        <button
                          type="button"
                          disabled={busyKey === key || (!isBaseAvailable && !isBlocked)}
                          onClick={() =>
                            handleToggle(
                              member.id,
                              'faculty',
                              slot,
                              member.unavailableSlots,
                              member.name
                            )
                          }
                          className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-60 ${style}`}
                        >
                          {label}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Classrooms & Laboratories */}
      <section className="bg-white rounded-xl border border-[#E3EAE5] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E3EAE5]">
          <h2 className="text-[15px] font-semibold text-[#24352B]">
            Classrooms &amp; Laboratories
          </h2>
          <p className="text-xs text-[#77847B] mt-0.5 tabular-nums">
            {rooms.length} spaces · Lab sessions can only be scheduled in laboratories
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-[#E3EAE5] bg-[#FAFDFB] text-xs font-medium text-[#77847B]">
                <th className="py-3 px-6">Room</th>
                <th className="py-3 px-4">Type &amp; Capacity</th>
                {TIME_SLOTS.map((slot) => (
                  <th key={slot} className="py-3 px-4 font-mono tabular-nums">
                    {SLOT_META[slot].shortLabel}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3EAE5] text-sm">
              {rooms.map((room) => (
                <tr key={room.id} className="hover:bg-[#F8FBF9] transition-colors">
                  <td className="py-4 px-6 font-mono font-semibold text-[#24352B] whitespace-nowrap">
                    {room.name}
                  </td>
                  <td className="py-4 px-4 text-xs text-[#77847B] tabular-nums whitespace-nowrap">
                    {room.type === 'lab' ? 'Laboratory' : 'Classroom'} · {room.capacity} seats
                  </td>
                  {TIME_SLOTS.map((slot) => {
                    const isBaseAvailable = room.availableSlots.includes(slot);
                    const isBlocked = room.unavailableSlots.includes(slot);
                    const assigned = lectures.find(
                      (l) =>
                        l.timeSlot === slot &&
                        l.roomName.toLowerCase() === room.name.toLowerCase()
                    );
                    const key = `room-${room.id}-${slot}`;

                    let label = 'Reserved';
                    let style = 'bg-[#F6F8F7] text-[#77847B] border-[#E3EAE5]';
                    if (isBlocked) {
                      label = 'Unavailable';
                      style = 'bg-[#FCECEC] text-[#C34F4F] border-[#EFCFCF]';
                    } else if (assigned) {
                      label = `${assigned.className} ${assigned.subject}`;
                      style = 'bg-[#EDF6F0] text-[#176B45] border-[#DCEFE3]';
                    } else if (isBaseAvailable) {
                      label = 'Open';
                      style = 'bg-white text-[#267A54] border-[#DCEFE3] hover:bg-[#EDF6F0]';
                    }

                    return (
                      <td key={slot} className="py-4 px-4">
                        <button
                          type="button"
                          disabled={busyKey === key || (!isBaseAvailable && !isBlocked)}
                          onClick={() =>
                            handleToggle(
                              room.id,
                              'room',
                              slot,
                              room.unavailableSlots,
                              room.name
                            )
                          }
                          className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-60 ${style}`}
                        >
                          {label}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
