import React, { useRef, useState } from 'react';
import {
  CheckSquare,
  Edit3,
  FileText,
  FileUp,
  Plus,
  Square,
  Trash2,
} from 'lucide-react';
import { PrepNoteFile } from '../types/spire';
import { estimateNoteTokens, formatBytes } from '../utils/notesDb';

interface PrepNotesPanelProps {
  notes: PrepNoteFile[];
  onUpsertNote: (note: PrepNoteFile) => Promise<void>;
  onRemoveNote: (id: string) => Promise<void>;
}

const MAX_PDF_BYTES = 15 * 1024 * 1024;
const MAX_TEXT_BYTES = 4 * 1024 * 1024;

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error(`读取文本文件失败：${file.name}`));
    reader.readAsText(file, 'utf-8');
  });
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error(`读取 PDF 文件失败：${file.name}`));
    reader.readAsDataURL(file);
  });
}

export const PrepNotesPanel: React.FC<PrepNotesPanelProps> = ({
  notes,
  onUpsertNote,
  onRemoveNote,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [editingNote, setEditingNote] = useState<PrepNoteFile | null>(null);
  const [draftName, setDraftName] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [isCreatingText, setIsCreatingText] = useState(false);

  const enabledNotes = notes.filter((n) => n.enabled);
  const totalEnabledTokens = enabledNotes.reduce(
    (sum, n) => sum + n.estimatedTokens,
    0
  );

  const processFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg(null);

    for (const file of Array.from(fileList)) {
      const lower = file.name.toLowerCase();
      const isPdf = file.type === 'application/pdf' || lower.endsWith('.pdf');
      try {
        if (isPdf) {
          if (file.size > MAX_PDF_BYTES) {
            setErrorMsg(`文件 ${file.name} 超过 15MB PDF 单文件限制。`);
            continue;
          }
          const base64 = await readFileAsBase64(file);
          const note: PrepNoteFile = {
            id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: file.name,
            mimeType: 'application/pdf',
            kind: 'pdf',
            content: base64,
            sizeBytes: file.size,
            estimatedTokens: estimateNoteTokens('pdf', base64, file.size),
            enabled: true,
            updatedAt: new Date().toISOString(),
          };
          await onUpsertNote(note);
        } else {
          if (file.size > MAX_TEXT_BYTES) {
            setErrorMsg(`文本文件 ${file.name} 超过 4MB 限制。`);
            continue;
          }
          const text = await readFileAsText(file);
          const note: PrepNoteFile = {
            id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: file.name,
            mimeType: file.type || 'text/markdown',
            kind: 'text',
            content: text,
            sizeBytes: file.size,
            estimatedTokens: estimateNoteTokens('text', text, file.size),
            enabled: true,
            updatedAt: new Date().toISOString(),
          };
          await onUpsertNote(note);
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : '导入文件失败');
      }
    }
  };

  const startCreateTextNote = () => {
    setEditingNote(null);
    setDraftName(`尖塔备团笔记-${new Date().toISOString().slice(5, 10)}.md`);
    setDraftContent(
      '## 当前区域与势力\n- 地点：\n- 关键 NPC：\n- 隐秘线索 / 尚未引爆的危机：\n'
    );
    setIsCreatingText(true);
  };

  const startEditNote = (note: PrepNoteFile) => {
    setIsCreatingText(false);
    setEditingNote(note);
    setDraftName(note.name);
    setDraftContent(note.kind === 'text' ? note.content : '');
  };

  const handleSaveTextDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = draftName.trim() || '未命名备团笔记.md';
    if (editingNote && editingNote.kind === 'pdf') {
      await onUpsertNote({
        ...editingNote,
        name: cleanName,
        updatedAt: new Date().toISOString(),
      });
      setEditingNote(null);
      return;
    }
    const bytes = new Blob([draftContent]).size;
    const note: PrepNoteFile = editingNote
      ? {
          ...editingNote,
          name: cleanName,
          content: draftContent,
          sizeBytes: bytes,
          estimatedTokens: estimateNoteTokens('text', draftContent, bytes),
          updatedAt: new Date().toISOString(),
        }
      : {
          id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: cleanName,
          mimeType: 'text/markdown',
          kind: 'text',
          content: draftContent,
          sizeBytes: bytes,
          estimatedTokens: estimateNoteTokens('text', draftContent, bytes),
          enabled: true,
          updatedAt: new Date().toISOString(),
        };
    await onUpsertNote(note);
    setEditingNote(null);
    setIsCreatingText(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Context Summary Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          flexWrap: 'wrap',
          padding: '10px 12px',
          border: '1px solid var(--border-brass)',
          background: 'rgba(194, 155, 89, 0.08)',
        }}
      >
        <div style={{ fontSize: 12 }}>
          <strong style={{ color: '#f3d7a0' }}>
            大上下文备团资料库（IndexedDB 持久化）
          </strong>
          <div style={{ color: 'var(--text-muted)', marginTop: 2 }}>
            当前已启用{' '}
            <strong style={{ color: 'var(--text-parchment)' }}>
              {enabledNotes.length} / {notes.length}
            </strong>{' '}
            份密档注入 Gemini 上下文 · 估算约{' '}
            <strong style={{ color: '#f3d7a0', fontFamily: 'var(--font-mono)' }}>
              ~{totalEnabledTokens.toLocaleString()}
            </strong>{' '}
            tokens（Gemini 3.5 / 3.8 / 4 均支持 1,000,000 tokens 窗口）
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-brass" onClick={startCreateTextNote}>
            <Plus size={14} />
            <span>新建备团笔记</span>
          </button>
          <button
            className="btn btn-crimson"
            onClick={() => fileInputRef.current?.click()}
          >
            <FileUp size={14} />
            <span>上传 MD / TXT / PDF</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".md,.txt,.json,.csv,.yaml,.yml,.html,.pdf,text/plain,text/markdown,application/pdf"
            style={{ display: 'none' }}
            onChange={(e) => {
              processFiles(e.target.files);
              e.target.value = '';
            }}
          />
        </div>
      </div>

      {/* Dropzone */}
      <div
        className={`dropzone-box ${isDragging ? 'is-dragging' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          processFiles(e.dataTransfer.files);
        }}
      >
        <FileUp size={20} style={{ color: 'var(--brass)' }} />
        <div style={{ fontSize: 12 }}>
          将你的战役大纲、世界观设定、NPC 名录（<code>.md</code> /{' '}
          <code>.txt</code> / <code>.json</code>）或模组手册（<code>.pdf</code>
          ，≤15MB）直接拖到这里
        </div>
        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
          生成恶果或即兴扩写时，勾选「启用」的备团文件会自动附带给 Gemini，让 AI 精准调用你设定的地名、势力与伏笔
        </div>
      </div>

      {errorMsg && <div className="notice-error">{errorMsg}</div>}

      {/* Inline Text Note Editor */}
      {(isCreatingText || editingNote) && (
        <form
          onSubmit={handleSaveTextDraft}
          style={{
            border: '1px solid var(--crimson)',
            background: 'var(--bg-slate)',
            padding: 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div className="field-label">
            <span>
              {editingNote
                ? editingNote.kind === 'pdf'
                  ? '重命名 PDF 备团档案'
                  : '编辑备团文本笔记'
                : '新建备团文本笔记'}
            </span>
          </div>
          <input
            className="spire-input"
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            placeholder="文件名（例如：红街秘密教团线人录.md）"
          />
          {(!editingNote || editingNote.kind === 'text') && (
            <textarea
              className="spire-textarea"
              rows={8}
              value={draftContent}
              onChange={(e) => setDraftContent(e.target.value)}
              placeholder="在此粘贴或撰写战役备团资料、NPC 关系网、正在进行的暗线倒计时..."
            />
          )}
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="btn btn-xs"
              onClick={() => {
                setIsCreatingText(false);
                setEditingNote(null);
              }}
            >
              取消
            </button>
            <button type="submit" className="btn btn-xs btn-crimson">
              保存至本地密档库
            </button>
          </div>
        </form>
      )}

      {/* Notes Grid */}
      {notes.length === 0 ? (
        <div
          style={{
            padding: 24,
            textAlign: 'center',
            fontSize: 12,
            color: 'var(--text-muted)',
            border: '1px dashed var(--border-subtle)',
          }}
        >
          暂未放入任何备团笔记。点击「新建备团笔记」或上传本地 Markdown / TXT / PDF 文件即可利用 Gemini 的 1M 大上下文。
        </div>
      ) : (
        <div className="workbench-grid">
          {notes.map((note) => (
            <div
              key={note.id}
              className={`prep-note-card ${!note.enabled ? 'is-disabled' : ''}`}
            >
              <div className="wb-card-header">
                <div style={{ minWidth: 0 }}>
                  <div
                    className="wb-card-title"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      wordBreak: 'break-all',
                    }}
                  >
                    <FileText size={14} style={{ color: 'var(--brass)', flexShrink: 0 }} />
                    <span>{note.name}</span>
                  </div>
                  <div className="wb-card-sub" style={{ fontFamily: 'var(--font-mono)' }}>
                    {note.kind.toUpperCase()} · {formatBytes(note.sizeBytes)} · ~
                    {note.estimatedTokens.toLocaleString()} tok
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                  <button
                    className="btn btn-xs btn-ghost"
                    onClick={() => startEditNote(note)}
                    title={note.kind === 'pdf' ? '重命名 PDF' : '编辑笔记内容'}
                  >
                    <Edit3 size={12} />
                    <span>{note.kind === 'pdf' ? '重命名' : '编辑'}</span>
                  </button>
                  <button
                    className="btn btn-xs btn-ghost"
                    onClick={() => onRemoveNote(note.id)}
                    title="删除此备团文件"
                  >
                    <Trash2 size={12} />
                    <span>删除</span>
                  </button>
                </div>
              </div>

              {note.kind === 'text' ? (
                <div
                  style={{
                    fontSize: 11,
                    color: 'var(--text-muted)',
                    background: 'rgba(11, 11, 14, 0.55)',
                    padding: 8,
                    maxHeight: 84,
                    overflow: 'hidden',
                    whiteSpace: 'pre-wrap',
                    lineHeight: 1.45,
                  }}
                >
                  {note.content.slice(0, 240)}
                  {note.content.length > 240 ? '…' : ''}
                </div>
              ) : (
                <div
                  style={{
                    fontSize: 11,
                    color: 'var(--text-muted)',
                    background: 'rgba(11, 11, 14, 0.55)',
                    padding: 8,
                  }}
                >
                  原生 PDF 文档已就绪，开启注入后将随请求直接发送给 Gemini 多模态解析。
                </div>
              )}

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <button
                  type="button"
                  className={`btn btn-xs ${note.enabled ? 'btn-brass' : ''}`}
                  onClick={() =>
                    onUpsertNote({ ...note, enabled: !note.enabled })
                  }
                >
                  {note.enabled ? (
                    <CheckSquare size={12} />
                  ) : (
                    <Square size={12} />
                  )}
                  <span>
                    {note.enabled ? '已注入 AI 上下文' : '已停用（点击启用）'}
                  </span>
                </button>
                <span style={{ fontSize: 10, color: 'var(--text-dim)' }}>
                  {new Date(note.updatedAt).toLocaleDateString('zh-CN')}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
