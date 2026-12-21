import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { decryptCredentials } from '@/core/crypto';
import { SyncEngine } from '@/core/engine';
import { createConnectorAdapter } from '@/connectors/registry';

const RunSyncRequestSchema = z.object({
  ruleId: z.string().min(1, 'Identifiant de règle requis'),
  sinceDate: z.string().datetime().optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = RunSyncRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Paramètres de synchronisation invalides.' },
        { status: 400 }
      );
    }

    const { ruleId, sinceDate } = parsed.data;

    const rule = await prisma.syncRule.findUnique({
      where: { id: ruleId },
      include: {
        sourceConnection: true,
        targetConnection: true,
      },
    });

    if (!rule) {
      return NextResponse.json(
        { error: 'Règle de synchronisation introuvable.' },
        { status: 404 }
      );
    }

    if (!rule.enabled) {
      return NextResponse.json(
        { error: 'Cette règle est actuellement désactivée.' },
        { status: 409 }
      );
    }

    const source = createConnectorAdapter({
      connectorKey: rule.sourceConnection.connectorKey,
      displayName: rule.sourceConnection.name,
      credentials: decryptCredentials({
        ciphertext: rule.sourceConnection.credentialsCiphertext,
        iv: rule.sourceConnection.credentialsIv,
        authTag: rule.sourceConnection.credentialsTag,
      }),
    });

    const target = createConnectorAdapter({
      connectorKey: rule.targetConnection.connectorKey,
      displayName: rule.targetConnection.name,
      credentials: decryptCredentials({
        ciphertext: rule.targetConnection.credentialsCiphertext,
        iv: rule.targetConnection.credentialsIv,
        authTag: rule.targetConnection.credentialsTag,
      }),
    });

    const engine = new SyncEngine();
    const report = await engine.run({
      id: rule.id,
      name: rule.name,
      source,
      target,
      entityType: rule.entityType,
      sinceDate: sinceDate
        ? new Date(sinceDate)
        : rule.lastSyncedAt ?? undefined,
    });

    const savedRun = await prisma.$transaction(async (tx) => {
      const createdRun = await tx.syncRun.create({
        data: {
          ruleId: rule.id,
          status: report.status,
          startedAt: new Date(report.startedAt),
          finishedAt: new Date(report.finishedAt),
          extracted: report.stats.extracted,
          valid: report.stats.valid,
          invalid: report.stats.invalid,
          pushed: report.stats.pushed,
          failed: report.stats.failed,
          logs: {
            create: report.logs.map((entry) => ({
              timestamp: new Date(entry.timestamp),
              level: entry.level,
              itemReference: entry.itemReference ?? null,
              message: entry.message,
            })),
          },
        },
        include: { logs: true },
      });

      await tx.syncRule.update({
        where: { id: rule.id },
        data: {
          lastSyncedAt: new Date(report.finishedAt),
          lastRunStatus: report.status,
        },
      });

      return createdRun;
    });

    return NextResponse.json({
      runId: savedRun.id,
      report,
    });
  } catch (error) {
    console.error('[POST /api/sync/run]', error);
    return NextResponse.json(
      {
        error:
          'Impossible de terminer la synchronisation. Vérifiez vos connexions.',
      },
      { status: 500 }
    );
  }
}
