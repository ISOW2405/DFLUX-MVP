import {
  EntityType,
  PivotEntityMap,
  PivotSchemaMap,
} from './pivot-schema';
import type { ConnectorAdapter, PushResult } from './connector.interface';

export interface SyncRule {
  id: string;
  name: string;
  source: ConnectorAdapter;
  target: ConnectorAdapter;
  entityType: EntityType;
  sinceDate?: Date;
  fieldOverrides?: Record<string, string>;
}

export interface SyncLogEntry {
  timestamp: string;
  level: 'info' | 'warning' | 'error' | 'success';
  message: string;
  itemReference?: string;
}

export interface SyncExecutionReport {
  ruleId: string;
  ruleName: string;
  entityType: EntityType;
  startedAt: string;
  finishedAt: string;
  status: 'success' | 'partial' | 'failed';
  stats: {
    extracted: number;
    valid: number;
    invalid: number;
    pushed: number;
    failed: number;
  };
  logs: SyncLogEntry[];
}

export class SyncEngine {
  async run(rule: SyncRule): Promise<SyncExecutionReport> {
    const startedAt = new Date().toISOString();
    const logs: SyncLogEntry[] = [];
    const schema = PivotSchemaMap[rule.entityType];

    const addLog = (
      level: SyncLogEntry['level'],
      message: string,
      itemReference?: string
    ) => {
      logs.push({
        timestamp: new Date().toISOString(),
        level,
        message,
        itemReference,
      });
    };

    const report: SyncExecutionReport = {
      ruleId: rule.id,
      ruleName: rule.name,
      entityType: rule.entityType,
      startedAt,
      finishedAt: startedAt,
      status: 'success',
      stats: { extracted: 0, valid: 0, invalid: 0, pushed: 0, failed: 0 },
      logs,
    };

    try {
      addLog(
        'info',
        `Récupération des données depuis ${rule.source.displayName}...`
      );
      const rawItems = await rule.source.pull(rule.entityType, rule.sinceDate);
      report.stats.extracted = rawItems.length;

      if (rawItems.length === 0) {
        addLog('info', 'Aucune nouvelle donnée à synchroniser.');
        report.finishedAt = new Date().toISOString();
        return report;
      }

      const validItems: PivotEntityMap[typeof rule.entityType][] = [];

      for (const item of rawItems) {
        const parsed = schema.safeParse(item);
        if (parsed.success) {
          validItems.push(parsed.data as PivotEntityMap[typeof rule.entityType]);
          report.stats.valid++;
        } else {
          report.stats.invalid++;
          const firstIssue = parsed.error.issues[0];
          addLog(
            'warning',
            `Donnée ignorée (champ "${firstIssue.path.join('.')}" invalide ou manquant).`,
            (item as { externalId?: string }).externalId
          );
        }
      }

      if (validItems.length > 0) {
        addLog(
          'info',
          `Envoi de ${validItems.length} élément(s) vers ${rule.target.displayName}...`
        );
        const pushResults: PushResult[] = await rule.target.push(
          rule.entityType,
          validItems
        );

        for (const res of pushResults) {
          if (res.success) {
            report.stats.pushed++;
          } else {
            report.stats.failed++;
            addLog(
              'error',
              res.errorMessage || `Échec de l'envoi vers ${rule.target.displayName}.`,
              res.reference || res.externalId
            );
          }
        }
      }

      if (report.stats.pushed === 0 && report.stats.failed > 0) {
        report.status = 'failed';
        addLog('error', 'La synchronisation a échoué.');
      } else if (report.stats.failed > 0 || report.stats.invalid > 0) {
        report.status = 'partial';
        addLog(
          'warning',
          `Synchronisation terminée avec ${report.stats.failed + report.stats.invalid} anomalie(s).`
        );
      } else {
        report.status = 'success';
        addLog(
          'success',
          `${report.stats.pushed} élément(s) synchronisé(s) avec succès.`
        );
      }
    } catch (error) {
      report.status = 'failed';
      addLog(
        'error',
        error instanceof Error
          ? `Erreur de connexion : ${error.message}`
          : 'Une erreur inattendue est survenue pendant la synchronisation.'
      );
    }

    report.finishedAt = new Date().toISOString();
    return report;
  }
}
