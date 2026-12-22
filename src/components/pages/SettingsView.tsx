import { useState } from 'react';
import { LogOut, RotateCcw, Save } from 'lucide-react';
import type { WorkspaceState } from '../../shared/types.ts';

interface SettingsViewProps {
  workspace: WorkspaceState;
  onSaveProfile: (payload: {
    displayName: string;
    department: string;
    institution: string;
  }) => Promise<void>;
  onResetWorkspace: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function SettingsView({
  workspace,
  onSaveProfile,
  onResetWorkspace,
  onSignOut,
}: SettingsViewProps) {
  const [displayName, setDisplayName] = useState(workspace.user.displayName);
  const [department, setDepartment] = useState(workspace.user.department);
  const [institution, setInstitution] = useState(workspace.user.institution);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await onSaveProfile({
        displayName: displayName.trim(),
        department: department.trim(),
        institution: institution.trim(),
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = async () => {
    setIsResetting(true);
    try {
      await onResetWorkspace();
      setConfirmingReset(false);
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      {/* Profile Settings */}
      <form
        onSubmit={handleSave}
        className="bg-white rounded-xl border border-[#E3EAE5] overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-[#E3EAE5]">
          <h2 className="text-[15px] font-semibold text-[#24352B]">
            Administrator Profile
          </h2>
          <p className="text-xs text-[#77847B] mt-0.5">
            Update how your department and institution appear across notices and headers
          </p>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label
              htmlFor="settings-name"
              className="block text-xs font-medium text-[#24352B] mb-1.5"
            >
              Full Name
            </label>
            <input
              id="settings-name"
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full h-10 px-3.5 rounded-lg border border-[#E3EAE5] bg-[#FAFDFB] text-sm text-[#24352B] focus:outline-none focus:ring-2 focus:ring-[#176B45]/20 focus:border-[#176B45]"
            />
          </div>

          <div>
            <label
              htmlFor="settings-email"
              className="block text-xs font-medium text-[#24352B] mb-1.5"
            >
              Account Email
            </label>
            <input
              id="settings-email"
              type="email"
              disabled
              value={workspace.user.email}
              className="w-full h-10 px-3.5 rounded-lg border border-[#E3EAE5] bg-[#F1F7F3] text-sm text-[#77847B]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="settings-dept"
                className="block text-xs font-medium text-[#24352B] mb-1.5"
              >
                Department
              </label>
              <input
                id="settings-dept"
                type="text"
                required
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full h-10 px-3.5 rounded-lg border border-[#E3EAE5] bg-[#FAFDFB] text-sm text-[#24352B] focus:outline-none focus:ring-2 focus:ring-[#176B45]/20 focus:border-[#176B45]"
              />
            </div>

            <div>
              <label
                htmlFor="settings-inst"
                className="block text-xs font-medium text-[#24352B] mb-1.5"
              >
                Institution
              </label>
              <input
                id="settings-inst"
                type="text"
                required
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                className="w-full h-10 px-3.5 rounded-lg border border-[#E3EAE5] bg-[#FAFDFB] text-sm text-[#24352B] focus:outline-none focus:ring-2 focus:ring-[#176B45]/20 focus:border-[#176B45]"
              />
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-[#FAFDFB] border-t border-[#E3EAE5] flex justify-end">
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#176B45] hover:bg-[#125838] disabled:opacity-60 text-sm font-medium text-white transition-colors whitespace-nowrap"
          >
            <Save className="w-4 h-4" />
            {isSaving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>

      {/* Reset Timetable Data */}
      <div className="bg-white rounded-xl border border-[#E3EAE5] p-6">
        <h3 className="text-[15px] font-semibold text-[#24352B]">
          Reset Sample Timetable
        </h3>
        <p className="text-sm text-[#77847B] mt-1 leading-relaxed">
          Restore the original 4 lectures (SY-A &amp; SY-B), faculty roster (Patil, Joshi,
          Deshmukh, Kulkarni), and room inventory (301, 302, Room 303, Lab 1, Lab 2). This
          clears recorded change history and pending proposals.
        </p>

        {!confirmingReset ? (
          <button
            type="button"
            onClick={() => setConfirmingReset(true)}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#EFCFCF] bg-[#FCECEC] hover:bg-[#F9DDDD] text-sm font-medium text-[#C34F4F] transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            Reset to Initial Timetable
          </button>
        ) : (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={isResetting}
              onClick={handleReset}
              className="px-4 py-2 rounded-lg bg-[#C34F4F] hover:bg-[#AE4242] disabled:opacity-60 text-sm font-medium text-white transition-colors whitespace-nowrap"
            >
              {isResetting ? 'Resetting...' : 'Yes, Reset Timetable'}
            </button>
            <button
              type="button"
              disabled={isResetting}
              onClick={() => setConfirmingReset(false)}
              className="px-4 py-2 rounded-lg bg-[#F1F7F3] hover:bg-[#DCEFE3] text-sm font-medium text-[#24352B] transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
          </div>
        )}
      </div>

      {/* Account Session */}
      <div className="bg-white rounded-xl border border-[#E3EAE5] p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h3 className="text-[15px] font-semibold text-[#24352B]">Session</h3>
          <p className="text-xs text-[#77847B] mt-0.5">
            Signed in as {workspace.user.email}
          </p>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-[#E3EAE5] bg-white hover:bg-[#F1F7F3] text-sm font-medium text-[#24352B] transition-colors whitespace-nowrap shrink-0"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>
    </div>
  );
}
