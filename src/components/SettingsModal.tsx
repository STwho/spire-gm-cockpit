import React, { useState } from 'react';
import {
  Check,
  KeyRound,
  RefreshCw,
  RotateCcw,
  ShieldOff,
  X,
} from 'lucide-react';
import {
  DEFAULT_SPIRE_SYSTEM_INSTRUCTION,
  GENERATE_MODEL_PRESETS,
  REVIEW_MODEL_PRESETS,
  RemoteModelInfo,
  listAvailableGeminiModels,
  testGeminiConnection,
} from '../services/geminiService';
import { GeminiSettings, ThinkingLevelOption } from '../types/spire';
import { APP_VERSION } from '../version';

interface SettingsModalProps {
  settings: GeminiSettings;
  onSave: (next: GeminiSettings) => void;
  onResetDemo: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onSave,
  onResetDemo,
  onClose,
}) => {
  const [apiKey, setApiKey] = useState(settings.apiKey);
  const [model, setModel] = useState(settings.model || 'gemini-3.5-flash-lite');
  const [reviewModel, setReviewModel] = useState(
    settings.reviewModel || 'gemini-4-hydrogen'
  );
  const [temperature, setTemperature] = useState(settings.temperature ?? 1.25);
  const [topP, setTopP] = useState(settings.topP ?? 0.95);
  const [maxOutputTokens, setMaxOutputTokens] = useState(
    settings.maxOutputTokens ?? 8192
  );
  const [thinkingLevel, setThinkingLevel] = useState<ThinkingLevelOption>(
    settings.thinkingLevel || 'auto'
  );
  const [safetyBlockNone, setSafetyBlockNone] = useState(
    settings.safetyBlockNone !== false
  );
  const [lessLethalFallout, setLessLethalFallout] = useState(
    Boolean(settings.lessLethalFallout)
  );
  const [systemInstruction, setSystemInstruction] = useState(
    settings.systemInstruction || DEFAULT_SPIRE_SYSTEM_INSTRUCTION
  );

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [remoteModels, setRemoteModels] = useState<RemoteModelInfo[]>([]);
  const [confirmReset, setConfirmReset] = useState(false);

  const buildDraftSettings = (): GeminiSettings => ({
    apiKey: apiKey.trim(),
    model: model.trim() || 'gemini-3.5-flash-lite',
    reviewModel: reviewModel.trim() || 'gemini-4-hydrogen',
    temperature,
    topP,
    maxOutputTokens: Math.max(256, maxOutputTokens || 8192),
    thinkingLevel,
    safetyBlockNone,
    lessLethalFallout,
    systemInstruction:
      systemInstruction.trim() || DEFAULT_SPIRE_SYSTEM_INSTRUCTION,
  });

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const msg = await testGeminiConnection(buildDraftSettings(), model);
      setTestResult({ ok: true, message: msg });
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : '连接失败',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleFetchModels = async () => {
    setFetchingModels(true);
    setTestResult(null);
    try {
      const list = await listAvailableGeminiModels(apiKey);
      setRemoteModels(list);
      setTestResult({
        ok: true,
        message: `已拉取 ${list.length} 个支持 generateContent 的可用模型`,
      });
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : '拉取失败',
      });
    } finally {
      setFetchingModels(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(buildDraftSettings());
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="modal-header">
          <div className="modal-title">
            <h3>
              GEMINI NATIVE ENGINE · 接口与调参配置 (v{APP_VERSION})
            </h3>
            <span>
              API Key 仅保存在本机浏览器 localStorage；默认启用 1M 大上下文与 Spire 世界观指令
            </span>
          </div>
          <button className="btn btn-ghost btn-xs" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSave} className="modal-body">
          {/* API Key */}
          <div className="field-group">
            <label className="field-label">
              <span>Gemini API Key</span>
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
                style={{ color: 'var(--text-muted)', fontSize: 11 }}
              >
                前往 Google AI Studio 获取 ↗
              </a>
            </label>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <div style={{ position: 'relative', flex: 1 }}>
                <KeyRound
                  size={14}
                  style={{
                    position: 'absolute',
                    left: 10,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-muted)',
                  }}
                />
                <input
                  type="password"
                  className="spire-input"
                  style={{ paddingLeft: 32 }}
                  placeholder="AIzaSy..."
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                />
              </div>
              {apiKey && (
                <button
                  type="button"
                  className="btn btn-xs"
                  onClick={() => {
                    setApiKey('');
                    onSave({ ...buildDraftSettings(), apiKey: '' });
                    setTestResult({
                      ok: true,
                      message: '已从本机浏览器清空 API Key',
                    });
                  }}
                  title="立即清空输入框及本机存储的 API Key"
                >
                  清空 Key
                </button>
              )}
            </div>
          </div>

          {/* Connection & Fetch Remote Models */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              flexWrap: 'wrap',
            }}
          >
            <button
              type="button"
              className="btn btn-brass btn-xs"
              onClick={handleTest}
              disabled={testing}
            >
              {testing ? '正在验证...' : `测试连接 (${model})`}
            </button>
            <button
              type="button"
              className="btn btn-xs"
              onClick={handleFetchModels}
              disabled={fetchingModels}
            >
              <RefreshCw size={12} />
              <span>
                {fetchingModels ? '拉取中...' : '拉取账号可用模型列表'}
              </span>
            </button>
            {testResult && (
              <span
                style={{
                  fontSize: 12,
                  color: testResult.ok ? '#8ee0a8' : '#ff8e9b',
                }}
              >
                {testResult.message}
              </span>
            )}
          </div>

          {remoteModels.length > 0 && (
            <div
              style={{
                border: '1px solid var(--border-subtle)',
                background: 'rgba(11,11,14,0.6)',
                padding: 8,
              }}
            >
              <div className="chips-row-label" style={{ marginBottom: 5 }}>
                点击将远端模型设为「默认生成模型」（按住 Shift 点击设为「Review 模型」）
              </div>
              <div
                className="chips-wrap"
                style={{ maxHeight: 96, overflowY: 'auto' }}
              >
                {remoteModels.map((rm) => (
                  <button
                    key={rm.id}
                    type="button"
                    className={`chip-btn ${
                      model === rm.id || reviewModel === rm.id ? 'selected' : ''
                    }`}
                    onClick={(e) => {
                      if (e.shiftKey) setReviewModel(rm.id);
                      else setModel(rm.id);
                    }}
                    title={rm.displayName}
                  >
                    {rm.id}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Primary Generation Model & Review Model */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
              gap: 12,
            }}
          >
            <div className="field-group">
              <label className="field-label">
                默认快速生成模型（Generate Model）
              </label>
              <div className="chips-wrap">
                {GENERATE_MODEL_PRESETS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`chip-btn ${model === m.id ? 'selected' : ''}`}
                    onClick={() => setModel(m.id)}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <input
                className="spire-input"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="gemini-3.5-flash-lite"
              />
            </div>

            <div className="field-group">
              <label className="field-label">
                二阶段审校模型（Review & Improve）
              </label>
              <div className="chips-wrap">
                {REVIEW_MODEL_PRESETS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`chip-btn ${
                      reviewModel === m.id ? 'selected' : ''
                    }`}
                    onClick={() => setReviewModel(m.id)}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <input
                className="spire-input"
                value={reviewModel}
                onChange={(e) => setReviewModel(e.target.value)}
                placeholder="gemini-4-hydrogen"
              />
            </div>
          </div>

          {/* Temperature, Top-P, Max Tokens, Thinking Level */}
          <div
            style={{
              border: '1px solid var(--border-subtle)',
              background: 'rgba(11, 11, 14, 0.5)',
              padding: 10,
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))',
              gap: 12,
            }}
          >
            <div className="field-group">
              <label className="field-label">
                <span>Temperature（温度）</span>
                <strong style={{ fontFamily: 'var(--font-mono)' }}>
                  {temperature.toFixed(2)}
                </strong>
              </label>
              <input
                type="range"
                min={0}
                max={2}
                step={0.05}
                value={temperature}
                onChange={(e) => setTemperature(Number(e.target.value))}
                style={{ accentColor: 'var(--crimson)' }}
              />
              <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                默认 1.25（创意与尖塔野性较高，范围 0.0–2.0）
              </span>
            </div>

            <div className="field-group">
              <label className="field-label">
                <span>Top-P</span>
                <strong style={{ fontFamily: 'var(--font-mono)' }}>
                  {topP.toFixed(2)}
                </strong>
              </label>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={topP}
                onChange={(e) => setTopP(Number(e.target.value))}
                style={{ accentColor: 'var(--brass)' }}
              />
            </div>

            <div className="field-group">
              <label className="field-label">Max Output Tokens</label>
              <input
                type="number"
                min={512}
                max={65536}
                step={512}
                className="spire-input"
                value={maxOutputTokens}
                onChange={(e) => setMaxOutputTokens(Number(e.target.value))}
              />
            </div>

            <div className="field-group">
              <label className="field-label">Thinking Level（推理深度）</label>
              <select
                className="spire-select"
                value={thinkingLevel}
                onChange={(e) =>
                  setThinkingLevel(e.target.value as ThinkingLevelOption)
                }
              >
                <option value="auto">auto（遵循模型默认）</option>
                <option value="minimal">minimal（最快）</option>
                <option value="low">low（轻量思考）</option>
                <option value="medium">medium（均衡）</option>
                <option value="high">high（深度推敲）</option>
              </select>
            </div>
          </div>

          {/* Safety Settings: BLOCK_NONE */}
          <div
            style={{
              border: '1px solid var(--border-brass)',
              background: 'rgba(194, 155, 89, 0.08)',
              padding: 10,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 12,
                  fontWeight: 600,
                  color: '#f3d7a0',
                }}
              >
                <ShieldOff size={14} />
                <span>安全过滤拉至最低（Safety Settings: BLOCK_NONE）</span>
              </div>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                暗黑奇幻包含暴力、血肉伤害与暗杀阴谋；开启后将 Harassment / Hate Speech / Sexually Explicit / Dangerous Content 全部设为 BLOCK_NONE
              </span>
            </div>

            <button
              type="button"
              className={`btn btn-xs ${
                safetyBlockNone ? 'btn-crimson' : ''
              }`}
              onClick={() => setSafetyBlockNone((v) => !v)}
            >
              {safetyBlockNone ? '✓ 已全部 BLOCK_NONE' : '未关闭安全拦截'}
            </button>
          </div>

          {/* Less Lethal Fallout Rule Variant (p.13) */}
          <div
            style={{
              border: '1px solid var(--border-subtle)',
              background: 'rgba(11, 11, 14, 0.5)',
              padding: 10,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <strong style={{ fontSize: 12, color: 'var(--text-parchment)' }}>
                低致命恶果变体规则（Less Lethal Fallout · 原书 p.13）
              </strong>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                默认（关闭）按 5 项抗性总计压检定；开启后仅对比刚承受压力那一项的单项计压值（适合长线战役保命）
              </span>
            </div>
            <button
              type="button"
              className={`btn btn-xs ${lessLethalFallout ? 'btn-brass' : ''}`}
              onClick={() => setLessLethalFallout((v) => !v)}
            >
              {lessLethalFallout ? '✓ 已开启低致命模式' : '标准总压模式'}
            </button>
          </div>

          {/* Spire System Instructions */}
          <div className="field-group">
            <label className="field-label">
              <span>
                Spire 世界观专属 System Instructions（{systemInstruction.length} 字）
              </span>
              <button
                type="button"
                className="btn btn-xs btn-ghost"
                onClick={() =>
                  setSystemInstruction(DEFAULT_SPIRE_SYSTEM_INSTRUCTION)
                }
              >
                <RotateCcw size={11} />
                <span>恢复默认 Spire 设定</span>
              </button>
            </label>
            <textarea
              className="spire-textarea"
              rows={6}
              value={systemInstruction}
              onChange={(e) => setSystemInstruction(e.target.value)}
            />
          </div>

          <div
            style={{
              paddingTop: 8,
              borderTop: '1px solid var(--border-subtle)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              重置示例队伍与敌人数据（保留 API Key 与备团笔记）
            </span>
            {!confirmReset ? (
              <button
                type="button"
                className="btn btn-xs"
                onClick={() => setConfirmReset(true)}
              >
                <RotateCcw size={12} />
                <span>恢复初始示例</span>
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-xs btn-crimson"
                onClick={() => {
                  onResetDemo();
                  setConfirmReset(false);
                  onClose();
                }}
              >
                确认重置示例数据
              </button>
            )}
          </div>

          <div
            className="modal-footer"
            style={{
              padding: '10px 0 0',
              border: 'none',
              background: 'transparent',
            }}
          >
            <button type="button" className="btn" onClick={onClose}>
              取消
            </button>
            <button type="submit" className="btn btn-crimson">
              <Check size={14} />
              <span>保存全部配置</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
