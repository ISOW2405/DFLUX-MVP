'use client';

import React, { useState } from 'react';
import type { EntityType } from '@/core/pivot-schema';
import type { SyncExecutionReport, SyncLogEntry } from '@/core/engine';

export interface ConnectionSummary {
  id: string;
  name: string;
  role: 'Boutique / CRM' | 'Comptabilité / ERP' | 'Tableurs & bases';
  status: 'connected' | 'attention' | 'disconnected';
  lastCheck: string;
  entities: EntityType[];
}

export interface SyncRuleSummary {
  id: string;
  name: string;
  sourceName: string;
  targetName: string;
  entityType: EntityType;
  frequencyLabel: string;
  enabled: boolean;
  lastStatus: SyncExecutionReport['status'] | 'idle';
  lastRunLabel: string;
}

const ENTITY_LABELS: Record<EntityType, string> = {
  customer: 'Clients',
  product: 'Articles & stocks',
  order: 'Commandes & factures',
};

const INITIAL_CONNECTIONS: ConnectionSummary[] = [
  {
    id: 'conn-demo-shop',
    name: 'Boutique Démo',
    role: 'Boutique / CRM',
    status: 'connected',
    lastCheck: 'Vérifié il y a 2 min',
    entities: ['customer', 'product', 'order'],
  },
  {
    id: 'conn-sage-100c',
    name: 'Sage 100c',
    role: 'Comptabilité / ERP',
    status: 'attention',
    lastCheck: '1 fiche à vérifier',
    entities: ['customer', 'order'],
  },
];

const INITIAL_RULES: SyncRuleSummary[] = [
  {
    id: 'rule-orders',
    name: 'Commandes clients vers Sage 100c',
    sourceName: 'Boutique Démo',
    targetName: 'Sage 100c',
    entityType: 'order',
    frequencyLabel: 'Toutes les 15 min',
    enabled: true,
    lastStatus: 'partial',
    lastRunLabel: 'Il y a 6 min',
  },
  {
    id: 'rule-stock',
    name: 'Mise à jour des stocks en boutique',
    sourceName: 'Sage 100c',
    targetName: 'Boutique Démo',
    entityType: 'product',
    frequencyLabel: 'Toutes les heures',
    enabled: true,
    lastStatus: 'success',
    lastRunLabel: 'Il y a 24 min',
  },
];

const INITIAL_LOGS: (SyncLogEntry & { id: string; ruleName: string })[] = [
  {
    id: 'log-1',
    ruleName: 'Commandes clients vers Sage 100c',
    timestamp: '18:16',
    level: 'warning',
    itemReference: 'CMD-2026-0042',
    message: 'Code client comptable manquant : la commande attend une validation.',
  },
  {
    id: 'log-2',
    ruleName: 'Mise à jour des stocks en boutique',
    timestamp: '17:58',
    level: 'success',
    itemReference: 'LAMPE-IND-01',
    message: 'Stock aligné (14 unités disponibles).',
  },
];

const AVAILABLE_TOOLS = [
  'PrestaShop',
  'WooCommerce',
  'Shopify',
  'Dolibarr',
  'EBP',
  'Sage 100c',
  'Sage X3',
  'Pennylane',
  'Indy',
  'Odoo',
  'Cegid',
  'Dynamics',
  'Airtable',
  'Google Sheets',
  'Grist',
];

export function HubDashboard() {
  const [activeTab, setActiveTab] = useState<'overview' | 'connections' | 'rules' | 'logs'>('overview');
  const [rules, setRules] = useState<SyncRuleSummary[]>(INITIAL_RULES);
  const [logs, setLogs] = useState(INITIAL_LOGS);
  const [runningRuleId, setRunningRuleId] = useState<string | null>(null);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3>(1);
  const [selectedTool, setSelectedTool] = useState('Sage 100c');

  async function handleRunRule(ruleId: string) {
    setRunningRuleId(ruleId);
    await new Promise((r) => setTimeout(r, 650));

    const targetRule = rules.find((r) => r.id === ruleId);
    setRules((prev) =>
      prev.map((r) =>
        r.id === ruleId ? { ...r, lastStatus: 'success', lastRunLabel: 'À l’instant' } : r
      )
    );

    if (targetRule) {
      setLogs((prev) => [
        {
          id: `log-${Date.now()}`,
          ruleName: targetRule.name,
          timestamp: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
          level: 'success',
          itemReference: ENTITY_LABELS[targetRule.entityType],
          message: 'Synchronisation terminée sans anomalie.',
        },
        ...prev,
      ]);
    }
    setRunningRuleId(null);
  }

  return (
    <div className="min-h-screen bg-[#F6FAF8] text-slate-900">
      <header className="sticky top-0 z-20 border-b border-emerald-100 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#047857] text-sm font-semibold text-white">
                D
              </span>
              <h1 className="text-lg font-semibold tracking-tight">DFlux</h1>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-[#047857] ring-1 ring-emerald-200">
                Modèle Pivot actif
              </span>
            </div>
            <p className="mt-0.5 text-sm text-slate-500">
              Vos boutiques et votre gestion synchronisées, au Mo près.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setWizardStep(1);
                setWizardOpen(true);
              }}
              className="rounded-lg border border-emerald-200 bg-white px-3.5 py-2 text-sm font-medium text-[#047857] hover:bg-emerald-50"
            >
              + Ajouter une connexion
            </button>
            <button
              type="button"
              onClick={() => handleRunRule('rule-orders')}
              disabled={runningRuleId !== null}
              className="rounded-lg bg-[#047857] px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              {runningRuleId ? 'Synchronisation…' : 'Synchroniser maintenant'}
            </button>
          </div>
        </div>

        <nav className="mx-auto flex max-w-6xl gap-6 px-6 text-sm">
          {[
            { id: 'overview', label: 'Vue d’ensemble' },
            { id: 'connections', label: 'Connexions' },
            { id: 'rules', label: 'Règles de synchronisation' },
            { id: 'logs', label: 'Journal d’activité' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`border-b-2 pb-3 font-medium transition ${
                activeTab === tab.id
                  ? 'border-[#047857] text-[#047857]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50/80 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
            <div>
              <p className="text-sm font-medium text-amber-950">
                1 point d’attention dans le journal d’activité
              </p>
              <p className="text-xs text-amber-800">
                Les autres flux fonctionnent normalement. Aucune donnée n’a été perdue.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('logs')}
            className="text-sm font-medium text-[#0284C7] underline underline-offset-4"
          >
            Voir le détail
          </button>
        </div>

        <section className="grid gap-4 sm:grid-cols-3">
          {[
            { label: 'Connexions actives', value: '2 / 2', sub: 'Boutique Démo · Sage 100c' },
            { label: 'Règles actives', value: String(rules.filter((r) => r.enabled).length), sub: 'Passage par le Modèle Pivot' },
            { label: 'Volume consommé (mois)', value: '14,8 Mo', sub: 'Suivi au Mo près' },
          ].map((kpi) => (
            <div key={kpi.label} className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{kpi.label}</p>
              <p className="mt-2 text-2xl font-semibold text-slate-900">{kpi.value}</p>
              <p className="mt-1 text-xs text-slate-500">{kpi.sub}</p>
            </div>
          ))}
        </section>

        {(activeTab === 'overview' || activeTab === 'rules') && (
          <section className="rounded-xl border border-emerald-100 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-6 py-4">
              <h2 className="text-base font-semibold">Règles de synchronisation</h2>
              <p className="text-xs text-slate-500">
                Chaque règle traduit les fiches vers le format commun DFlux avant de les envoyer.
              </p>
            </div>
            <div className="divide-y divide-slate-100">
              {rules.map((rule) => (
                <div key={rule.id} className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-slate-900">{rule.name}</span>
                      <span className="rounded-md bg-sky-50 px-2 py-0.5 text-xs text-[#0284C7]">
                        {ENTITY_LABELS[rule.entityType]}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {rule.sourceName} → <span className="font-medium text-[#047857]">DFlux</span> → {rule.targetName} · {rule.frequencyLabel}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                        rule.lastStatus === 'success'
                          ? 'bg-emerald-50 text-[#047857]'
                          : rule.lastStatus === 'partial'
                          ? 'bg-amber-50 text-amber-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {rule.lastStatus === 'success'
                        ? 'À jour'
                        : rule.lastStatus === 'partial'
                        ? 'À vérifier'
                        : 'En attente'}{' '}
                      · {rule.lastRunLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRunRule(rule.id)}
                      disabled={runningRuleId === rule.id}
                      className="rounded-lg border border-emerald-200 px-3 py-1.5 text-xs font-medium text-[#047857] hover:bg-emerald-50 disabled:opacity-50"
                    >
                      {runningRuleId === rule.id ? 'En cours…' : 'Lancer'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {(activeTab === 'overview' || activeTab === 'connections') && (
          <section className="grid gap-4 md:grid-cols-2">
            {INITIAL_CONNECTIONS.map((conn) => (
              <div key={conn.id} className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-xs font-medium text-slate-500">{conn.role}</span>
                    <h3 className="text-base font-semibold text-slate-900">{conn.name}</h3>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      conn.status === 'connected'
                        ? 'bg-emerald-50 text-[#047857]'
                        : 'bg-amber-50 text-amber-800'
                    }`}
                  >
                    {conn.status === 'connected' ? 'Connecté' : 'Attention'}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {conn.entities.map((ent) => (
                    <span key={ent} className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                      {ENTITY_LABELS[ent]}
                    </span>
                  ))}
                </div>
                <p className="mt-3 text-xs text-slate-500">{conn.lastCheck}</p>
              </div>
            ))}
          </section>
        )}

        {(activeTab === 'overview' || activeTab === 'logs') && (
          <section className="rounded-xl border border-emerald-100 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-6 py-4">
              <h2 className="text-base font-semibold">Journal d’activité</h2>
            </div>
            <ul className="divide-y divide-slate-100">
              {logs.map((entry) => (
                <li key={entry.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 text-sm">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs text-slate-400">{entry.timestamp}</span>
                    <span className="font-medium text-slate-800">{entry.ruleName}</span>
                    {entry.itemReference && (
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">
                        {entry.itemReference}
                      </span>
                    )}
                    <span className="text-slate-600">{entry.message}</span>
                  </div>
                  <span
                    className={`text-xs font-medium ${
                      entry.level === 'success'
                        ? 'text-[#047857]'
                        : entry.level === 'warning'
                        ? 'text-amber-700'
                        : 'text-rose-700'
                    }`}
                  >
                    {entry.level === 'success' ? 'Réussi' : entry.level === 'warning' ? 'À vérifier' : 'Erreur'}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>

      {wizardOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">Ajouter une connexion · Étape {wizardStep}/3</h3>
              <button
                type="button"
                onClick={() => setWizardOpen(false)}
                className="text-sm text-slate-400 hover:text-slate-700"
              >
                Fermer
              </button>
            </div>

            {wizardStep === 1 && (
              <div className="mt-4 grid max-h-72 grid-cols-3 gap-2 overflow-y-auto pr-1">
                {AVAILABLE_TOOLS.map((tool) => (
                  <button
                    key={tool}
                    type="button"
                    onClick={() => setSelectedTool(tool)}
                    className={`rounded-xl border p-2.5 text-left text-xs font-medium ${
                      selectedTool === tool
                        ? 'border-[#047857] bg-emerald-50 text-[#047857]'
                        : 'border-slate-200 text-slate-600 hover:border-emerald-200'
                    }`}
                  >
                    {tool}
                  </button>
                ))}
              </div>
            )}

            {wizardStep === 2 && (
              <div className="mt-4 space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Adresse de votre outil</label>
                  <input
                    type="url"
                    placeholder="https://gestion.mon-entreprise.fr"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Identifiant ou jeton d’accès</label>
                  <input
                    type="password"
                    placeholder="Collez l’accès fourni par votre prestataire"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}

            {wizardStep === 3 && (
              <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
                Prêt à relier <strong>{selectedTool}</strong> au Modèle Pivot DFlux.
              </div>
            )}

            <div className="mt-6 flex justify-end gap-2">
              {wizardStep > 1 && (
                <button
                  type="button"
                  onClick={() => setWizardStep((s) => (s - 1) as 1 | 2 | 3)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Retour
                </button>
              )}
              {wizardStep < 3 ? (
                <button
                  type="button"
                  onClick={() => setWizardStep((s) => (s + 1) as 1 | 2 | 3)}
                  className="rounded-lg bg-[#047857] px-4 py-2 text-sm font-medium text-white"
                >
                  Continuer
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setWizardOpen(false)}
                  className="rounded-lg bg-[#047857] px-4 py-2 text-sm font-medium text-white"
                >
                  Activer la connexion
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
