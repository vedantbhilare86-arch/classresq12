import { authFetch } from './firebase.ts';
import type {
  AnnouncementItem,
  RescheduleProposal,
  TimeSlot,
  WorkspaceState,
} from '../shared/types.ts';

async function parseResponse<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function fetchWorkspace(): Promise<WorkspaceState> {
  const res = await authFetch('/api/workspace');
  return parseResponse<WorkspaceState>(res);
}

export async function analyzeDisruption(
  message: string
): Promise<{ proposal: RescheduleProposal }> {
  const res = await authFetch('/api/disruptions/analyze', {
    method: 'POST',
    body: JSON.stringify({ message }),
  });
  return parseResponse<{ proposal: RescheduleProposal }>(res);
}

export async function confirmProposal(proposalId: number): Promise<{
  message: string;
  announcements: AnnouncementItem[];
  workspace: WorkspaceState;
}> {
  const res = await authFetch(`/api/proposals/${proposalId}/confirm`, {
    method: 'POST',
  });
  return parseResponse<{
    message: string;
    announcements: AnnouncementItem[];
    workspace: WorkspaceState;
  }>(res);
}

export async function cancelProposal(proposalId: number): Promise<{ ok: boolean }> {
  const res = await authFetch(`/api/proposals/${proposalId}/cancel`, {
    method: 'POST',
  });
  return parseResponse<{ ok: boolean }>(res);
}

export async function updateResourceAvailabilityApi(
  resourceId: number,
  resourceType: 'faculty' | 'room',
  unavailableSlots: TimeSlot[],
  reason: string | null
): Promise<{ workspace: WorkspaceState }> {
  const res = await authFetch(`/api/resources/${resourceId}/availability`, {
    method: 'PATCH',
    body: JSON.stringify({ resourceType, unavailableSlots, reason }),
  });
  return parseResponse<{ workspace: WorkspaceState }>(res);
}

export async function updateSettingsApi(payload: {
  displayName: string;
  department: string;
  institution: string;
}): Promise<{ workspace: WorkspaceState }> {
  const res = await authFetch('/api/settings', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return parseResponse<{ workspace: WorkspaceState }>(res);
}

export async function resetWorkspaceApi(): Promise<{ workspace: WorkspaceState }> {
  const res = await authFetch('/api/workspace/reset', {
    method: 'POST',
  });
  return parseResponse<{ workspace: WorkspaceState }>(res);
}
