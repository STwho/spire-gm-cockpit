import React, { useEffect, useState } from 'react';
import { Dices, Flame, Shield, Sparkles } from 'lucide-react';
import {
  Agent,
  LastDiceEvent,
  ResistanceKey,
  RollLogEntry,
  StressDieSize,
} from '../types/spire';
import {
  RESISTANCE_META,
  RESISTANCE_ORDER,
  getAgentFalloutThreshold,
  getAgentTotalCountableStress,
} from '../utils/spireRules';

interface LiveDiceStageProps {
  agents: Agent[];
  lessLethalFallout: boolean;
  isRolling: boolean;
  lastEvent: LastDiceEvent | null;
  rollLogs: RollLogEntry[];
  onToggleLessLethal: () => void;
  onQuickRollStress: (
    agentId: string,
    key: ResistanceKey,
    die: StressDieSize
  ) => void;
  onQuickRollFallout: (agent: Agent) => void;
  onReopenFalloutModal: (agentId: string, rolled: number) => void;
}

export const LiveDiceStage: React.FC<LiveDiceStageProps> = ({
  agents,
  lessLethalFallout,
  isRolling,
  lastEvent,
  rollLogs,
  onToggleLessLethal,
  onQuickRollStress,
  onQuickRollFallout,
  onReopenFalloutModal,
}) => {
  const [selectedAgentId, setSelectedAgentId] = useState<string>(
    agents[0]?.id ?? ''
  );
  const [selectedRes, setSelectedRes] = useState<ResistanceKey>('blood');
  const [rollingFlicker, setRollingFlicker] = useState<number>(10);

  useEffect(() => {
    if (!agents.some((a) => a.id === selectedAgentId)) {
      setSelectedAgentId(agents[0]?.id ?? '');
    }
  }, [agents, selectedAgentId]);

  useEffect(() => {
    if (!isRolling) return;
    const timer = window.setInterval(() => {
      setRollingFlicker(Math.floor(Math.random() * 10) + 1);
    }, 55);
    return () => window.clearInterval(timer);
  }, [isRolling]);

  const targetAgent =
    agents.find((a) => a.id === selectedAgentId) ?? agents[0] ?? null;
  const targetThreshold = targetAgent
    ? getAgentFalloutThreshold(targetAgent, lessLethalFallout)
    : 0;

  const orbClass = isRolling
    ? 'is-rolling'
    : lastEvent?.kind === 'fallout'
    ? lastEvent.triggered
      ? 'is-hit'
      : 'is-safe'
    : '';

  const stageHitClass =
    !isRolling && lastEvent?.kind === 'fallout' && lastEvent.triggered
      ? 'is-hit'
      : '';

  return (
    <section
      className={`dice-stage ${stageHitClass}`}
      aria-label="系统内实况投骰台"
    >
      {/* Left: Visual Orb + Verdict */}
      <div className="dice-tray-visual">
        <div className={`d10-orb ${orbClass}`}>
          <div className="d10-orb-diamond" />
          <div className="d10-orb-number">
            {isRolling ? rollingFlicker : lastEvent ? lastEvent.rolled : 'd10'}
          </div>
        </div>

        <div className="dice-verdict-box">
          {isRolling ? (
            <>
              <div className="dice-verdict-title">正在投掷系统命运骰…</div>
              <div className="dice-verdict-sub">Spire 正在结算压力与反噬</div>
            </>
          ) : lastEvent ? (
            lastEvent.kind === 'fallout' ? (
              <>
                <div
                  className={`dice-verdict-title ${
                    lastEvent.triggered ? 'hit' : 'safe'
                  }`}
                >
                  {lastEvent.triggered
                    ? `⚡ 恶果命中！d10 出 ${lastEvent.rolled} < 计压 ${lastEvent.threshold}`
                    : `✓ 侥幸避过 · d10 出 ${lastEvent.rolled} ≥ 计压 ${lastEvent.threshold}`}
                </div>
                <div className="dice-verdict-sub">
                  目标：{lastEvent.agentName}（{lastEvent.timestamp}）
                  {lastEvent.triggered && (
                    <button
                      type="button"
                      className="btn btn-xs btn-crimson"
                      style={{ marginLeft: 8 }}
                      onClick={() =>
                        onReopenFalloutModal(
                          lastEvent.agentId,
                          lastEvent.rolled
                        )
                      }
                    >
                      <Flame size={11} />
                      <span>打开恶果裁决</span>
                    </button>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="dice-verdict-title">
                  加压掷骰 d{lastEvent.dieSides} → 掷出 +{lastEvent.rolled}
                </div>
                <div className="dice-verdict-sub">
                  {lastEvent.agentName} · {lastEvent.resistanceLabel} 承受压力（请继续掷 d10 检定恶果）
                </div>
              </>
            )
          ) : (
            <>
              <div className="dice-verdict-title">
                系统内置交互骰盘 · Live Dice Tray
              </div>
              <div className="dice-verdict-sub">
                原书规则（p.11）：d10 <strong>严格小于</strong> 计压值（d10 &lt; Stress）触发恶果
              </div>
            </>
          )}
        </div>
      </div>

      {/* Center: Quick Interactive Controls */}
      <div className="dice-controls-center">
        <div className="dice-quick-row">
          <select
            className="spire-select"
            style={{ width: 'auto', minWidth: 150, padding: '5px 8px' }}
            value={targetAgent?.id ?? ''}
            onChange={(e) => setSelectedAgentId(e.target.value)}
            disabled={!targetAgent}
            aria-label="选择目标特工"
          >
            {agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} (总计压 {getAgentTotalCountableStress(a)})
              </option>
            ))}
          </select>

          <select
            className="spire-select"
            style={{ width: 'auto', minWidth: 120, padding: '5px 8px' }}
            value={selectedRes}
            onChange={(e) => setSelectedRes(e.target.value as ResistanceKey)}
            disabled={!targetAgent}
            aria-label="选择压力抗性"
          >
            {RESISTANCE_ORDER.map((k) => (
              <option key={k} value={k}>
                {RESISTANCE_META[k].en} {RESISTANCE_META[k].zh}
              </option>
            ))}
          </select>

          {([3, 6, 8] as StressDieSize[]).map((die) => (
            <button
              key={die}
              type="button"
              className="btn btn-xs"
              disabled={!targetAgent || isRolling}
              onClick={() =>
                targetAgent &&
                onQuickRollStress(targetAgent.id, selectedRes, die)
              }
            >
              +d{die}
            </button>
          ))}
        </div>

        <div className="dice-quick-row">
          <button
            type="button"
            className="btn btn-crimson"
            disabled={!targetAgent || targetThreshold < 2 || isRolling}
            onClick={() => targetAgent && onQuickRollFallout(targetAgent)}
          >
            <Dices size={15} />
            <span>
              {targetAgent
                ? targetThreshold < 2
                  ? `安全 (计压 ${targetThreshold} · ≥2 可检定)`
                  : `系统掷恶果骰 d10（命中 < ${targetThreshold}）`
                : '请先登记特工'}
            </span>
          </button>

          <button
            type="button"
            className={`btn btn-xs ${lessLethalFallout ? 'btn-brass' : ''}`}
            onClick={onToggleLessLethal}
            title="原书 p.13 可选规则：Less Lethal Fallout 仅对比刚承受压力那一项抗性的计压值，而非 5 项总压"
          >
            <Shield size={12} />
            <span>
              {lessLethalFallout ? '低致命模式 (单项)' : '标准模式 (总压)'}
            </span>
          </button>
        </div>
      </div>

      {/* Right: Compact Live Feed */}
      <div className="dice-feed-mini">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            fontSize: 10,
            fontFamily: 'var(--font-mono)',
            color: 'var(--brass)',
            textTransform: 'uppercase',
          }}
        >
          <Sparkles size={11} />
          <span>RECENT ROLLS · 投骰流水</span>
        </div>
        {rollLogs.length === 0 ? (
          <div className="dice-feed-line">等待第一次投骰…</div>
        ) : (
          rollLogs.slice(0, 4).map((log) => (
            <div
              key={log.id}
              className={`dice-feed-line ${log.highlight || ''}`}
              title={`${log.agentName}: ${log.summary}`}
            >
              [{log.timestamp}] {log.agentName.split('·')[0].trim()} ·{' '}
              {log.summary}
            </div>
          ))
        )}
      </div>
    </section>
  );
};
