import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { parseDisruptionWithGeminiOrFallback } from './src/server/geminiParser.ts';
import {
  cancelPendingProposal,
  confirmProposalTransaction,
  getOrCreateUser,
  getWorkspaceData,
  recordNoSolutionHistory,
  resetUserWorkspace,
  savePendingProposal,
  updateProfileSettings,
  updateResourceAvailability,
} from './src/server/workspaceRepo.ts';
import { generateRescheduleProposal } from './src/shared/scheduler.ts';
import type { TimeSlot } from './src/shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'classrescue' });
});

// Load complete authenticated workspace
app.get('/api/workspace', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email ?? '';
    const name = typeof req.user!.name === 'string' ? req.user!.name : undefined;
    const userRow = await getOrCreateUser(uid, email, name);
    const data = await getWorkspaceData(userRow);
    res.json(data);
  } catch (error) {
    console.error('GET /api/workspace failed:', error);
    res.status(500).json({ error: 'Failed to load workspace data.' });
  }
});

const analyzeSchema = z.object({
  message: z.string().trim().min(2).max(500),
});

// Analyze a natural-language disruption using Gemini (with local deterministic fallback)
// and run the independent Smart Rescheduling Engine
app.post('/api/disruptions/analyze', requireAuth, async (req: AuthRequest, res) => {
  const parsedBody = analyzeSchema.safeParse(req.body);
  if (!parsedBody.success) {
    res.status(400).json({ error: 'Please enter a valid disruption description.' });
    return;
  }

  try {
    const userRow = await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? '',
      typeof req.user!.name === 'string' ? req.user!.name : undefined
    );
    const workspace = await getWorkspaceData(userRow);

    const parsedDisruption = await parseDisruptionWithGeminiOrFallback(
      parsedBody.data.message,
      workspace.faculty,
      workspace.rooms,
      workspace.lectures
    );

    const proposal = generateRescheduleProposal(
      parsedDisruption,
      workspace.lectures,
      workspace.faculty,
      workspace.rooms
    );

    if (proposal.status === 'solution_found' || proposal.status === 'no_impact') {
      const saved = await savePendingProposal(userRow.id, proposal);
      res.json({ proposal: saved });
      return;
    }

    if (proposal.status === 'no_solution') {
      await recordNoSolutionHistory(userRow.id, proposal);
    }

    res.json({ proposal });
  } catch (error) {
    console.error('POST /api/disruptions/analyze failed:', error);
    res.status(500).json({ error: 'Unable to analyze disruption right now.' });
  }
});

// Confirm a previously generated proposal (re-validates entire latest timetable inside DB transaction)
app.post('/api/proposals/:id/confirm', requireAuth, async (req: AuthRequest, res) => {
  const proposalId = Number.parseInt(req.params.id, 10);
  if (Number.isNaN(proposalId) || proposalId <= 0) {
    res.status(400).json({ error: 'Invalid proposal identifier.' });
    return;
  }

  try {
    const userRow = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const result = await confirmProposalTransaction(userRow.id, proposalId);
    const workspace = await getWorkspaceData(userRow);
    res.json({
      message: 'Timetable updated successfully.',
      announcements: result.announcements,
      workspace,
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'PROPOSAL_NOT_FOUND') {
      res.status(404).json({ error: 'This proposal was already processed or cancelled.' });
      return;
    }
    if (error instanceof Error && error.message.includes('no longer valid')) {
      res.status(409).json({ error: error.message });
      return;
    }
    console.error('POST /api/proposals/:id/confirm failed:', error);
    res.status(500).json({ error: 'Unable to confirm timetable changes.' });
  }
});

// Cancel a pending proposal without modifying the timetable
app.post('/api/proposals/:id/cancel', requireAuth, async (req: AuthRequest, res) => {
  const proposalId = Number.parseInt(req.params.id, 10);
  if (Number.isNaN(proposalId) || proposalId <= 0) {
    res.status(400).json({ error: 'Invalid proposal identifier.' });
    return;
  }

  try {
    const userRow = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    await cancelPendingProposal(userRow.id, proposalId);
    res.json({ ok: true });
  } catch (error) {
    console.error('POST /api/proposals/:id/cancel failed:', error);
    res.status(500).json({ error: 'Unable to cancel proposal.' });
  }
});

const availabilitySchema = z.object({
  resourceType: z.enum(['faculty', 'room']),
  unavailableSlots: z.array(z.enum(['10-11', '11-12', '12-1'])),
  reason: z.string().trim().max(200).nullable().optional(),
});

// Manually update faculty/room unavailability slots from Faculty & Rooms page
app.patch('/api/resources/:id/availability', requireAuth, async (req: AuthRequest, res) => {
  const resourceId = Number.parseInt(req.params.id, 10);
  if (Number.isNaN(resourceId) || resourceId <= 0) {
    res.status(400).json({ error: 'Invalid resource identifier.' });
    return;
  }
  const parsed = availabilitySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid availability payload.' });
    return;
  }

  try {
    const userRow = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    await updateResourceAvailability(
      userRow.id,
      parsed.data.resourceType,
      resourceId,
      parsed.data.unavailableSlots as TimeSlot[],
      parsed.data.reason ?? null
    );
    const workspace = await getWorkspaceData(userRow);
    res.json({ workspace });
  } catch (error) {
    console.error('PATCH /api/resources/:id/availability failed:', error);
    res.status(500).json({ error: 'Unable to update resource availability.' });
  }
});

const settingsSchema = z.object({
  displayName: z.string().trim().min(1).max(120),
  department: z.string().trim().min(1).max(120),
  institution: z.string().trim().min(1).max(160),
});

app.patch('/api/settings', requireAuth, async (req: AuthRequest, res) => {
  const parsed = settingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide valid profile fields.' });
    return;
  }
  try {
    const userRow = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    await updateProfileSettings(
      userRow.id,
      parsed.data.displayName,
      parsed.data.department,
      parsed.data.institution
    );
    const workspace = await getWorkspaceData({
      ...userRow,
      displayName: parsed.data.displayName,
      department: parsed.data.department,
      institution: parsed.data.institution,
    });
    res.json({ workspace });
  } catch (error) {
    console.error('PATCH /api/settings failed:', error);
    res.status(500).json({ error: 'Unable to save settings.' });
  }
});

// Reset workspace back to the exact initial timetable & resources
app.post('/api/workspace/reset', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userRow = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    await resetUserWorkspace(userRow.id);
    const workspace = await getWorkspaceData(userRow);
    res.json({ workspace });
  } catch (error) {
    console.error('POST /api/workspace/reset failed:', error);
    res.status(500).json({ error: 'Unable to reset workspace.' });
  }
});

const PORT = Number(process.env['PORT'] ?? 3000);
const isProduction = process.env['NODE_ENV'] === 'production';

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ClassRescue server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
