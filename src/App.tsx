import { useEffect, useMemo, useRef, useState } from 'react';
import { FileText, Plus, Sparkles, Swords } from 'lucide-react';
import { AdversaryPanel } from './components/AdversaryPanel';
import { AgentCard } from './components/AgentCard';
import { AgentEditModal } from './components/AgentEditModal';
import { CheatSheetModal } from './components/CheatSheetModal';
import { FalloutModal } from './components/FalloutModal';
import { ImprovPanel } from './components/ImprovPanel';
import { LiveDiceStage } from './components/LiveDiceStage';
import { PrepNotesPanel } from './components/PrepNotesPanel';
import { SettingsModal } from './components/SettingsModal';
import { TopBar } from './components/TopBar';
import { useSpireStore } from './hooks/useSpireStore';
import {
  Agent,
  AppliedFallout,
  LastDiceEvent,
  MainTab,
  ResistanceKey,
  StressDieSize,
  WorkbenchSubTab,
} from './types/spire';
import {
  RESISTANCE_META,
  getAgentTotalCountableStress,
  rollDie,
} from './utils/spireRules';

export function App() {
  const {
    state,
    prepNotes,
    addLog,
    upsertAgent,
    deleteAgent,
    updateTrackStress,
    updateTrackFreeSlots,
    applyFalloutAndClear,
    toggleFalloutCleared,
    removeFallout,
    addPromptHistory,
    addAdversary,
    updateAdversaryResistance,
    removeAdversary,
    prependImprov,
    updateImprov,
    removeImprov,
    upsertPrepNote,
    removePrepNote,
    updateSettings,
    exportBackupJson,
    importBackupJson,
    resetDemoData,
  } = useSpireStore();

  const [activeTab, setActiveTab] = useState<MainTab>('tracker');
  const [workbenchSubTab, setWorkbenchSubTab] =
    useState<WorkbenchSubTab>('adversaries');

  const [cheatSheetOpen, setCheatSheetOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editingAgent, setEditingAgent] = useState<Agent | null | undefined>(
    undefined
  );
  const [falloutTarget, setFalloutTarget] = useState<{
    agentId: string;
    rolledDie: number | null;
  } | null>(null);
  const [needsCheckMap, setNeedsCheckMap] = useState<Record<string, boolean>>(
    {}
  );

  // Interactive Dice Tray State
  const [isRolling, setIsRolling] = useState(false);
  const [lastDiceEvent, setLastDiceEvent] = useState<LastDiceEvent | null>(
    null
  );
  const [lastFalloutByAgent, setLastFalloutByAgent] = useState<
    Record<string, LastDiceEvent>
  >({});
  const rollTimeoutRef = useRef<number | null>(null);
  const modalTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (rollTimeoutRef.current) window.clearTimeout(rollTimeoutRef.current);
      if (modalTimeoutRef.current) window.clearTimeout(modalTimeoutRef.current);
    };
  }, []);

  // Global keyboard shortcuts: Ctrl+K for Cheat Sheet, Esc to close modals
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCheatSheetOpen((v) => !v);
        return;
      }
      if (e.key === 'Escape') {
        if (cheatSheetOpen) setCheatSheetOpen(false);
        else if (settingsOpen) setSettingsOpen(false);
        else if (falloutTarget) setFalloutTarget(null);
        else if (editingAgent !== undefined) setEditingAgent(undefined);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cheatSheetOpen, settingsOpen, falloutTarget, editingAgent]);

  const enabledNotesStats = useMemo(() => {
    const enabled = prepNotes.filter((n) => n.enabled);
    return {
      count: enabled.length,
      tokens: enabled.reduce((s, n) => s + n.estimatedTokens, 0),
    };
  }, [prepNotes]);

  const handleStressChange = (
    agentId: string,
    key: ResistanceKey,
    nextStress: number
  ) => {
    const agent = state.agents.find((a) => a.id === agentId);
    if (!agent) return;
    const prevStress = agent.tracks[key].stress;
    updateTrackStress(agentId, key, nextStress);
    if (nextStress > prevStress) {
      setNeedsCheckMap((prev) => ({ ...prev, [agentId]: true }));
    }
  };

  const handleRollStressDie = (
    agentId: string,
    key: ResistanceKey,
    die: StressDieSize
  ) => {
    const agent = state.agents.find((a) => a.id === agentId);
    if (!agent) return;
    if (rollTimeoutRef.current) window.clearTimeout(rollTimeoutRef.current);
    if (modalTimeoutRef.current) window.clearTimeout(modalTimeoutRef.current);

    setIsRolling(true);
    const result = rollDie(die);
    const nextStress = agent.tracks[key].stress + result;

    rollTimeoutRef.current = window.setTimeout(() => {
      setIsRolling(false);
      updateTrackStress(agentId, key, nextStress);
      setNeedsCheckMap((prev) => ({ ...prev, [agentId]: true }));

      const event: LastDiceEvent = {
        id: `ev-${Date.now()}`,
        agentId,
        agentName: agent.name,
        kind: 'stress',
        dieSides: die,
        rolled: result,
        resistanceLabel: `${RESISTANCE_META[key].en} ${RESISTANCE_META[key].zh}`,
        timestamp: new Date().toLocaleTimeString('zh-CN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      };
      setLastDiceEvent(event);

      addLog({
        agentId,
        agentName: agent.name,
        type: 'stress',
        summary: `${RESISTANCE_META[key].en} +d${die} → 掷出 ${result}`,
        highlight: 'warn',
      });
    }, 260);
  };

  const handleRollFallout = (agent: Agent) => {
    const totalCountable = getAgentTotalCountableStress(agent);
    if (totalCountable <= 0) return;

    if (rollTimeoutRef.current) window.clearTimeout(rollTimeoutRef.current);
    if (modalTimeoutRef.current) window.clearTimeout(modalTimeoutRef.current);

    setIsRolling(true);
    const d10 = rollDie(10);
    const triggered = d10 <= totalCountable;

    rollTimeoutRef.current = window.setTimeout(() => {
      setIsRolling(false);
      setNeedsCheckMap((prev) => ({ ...prev, [agent.id]: false }));

      const event: LastDiceEvent = {
        id: `ev-${Date.now()}`,
        agentId: agent.id,
        agentName: agent.name,
        kind: 'fallout',
        dieSides: 10,
        rolled: d10,
        threshold: totalCountable,
        triggered,
        timestamp: new Date().toLocaleTimeString('zh-CN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      };
      setLastDiceEvent(event);
      setLastFalloutByAgent((prev) => ({ ...prev, [agent.id]: event }));

      if (triggered) {
        addLog({
          agentId: agent.id,
          agentName: agent.name,
          type: 'fallout',
          summary: `d10 出 ${d10} ≤ 计压 ${totalCountable} — 触发恶果！`,
          highlight: 'danger',
        });
        modalTimeoutRef.current = window.setTimeout(() => {
          setFalloutTarget({ agentId: agent.id, rolledDie: d10 });
        }, 420);
      } else {
        addLog({
          agentId: agent.id,
          agentName: agent.name,
          type: 'fallout',
          summary: `d10 出 ${d10} > 计压 ${totalCountable} — 侥幸避过`,
          highlight: 'safe',
        });
      }
    }, 340);
  };

  const handleApplyFallout = (
    agentId: string,
    fallout: AppliedFallout,
    clearPlan: Record<ResistanceKey, number>
  ) => {
    applyFalloutAndClear(agentId, fallout, clearPlan);
    const agent = state.agents.find((a) => a.id === agentId);
    const totalCleared = Object.values(clearPlan).reduce((a, b) => a + b, 0);
    addLog({
      agentId,
      agentName: agent?.name || 'Agent',
      type: 'clear',
      summary: `应用「${fallout.titleZh} · ${fallout.titleEn}」清压 -${totalCleared}`,
      highlight: 'gold',
    });
  };

  const handleExportBackup = () => {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `spire-dossier-v0.2.1-${new Date()
      .toISOString()
      .slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = async (jsonText: string) => {
    try {
      const importedNotes = await importBackupJson(jsonText);
      addLog({
        agentId: 'system',
        agentName: 'MINISTRY',
        type: 'clear',
        summary:
          importedNotes > 0
            ? `已成功导入 JSON 密档备份（含 ${importedNotes} 份文本备团笔记）`
            : '已成功导入 JSON 密档备份',
        highlight: 'gold',
      });
    } catch (err) {
      alert(err instanceof Error ? err.message : '导入失败');
    }
  };

  const activeFalloutAgent = falloutTarget
    ? state.agents.find((a) => a.id === falloutTarget.agentId) ?? null
    : null;

  return (
    <div className="spire-shell">
      <TopBar
        activeTab={activeTab}
        hasApiKey={Boolean(state.settings.apiKey.trim())}
        modelName={state.settings.model}
        agentCount={state.agents.length}
        adversaryCount={state.adversaries.length}
        enabledNotesCount={enabledNotesStats.count}
        enabledNotesTokens={enabledNotesStats.tokens}
        onSelectTab={setActiveTab}
        onJumpToPrepNotes={() => {
          setActiveTab('workbench');
          setWorkbenchSubTab('prepnotes');
        }}
        onOpenCheatSheet={() => setCheatSheetOpen(true)}
        onOpenNewAgent={() => setEditingAgent(null)}
        onOpenSettings={() => setSettingsOpen(true)}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
      />

      <div className="workspace">
        {activeTab === 'tracker' ? (
          <main className="main-canvas">
            <LiveDiceStage
              agents={state.agents}
              isRolling={isRolling}
              lastEvent={lastDiceEvent}
              rollLogs={state.rollLogs}
              onQuickRollStress={handleRollStressDie}
              onQuickRollFallout={handleRollFallout}
              onReopenFalloutModal={(agentId, rolled) =>
                setFalloutTarget({ agentId, rolledDie: rolled })
              }
            />

            <div className="canvas-header">
              <div className="section-heading">
                <h2>CELL DOSSIERS · 特工小队密档</h2>
                <small>
                  免费槽（黄铜虚线）不计入总压 · 恶果触发按 Minor -3 / Moderate -5 / Severe -7 清压
                </small>
              </div>
              <button
                className="btn btn-xs"
                onClick={() => setEditingAgent(null)}
              >
                <Plus size={12} />
                <span>新增特工</span>
              </button>
            </div>

            {state.agents.length === 0 ? (
              <div
                style={{
                  padding: '48px 20px',
                  border: '1px dashed var(--border-strong)',
                  textAlign: 'center',
                  color: 'var(--text-muted)',
                }}
              >
                <p style={{ marginTop: 0 }}>
                  当前行动小组尚未登记任何特工密档。
                </p>
                <button
                  className="btn btn-crimson"
                  onClick={() => setEditingAgent(null)}
                >
                  <Plus size={14} />
                  <span>登记第一位特工</span>
                </button>
              </div>
            ) : (
              <div className="agents-grid">
                {state.agents.map((agent) => (
                  <AgentCard
                    key={agent.id}
                    agent={agent}
                    needsFalloutCheck={Boolean(needsCheckMap[agent.id])}
                    lastFalloutEvent={lastFalloutByAgent[agent.id] ?? null}
                    onStressChange={handleStressChange}
                    onFreeSlotsChange={updateTrackFreeSlots}
                    onRollStressDie={handleRollStressDie}
                    onRollFallout={handleRollFallout}
                    onManualFallout={(ag) =>
                      setFalloutTarget({ agentId: ag.id, rolledDie: null })
                    }
                    onEditAgent={(ag) => setEditingAgent(ag)}
                    onDeleteAgent={deleteAgent}
                    onToggleFalloutCleared={toggleFalloutCleared}
                    onRemoveFallout={removeFallout}
                  />
                ))}
              </div>
            )}
          </main>
        ) : (
          <main className="main-canvas">
            <div className="workbench-container">
              <div className="workbench-subtabs">
                <div className="section-heading">
                  <h2>WORKBENCH · 遭遇、即兴与备团密档</h2>
                  <small>
                    宽屏工作台：布署冲突敌人、抽取尖塔随机要素或挂载长篇备团文档至 Gemini 1M 上下文
                  </small>
                </div>

                <div className="main-tabs-nav">
                  <button
                    type="button"
                    className={`main-tab-btn ${
                      workbenchSubTab === 'adversaries' ? 'active' : ''
                    }`}
                    onClick={() => setWorkbenchSubTab('adversaries')}
                  >
                    <Swords size={14} />
                    <span>冲突敌人 ({state.adversaries.length})</span>
                  </button>
                  <button
                    type="button"
                    className={`main-tab-btn ${
                      workbenchSubTab === 'improv' ? 'active' : ''
                    }`}
                    onClick={() => setWorkbenchSubTab('improv')}
                  >
                    <Sparkles size={14} />
                    <span>即兴生成 ({state.improvItems.length})</span>
                  </button>
                  <button
                    type="button"
                    className={`main-tab-btn ${
                      workbenchSubTab === 'prepnotes' ? 'active' : ''
                    }`}
                    onClick={() => setWorkbenchSubTab('prepnotes')}
                  >
                    <FileText size={14} />
                    <span>
                      备团笔记 ({enabledNotesStats.count}/{prepNotes.length})
                    </span>
                  </button>
                </div>
              </div>

              {workbenchSubTab === 'adversaries' && (
                <AdversaryPanel
                  adversaries={state.adversaries}
                  onAddAdversary={addAdversary}
                  onUpdateResistance={updateAdversaryResistance}
                  onRemoveAdversary={removeAdversary}
                />
              )}

              {workbenchSubTab === 'improv' && (
                <ImprovPanel
                  items={state.improvItems}
                  settings={state.settings}
                  prepNotes={prepNotes}
                  onPrependItem={prependImprov}
                  onUpdateItem={updateImprov}
                  onRemoveItem={removeImprov}
                  onSendToAdversaries={(adv) => {
                    addAdversary(adv);
                    setWorkbenchSubTab('adversaries');
                  }}
                  onOpenSettings={() => setSettingsOpen(true)}
                />
              )}

              {workbenchSubTab === 'prepnotes' && (
                <PrepNotesPanel
                  notes={prepNotes}
                  onUpsertNote={upsertPrepNote}
                  onRemoveNote={removePrepNote}
                />
              )}
            </div>
          </main>
        )}
      </div>

      {editingAgent !== undefined && (
        <AgentEditModal
          initialAgent={editingAgent}
          onClose={() => setEditingAgent(undefined)}
          onSave={upsertAgent}
        />
      )}

      {activeFalloutAgent && (
        <FalloutModal
          agent={activeFalloutAgent}
          rolledDieResult={falloutTarget?.rolledDie}
          settings={state.settings}
          prepNotes={prepNotes}
          promptHistory={state.customPromptHistory}
          onOpenSettings={() => setSettingsOpen(true)}
          onUpdateTemperature={(temp) =>
            updateSettings({ ...state.settings, temperature: temp })
          }
          onSavePromptHistory={addPromptHistory}
          onApply={handleApplyFallout}
          onClose={() => setFalloutTarget(null)}
        />
      )}

      {cheatSheetOpen && (
        <CheatSheetModal onClose={() => setCheatSheetOpen(false)} />
      )}

      {settingsOpen && (
        <SettingsModal
          settings={state.settings}
          onSave={updateSettings}
          onResetDemo={resetDemoData}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}

export default App;
