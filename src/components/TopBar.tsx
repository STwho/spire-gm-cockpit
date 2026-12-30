import React, { useRef } from 'react';
import {
  BookOpen,
  Download,
  FileText,
  Layers,
  Plus,
  Settings,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import { MainTab } from '../types/spire';
import { APP_VERSION } from '../version';

interface TopBarProps {
  activeTab: MainTab;
  hasApiKey: boolean;
  modelName: string;
  agentCount: number;
  adversaryCount: number;
  enabledNotesCount: number;
  enabledNotesTokens: number;
  onSelectTab: (tab: MainTab) => void;
  onJumpToPrepNotes: () => void;
  onOpenCheatSheet: () => void;
  onOpenNewAgent: () => void;
  onOpenSettings: () => void;
  onExportBackup: () => void;
  onImportBackup: (jsonText: string) => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  hasApiKey,
  modelName,
  agentCount,
  adversaryCount,
  enabledNotesCount,
  enabledNotesTokens,
  onSelectTab,
  onJumpToPrepNotes,
  onOpenCheatSheet,
  onOpenNewAgent,
  onOpenSettings,
  onExportBackup,
  onImportBackup,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportBackup(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const compactModel = modelName
    .replace(/^gemini-/, '')
    .replace(/-preview.*$/, '');

  return (
    <header className="topbar">
      <div className="brand-group">
        <div className="ministry-sigil" aria-hidden="true">
          <div className="ministry-sigil-inner">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 2L17 20H7L12 2Z"
                stroke="currentColor"
                strokeWidth="1.6"
              />
              <circle cx="12" cy="14" r="2.2" fill="#c42336" />
            </svg>
          </div>
        </div>
        <div className="brand-title">
          <div className="brand-wordmark-row">
            <h1>SPIRE</h1>
            <span className="version-text">v{APP_VERSION}</span>
          </div>
          <span className="brand-subtitle">尖塔密档控制台</span>
        </div>
      </div>

      {/* Main 2-Tab Navigation */}
      <nav className="main-tabs-nav" aria-label="主工作区切换">
        <button
          type="button"
          className={`main-tab-btn ${activeTab === 'tracker' ? 'active' : ''}`}
          onClick={() => onSelectTab('tracker')}
        >
          <ShieldAlert size={14} />
          <span>实况追踪</span>
          <span className="tab-count-text">{agentCount}</span>
        </button>
        <button
          type="button"
          className={`main-tab-btn ${activeTab === 'workbench' ? 'active' : ''}`}
          onClick={() => onSelectTab('workbench')}
        >
          <Layers size={14} />
          <span>备团工作台</span>
          <span className="tab-count-text">
            {adversaryCount}+{enabledNotesCount}
          </span>
        </button>
      </nav>

      <div className="topbar-actions">
        <button
          className="context-pill-btn"
          onClick={onJumpToPrepNotes}
          title={`备团上下文：已启用 ${enabledNotesCount} 份（约 ${(enabledNotesTokens / 1000).toFixed(1)}k tokens），点击管理`}
        >
          <FileText size={13} />
          <span>
            {enabledNotesCount} 份 · {(enabledNotesTokens / 1000).toFixed(1)}k
          </span>
        </button>

        <button
          className="btn btn-ghost"
          onClick={onOpenCheatSheet}
          title="全局规则、词条与 208 项职业能力速查 (Ctrl+K)"
        >
          <BookOpen size={14} />
          <span className="topbar-label-desktop">速查</span>
          <span className="kbd-pill topbar-label-desktop">Ctrl+K</span>
        </button>

        <button className="btn btn-crimson" onClick={onOpenNewAgent} title="新增特工密档">
          <Plus size={14} />
          <span className="topbar-label-desktop">新增特工</span>
        </button>

        <div className="topbar-icon-group">
          <button
            className="btn btn-ghost btn-icon"
            onClick={onExportBackup}
            title="导出本地 JSON 备份（自动剥离 API Key）"
            aria-label="导出本地备份"
          >
            <Download size={14} />
          </button>

          <button
            className="btn btn-ghost btn-icon"
            onClick={() => fileInputRef.current?.click()}
            title="导入 JSON 备份"
            aria-label="导入本地备份"
          >
            <Upload size={14} />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />
        </div>

        <button
          className={`btn ${hasApiKey ? 'btn-brass' : ''}`}
          onClick={onOpenSettings}
          title={`当前生成模型: ${modelName}`}
        >
          <Settings size={14} />
          <span className="topbar-label-desktop">
            {hasApiKey ? compactModel : '配置 Gemini'}
          </span>
        </button>
      </div>
    </header>
  );
};
