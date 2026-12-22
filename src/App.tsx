import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Bell,
  Building2,
  CalendarDays,
  CheckCircle2,
  History,
  LayoutDashboard,
  Menu,
  MessageSquareText,
  Settings,
  X,
  AlertCircle,
} from 'lucide-react';
import { BrandMark } from './components/BrandMark.tsx';
import { AssistantView } from './components/pages/AssistantView.tsx';
import { DashboardView } from './components/pages/DashboardView.tsx';
import { HistoryView } from './components/pages/HistoryView.tsx';
import { ResourcesView } from './components/pages/ResourcesView.tsx';
import { SettingsView } from './components/pages/SettingsView.tsx';
import { TimetableView } from './components/pages/TimetableView.tsx';
import {
  analyzeDisruption,
  cancelProposal,
  confirmProposal,
  fetchWorkspace,
  resetWorkspaceApi,
  updateResourceAvailabilityApi,
  updateSettingsApi,
} from './lib/api.ts';
import { auth, logOut, signInWithGoogle } from './lib/firebase.ts';
import type {
  AnnouncementItem,
  RescheduleProposal,
  TimeSlot,
  WorkspaceState,
} from './shared/types.ts';

type NavTab =
  | 'dashboard'
  | 'timetable'
  | 'assistant'
  | 'history'
  | 'resources'
  | 'settings';

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  pageTitle: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Dashboard', pageTitle: 'Dashboard', icon: LayoutDashboard },
  { id: 'timetable', label: 'Timetable', pageTitle: 'Timetable', icon: CalendarDays },
  {
    id: 'assistant',
    label: 'AI Assistant',
    pageTitle: 'AI Assistant',
    icon: MessageSquareText,
  },
  { id: 'history', label: 'Change History', pageTitle: 'Change History', icon: History },
  {
    id: 'resources',
    label: 'Faculty & Rooms',
    pageTitle: 'Faculty & Rooms',
    icon: Building2,
  },
  { id: 'settings', label: 'Settings', pageTitle: 'Settings', icon: Settings },
];

const ADMIN_AVATAR_URL =
  '/src/assets/images/avatar_admin_profile_1797933470498.jpg';

export default function App() {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [workspace, setWorkspace] = useState<WorkspaceState | null>(null);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const [prefillMessage, setPrefillMessage] = useState('');
  const [activeProposal, setActiveProposal] = useState<RescheduleProposal | null>(null);
  const [latestAnnouncements, setLatestAnnouncements] = useState<AnnouncementItem[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);

  const [toast, setToast] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);

  const notifRef = useRef<HTMLDivElement>(null);

  const showToast = useCallback((kind: 'success' | 'error', message: string) => {
    setToast({ kind, message });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4000);
  }, []);

  const loadWorkspace = useCallback(async () => {
    setLoadingWorkspace(true);
    setWorkspaceError(null);
    try {
      const data = await fetchWorkspace();
      setWorkspace(data);
      if (data.pendingProposals.length > 0) {
        setActiveProposal((prev) => prev ?? data.pendingProposals[0]);
      }
    } catch (err) {
      setWorkspaceError(
        err instanceof Error ? err.message : 'Unable to load timetable data.'
      );
    } finally {
      setLoadingWorkspace(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (user) {
        void loadWorkspace();
      } else {
        setWorkspace(null);
        setActiveProposal(null);
        setLatestAnnouncements([]);
      }
    });
    return () => unsub();
  }, [loadWorkspace]);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotificationsOpen(false);
      }
    }
    if (notificationsOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
      return () => document.removeEventListener('mousedown', handleOutsideClick);
    }
  }, [notificationsOpen]);

  const currentDateLabel = useMemo(
    () =>
      new Intl.DateTimeFormat('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }).format(new Date()),
    []
  );

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Unable to sign in. Please try again.'
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await logOut();
    } catch {
      showToast('error', 'Failed to sign out. Please try again.');
    }
  };

  const handleAnalyze = async (message: string) => {
    setIsAnalyzing(true);
    setLatestAnnouncements([]);
    try {
      const { proposal } = await analyzeDisruption(message);
      setActiveProposal(proposal);
      if (proposal.status === 'no_solution') {
        showToast('error', 'NO VALID SOLUTION FOUND for the reported disruption.');
        const refreshed = await fetchWorkspace();
        setWorkspace(refreshed);
      } else if (proposal.status === 'needs_clarification') {
        showToast('error', 'Please clarify which resource and time window are affected.');
      }
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Unable to analyze disruption.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleConfirm = async (proposalId: number) => {
    setIsConfirming(true);
    try {
      const res = await confirmProposal(proposalId);
      setWorkspace(res.workspace);
      setActiveProposal(null);
      setLatestAnnouncements(res.announcements);
      showToast('success', 'Timetable updated and saved successfully.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Unable to apply changes.'
      );
      await loadWorkspace();
    } finally {
      setIsConfirming(false);
    }
  };

  const handleCancel = async (proposalId?: number) => {
    try {
      if (proposalId) {
        await cancelProposal(proposalId);
      }
      setActiveProposal(null);
      showToast('success', 'Proposal discarded. Timetable was not modified.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Unable to cancel proposal.'
      );
    }
  };

  const handleToggleSlot = async (
    resourceId: number,
    resourceType: 'faculty' | 'room',
    nextUnavailable: TimeSlot[],
    reason: string | null
  ) => {
    try {
      const res = await updateResourceAvailabilityApi(
        resourceId,
        resourceType,
        nextUnavailable,
        reason
      );
      setWorkspace(res.workspace);
      showToast('success', 'Availability updated.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Unable to update availability.'
      );
    }
  };

  const handleSaveProfile = async (payload: {
    displayName: string;
    department: string;
    institution: string;
  }) => {
    try {
      const res = await updateSettingsApi(payload);
      setWorkspace(res.workspace);
      showToast('success', 'Profile settings saved.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Unable to save settings.'
      );
    }
  };

  const handleResetWorkspace = async () => {
    try {
      const res = await resetWorkspaceApi();
      setWorkspace(res.workspace);
      setActiveProposal(null);
      setLatestAnnouncements([]);
      showToast('success', 'Timetable restored to initial schedule.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Unable to reset workspace.'
      );
    }
  };

  const handleQuickReport = (text: string) => {
    setPrefillMessage(text);
    setActiveTab('assistant');
  };

  // Boot spinner while auth state resolves
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F1F7F3] flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-sm font-medium text-[#24352B]">
          <BrandMark size={28} />
          <span>Loading ClassRescue...</span>
        </div>
      </div>
    );
  }

  // Unauthenticated Sign-In View
  if (!authUser) {
    return (
      <div className="min-h-screen bg-[#F1F7F3] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white rounded-2xl border border-[#E3EAE5] p-8">
          <div className="flex items-center gap-3">
            <BrandMark size={38} />
            <div>
              <h1 className="text-xl font-bold text-[#123C2C] tracking-tight">
                ClassRescue
              </h1>
              <p className="text-xs text-[#77847B]">
                Smart Timetable Management
              </p>
            </div>
          </div>

          <p className="mt-6 text-sm text-[#24352B] leading-relaxed">
            Report timetable disruptions in plain English, detect faculty and room clashes
            before updating the schedule, and generate ready-to-share student notices.
          </p>

          {authError && (
            <div className="mt-4 rounded-lg bg-[#FCECEC] border border-[#EFCFCF] px-3.5 py-2.5 text-xs text-[#C34F4F]">
              {authError}
            </div>
          )}

          <button
            type="button"
            disabled={signingIn}
            onClick={handleSignIn}
            className="mt-6 w-full h-11 rounded-lg bg-[#176B45] hover:bg-[#125838] disabled:opacity-60 text-sm font-medium text-white transition-colors"
          >
            {signingIn ? 'Signing in...' : 'Sign in with Google'}
          </button>

          <p className="mt-5 text-xs text-[#77847B] text-center">
            University Administration Console · AIgnite 2026
          </p>
        </div>
      </div>
    );
  }

  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];
  const notificationItems = workspace?.history.slice(0, 5) ?? [];
  const unresolvedCount =
    (workspace?.validationIssues.length ?? 0) + (activeProposal?.status === 'solution_found' ? 1 : 0);

  return (
    <div className="min-h-screen bg-[#F1F7F3] flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#123C2C]/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar (#123C2C) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#123C2C] text-white flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
          <button
            type="button"
            onClick={() => {
              setActiveTab('dashboard');
              setMobileMenuOpen(false);
            }}
            className="flex items-center gap-2.5 text-left"
          >
            <BrandMark inverted size={30} />
            <span className="text-[17px] font-bold tracking-tight text-white whitespace-nowrap">
              ClassRescue
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="lg:hidden p-1.5 rounded-md text-white/75 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#176B45] text-white'
                    : 'text-[#C8DCD1] hover:bg-white/8 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="px-5 py-4 border-t border-white/10 text-xs text-[#9BB7A8]">
          <div className="font-medium text-white/90">AIgnite 2026</div>
          <div className="mt-0.5 truncate">
            {workspace?.user.department || 'Computer Engineering'}
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header */}
        <header className="h-16 bg-white border-b border-[#E3EAE5] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#24352B] hover:bg-[#F1F7F3]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-lg font-semibold text-[#24352B] truncate whitespace-nowrap">
              {currentNav.pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden md:block text-xs text-[#77847B] whitespace-nowrap tabular-nums">
              {currentDateLabel}
            </span>

            {/* Notification Popover */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotificationsOpen((prev) => !prev)}
                aria-label="View notifications"
                className="relative w-9 h-9 rounded-lg border border-[#E3EAE5] bg-white hover:bg-[#F1F7F3] flex items-center justify-center text-[#24352B] transition-colors"
              >
                <Bell className="w-4 h-4" />
                {unresolvedCount > 0 && (
                  <span className="w-2 h-2 rounded-full bg-[#176B45] absolute top-1.5 right-1.5" />
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl border border-[#E3EAE5] shadow-lg overflow-hidden z-50">
                  <div className="px-4 py-3 border-b border-[#E3EAE5] flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#24352B]">
                      Recent Updates
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setNotificationsOpen(false);
                        setActiveTab('history');
                      }}
                      className="text-xs font-medium text-[#176B45] hover:underline"
                    >
                      History
                    </button>
                  </div>
                  {notificationItems.length === 0 ? (
                    <div className="p-4 text-xs text-[#77847B] text-center">
                      No schedule updates yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#E3EAE5] max-h-72 overflow-y-auto">
                      {notificationItems.map((n) => (
                        <div key={n.id} className="px-4 py-3">
                          <div className="text-xs font-medium text-[#24352B] line-clamp-2">
                            {n.disruptionMessage}
                          </div>
                          <div className="text-[11px] text-[#77847B] mt-1">
                            {n.status === 'applied'
                              ? 'Applied to timetable'
                              : n.status === 'no_solution'
                                ? 'No valid solution found'
                                : 'No lectures impacted'}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Administrator Profile */}
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className="flex items-center gap-2.5 text-left hover:opacity-85 transition-opacity"
            >
              {!avatarFailed ? (
                <img
                  src={ADMIN_AVATAR_URL}
                  alt="Administrator profile"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-8 h-8 rounded-full object-cover border border-[#E3EAE5]"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#DCEFE3] text-[#176B45] text-xs font-semibold flex items-center justify-center">
                  {(workspace?.user.displayName || authUser.email || 'A')
                    .charAt(0)
                    .toUpperCase()}
                </div>
              )}
              <div className="hidden sm:block leading-tight">
                <div className="text-xs font-semibold text-[#24352B] max-w-[140px] truncate">
                  {workspace?.user.displayName || 'Administrator'}
                </div>
                <div className="text-[11px] text-[#77847B]">Administrator</div>
              </div>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
          {loadingWorkspace && !workspace ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="h-28 bg-white rounded-xl border border-[#E3EAE5] animate-pulse"
                  />
                ))}
              </div>
              <div className="h-64 bg-white rounded-xl border border-[#E3EAE5] animate-pulse" />
            </div>
          ) : workspaceError ? (
            <div className="bg-[#FCECEC] rounded-xl border border-[#EFCFCF] p-6">
              <h2 className="text-base font-semibold text-[#C34F4F]">
                Unable to load workspace
              </h2>
              <p className="text-sm text-[#8D3838] mt-1">{workspaceError}</p>
              <button
                type="button"
                onClick={() => void loadWorkspace()}
                className="mt-4 px-4 py-2 rounded-lg bg-[#C34F4F] text-white text-sm font-medium"
              >
                Retry
              </button>
            </div>
          ) : workspace ? (
            <>
              {activeTab === 'dashboard' && (
                <DashboardView
                  workspace={workspace}
                  activeProposal={activeProposal}
                  isAnalyzing={isAnalyzing}
                  isConfirming={isConfirming}
                  onAnalyze={handleAnalyze}
                  onConfirm={handleConfirm}
                  onCancel={handleCancel}
                  onNavigate={(tab) => setActiveTab(tab)}
                  onQuickReport={handleQuickReport}
                />
              )}
              {activeTab === 'timetable' && (
                <TimetableView
                  workspace={workspace}
                  onQuickReport={handleQuickReport}
                />
              )}
              {activeTab === 'assistant' && (
                <AssistantView
                  workspace={workspace}
                  prefillMessage={prefillMessage}
                  onClearPrefill={() => setPrefillMessage('')}
                  activeProposal={activeProposal}
                  latestAnnouncements={latestAnnouncements}
                  isAnalyzing={isAnalyzing}
                  isConfirming={isConfirming}
                  onAnalyze={handleAnalyze}
                  onConfirm={handleConfirm}
                  onCancel={handleCancel}
                />
              )}
              {activeTab === 'history' && (
                <HistoryView
                  workspace={workspace}
                  onNavigateAssistant={() => setActiveTab('assistant')}
                />
              )}
              {activeTab === 'resources' && (
                <ResourcesView
                  workspace={workspace}
                  onToggleSlot={handleToggleSlot}
                />
              )}
              {activeTab === 'settings' && (
                <SettingsView
                  workspace={workspace}
                  onSaveProfile={handleSaveProfile}
                  onResetWorkspace={handleResetWorkspace}
                  onSignOut={handleSignOut}
                />
              )}
            </>
          ) : null}
        </main>
      </div>

      {/* Transient Notification Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl border shadow-md text-sm font-medium max-w-sm ${
            toast.kind === 'success'
              ? 'bg-white border-[#DCEFE3] text-[#176B45]'
              : 'bg-[#FCECEC] border-[#EFCFCF] text-[#C34F4F]'
          }`}
        >
          {toast.kind === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
