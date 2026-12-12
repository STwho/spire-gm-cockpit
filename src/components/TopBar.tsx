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

  return (
    <header className="topbar">
      <div className="brand-group">
        <div className="ministry-sigil" aria-hidden="true">
          <div className="ministry-sigil-inner">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 2L17 20H7L12 2Z"
                stroke="currentColor"
                strokeWidth="1.6"
              />
              <circle cx="12" cy="14" r="2.2" fill="#C81E32" />
            </svg>
          </div>
        </div>
        <div className="brand-title">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <h1>SPIRE // MINISTRY DOSSIER</h1>
            <span className="version-badge">v{APP_VERSION}</span>
          </div>
          <span>尖塔密档控制台 · Resistance Live GM Cockpit</span>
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
          <span>TRACKER · 实况追踪</span>
          <span className="tab-count-pill">{agentCount}</span>
        </button>
        <button
          type="button"
          className={`main-tab-btn ${activeTab === 'workbench' ? 'active' : ''}`}
          onClick={() => onSelectTab('workbench')}
        >
          <Layers size={14} />
          <span>WORKBENCH · 遭遇/即兴/备团</span>
          <span className="tab-count-pill">
            {adversaryCount}+{enabledNotesCount}
          </span>
        </button>
      </nav>

      <div className="topbar-actions">
        <button
          className="context-pill-btn"
          onClick={onJumpToPrepNotes}
          title="点击管理注入 Gemini 1M 上下文的备团笔记"
        >
          <FileText size={12} />
          <span>
            备团上下文: {enabledNotesCount} 份 (~
            {(enabledNotesTokens / 1000).toFixed(1)}k tok)
          </span>
        </button>

        <button
          className="btn"
          onClick={onOpenCheatSheet}
          title="全局规则、词条与领域速查 (Ctrl+K)"
        >
          <BookOpen size={14} />
          <span>词条速查</span>
          <span className="kbd-pill">Ctrl+K</span>
        </button>

        <button className="btn btn-crimson" onClick={onOpenNewAgent}>
          <Plus size={14} />
          <span>新增特工</span>
        </button>

        <button
          className="btn btn-ghost"
          onClick={onExportBackup}
          title="导出本地 JSON 备份（自动剥离 API Key）"
        >
          <Download size={14} />
        </button>

        <button
          className="btn btn-ghost"
          onClick={() => fileInputRef.current?.click()}
          title="导入 JSON 备份"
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

        <button
          className={`btn ${hasApiKey ? 'btn-brass' : ''}`}
          onClick={onOpenSettings}
          title={`当前生成模型: ${modelName}`}
        >
          <Settings size={14} />
          <span>{hasApiKey ? modelName : '配置 Gemini'}</span>
        </button>
      </div>
    </header>
  );
};
