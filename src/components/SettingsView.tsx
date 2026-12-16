import React, { useEffect, useRef, useState } from 'react';
import { useResumeAgent } from '../store/useResumeAgentStore';
import { AppSettings } from '../types/app';
import { AI_AVATAR_PRESETS, AiAssistantAvatar } from './shared/AiAvatar';
import {
  AiAvatarCropModal,
  AiAvatarPreviewModal,
  loadImageFromFile,
  loadImageFromUrl,
} from './shared/AiAvatarModals';
import { IconNavRail, RightUtilityStrip } from './shared/AppChrome';
import { clearExportDirectoryHandle, pickExportDirectory } from '../utils/exportDirectory';
import { clearDeepSeekKey, hasDeepSeekKey, saveDeepSeekKey, testDeepSeekConnection } from '../lib/deepseek';



const PROVIDER_PRESETS: {
  id: AppSettings['aiProvider'];
  label: string;
  url: string;
  model: string;
}[] = [
  {
    id: 'gemini',
    label: 'Gemini 4',
    url: 'https://generativelanguage.googleapis.com',
    model: 'gemini-4-hydrogen',
  },
  { id: 'deepseek', label: 'DeepSeek', url: 'https://api.deepseek.com', model: 'deepseek-flash' },
  { id: 'openai', label: 'OpenAI', url: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  {
    id: 'zhipu',
    label: '智谱 AI',
    url: 'https://open.bigmodel.cn/api/paas/v4',
    model: 'glm-4-flash',
  },
];

const API_CONSENT_STORAGE_KEY = 'resume_agent_deepseek_standing_consent_v1';

export const SettingsView: React.FC = () => {
  const {
    activeView,
    navigate,
    settings,
    updateSettings,
    exportMarkdown,
    exportFullBackup,
    importFullBackup,
  } = useResumeAgent();

  const [draft, setDraft] = useState<AppSettings>(settings);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [keyStored, setKeyStored] = useState(false);
  const [hintMsg, setHintMsg] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{
    status: 'idle' | 'loading' | 'ok' | 'error';
    text: string;
  }>({ status: 'idle', text: '测试连接与工具调用' });
  const backupInputRef = useRef<HTMLInputElement>(null);
  const aiAvatarInputRef = useRef<HTMLInputElement>(null);
  const lastRawAiAvatarImgRef = useRef<HTMLImageElement | null>(null);
  const [cropSourceImg, setCropSourceImg] = useState<HTMLImageElement | null>(null);
  const [showAvatarPreview, setShowAvatarPreview] = useState(false);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const handleSave = () => {
    if (!(draft.exportSavePath || '').startsWith('已授权本地文件夹：')) {
      void clearExportDirectoryHandle();
    }
    updateSettings(draft);
    setHintMsg('设置已保存至本机');
    setTimeout(() => setHintMsg(null), 2000);
  };

  const handleCancel = () => {
    setDraft(settings);
    setApiKeyInput('');
    setHintMsg('已还原上次保存的设置');
    setTimeout(() => setHintMsg(null), 1600);
  };

  const handleTestConnection = async () => {
    setTestResult({ status: 'loading', text: '正在测试连接…' });
    try {
      if (apiKeyInput.trim()) {
        await saveDeepSeekKey(apiKeyInput);
        setApiKeyInput('');
        setKeyStored(true);
      }
      const result = await testDeepSeekConnection(draft.aiModelId);
      setTestResult({
        status: 'ok',
        text: result,
      });
    } catch (err) {
      setTestResult({
        status: 'error',
        text: err instanceof Error ? err.message : '连接检测失败',
      });
    }
  };

  const handleImportBackup = async (file: File | undefined) => {
    if (!file) return;
    try {
      const txt = await file.text();
      const ok = importFullBackup(txt);
      setHintMsg(ok ? '完整备份已成功恢复至本机' : '备份文件格式无效，无法导入');
    } catch {
      setHintMsg('读取备份文件失败');
    }
    if (backupInputRef.current) backupInputRef.current.value = '';
    setTimeout(() => setHintMsg(null), 2400);
  };

  const handleSelectAiAvatarPreset = (presetId: string) => {
    setDraft((prev) => ({ ...prev, aiAvatarId: presetId }));
    updateSettings({ aiAvatarId: presetId });
    setHintMsg('已更换 API 对话头像');
    setTimeout(() => setHintMsg(null), 1800);
  };

  const handleUploadAiAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const img = await loadImageFromFile(file);
      lastRawAiAvatarImgRef.current = img;
      setCropSourceImg(img);
    } catch {
      setHintMsg('头像读取失败，请选择 PNG、JPG 或 WebP 图片');
      setTimeout(() => setHintMsg(null), 2200);
    }
    if (aiAvatarInputRef.current) aiAvatarInputRef.current.value = '';
  };

  const handleConfirmCroppedAiAvatar = (croppedDataUrl: string) => {
    setDraft((prev) => ({ ...prev, aiAvatarId: 'custom', aiAvatarCustomUrl: croppedDataUrl }));
    updateSettings({ aiAvatarId: 'custom', aiAvatarCustomUrl: croppedDataUrl });
    setCropSourceImg(null);
    setHintMsg('已裁切并应用自定义 API 对话头像');
    setTimeout(() => setHintMsg(null), 2000);
  };

  const handleOpenRecrop = async () => {
    setShowAvatarPreview(false);
    if (lastRawAiAvatarImgRef.current) {
      setCropSourceImg(lastRawAiAvatarImgRef.current);
      return;
    }
    if (!draft.aiAvatarCustomUrl) return;
    try {
      const img = await loadImageFromUrl(draft.aiAvatarCustomUrl);
      setCropSourceImg(img);
    } catch {
      setHintMsg('无法重新载入头像进行裁切');
      setTimeout(() => setHintMsg(null), 2000);
    }
  };

  const handlePickExportDirectory = async () => {
    const result = await pickExportDirectory();
    if (result.status === 'ok') {
      const nextPath = `已授权本地文件夹：${result.name}`;
      setDraft((prev) => ({ ...prev, exportSavePath: nextPath }));
      updateSettings({ exportSavePath: nextPath });
      setHintMsg(`导出保存路径已绑定至文件夹「${result.name}」`);
      setTimeout(() => setHintMsg(null), 2400);
      return;
    }
    if (result.status === 'unsupported') {
      setHintMsg(result.reason);
      setTimeout(() => setHintMsg(null), 3200);
    }
  };

  const handleResetExportSavePath = async () => {
    await clearExportDirectoryHandle();
    const defaultPath = '浏览器默认下载目录';
    setDraft((prev) => ({ ...prev, exportSavePath: defaultPath }));
    updateSettings({ exportSavePath: defaultPath });
    setHintMsg('已恢复默认导出保存路径');
    setTimeout(() => setHintMsg(null), 2000);
  };



  return (
    <div className="min-h-[max(100vh,640px)] flex bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      {/* Column 1: Slim Left Icon Navigation Rail */}
      <IconNavRail activeSection="settings" />

      {/* Column 2: Settings Category Sidebar */}
      <aside
        aria-label="应用设置导航"
        className="w-60 shrink-0 border-r border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface flex flex-col justify-between p-gutter-md"
      >
        <div className="flex flex-col gap-gutter-sm">
          <div className="px-3 py-1.5 flex items-center justify-between">
            <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              应用设置
            </span>
          </div>

          <nav className="flex flex-col gap-1" aria-label="设置分类列表">
            <button
              type="button"
              onClick={() => navigate('settings-ai')}
              aria-current={activeView === 'settings-ai' ? 'page' : undefined}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-full font-label text-label-md transition-colors text-left cursor-pointer ${
                activeView === 'settings-ai'
                  ? 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-semibold'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low'
              }`}
            >
              <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                smart_toy
              </span>
              <span>全局 AI 配置</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('settings-export')}
              aria-current={activeView === 'settings-export' ? 'page' : undefined}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-full font-label text-label-md transition-colors text-left cursor-pointer ${
                activeView === 'settings-export'
                  ? 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-semibold'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low'
              }`}
            >
              <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                ios_share
              </span>
              <span>个人信息导出</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('settings-templates')}
              aria-current={activeView === 'settings-templates' ? 'page' : undefined}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-full font-label text-label-md transition-colors text-left cursor-pointer ${
                activeView === 'settings-templates'
                  ? 'bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-semibold'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low'
              }`}
            >
              <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                style
              </span>
              <span>简历模板设置</span>
            </button>
          </nav>
        </div>

        <div className="pt-gutter-md border-t border-dashed border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('profile-library')}
            className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-full text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              arrow_back
            </span>
            <span>返回信息库</span>
          </button>
          <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            v2.4
          </span>
        </div>
      </aside>

      {/* Column 3: Main Settings Content */}
      <main className="flex-1 min-w-0 bg-light-surface dark:bg-dark-surface flex flex-col justify-between">
        <div className="w-full max-w-4xl mx-auto px-6 sm:px-gutter-xl pt-10 sm:pt-16 pb-gutter-lg flex flex-col gap-gutter-lg">
          {/* Mobile Sub-Tabs */}
          <div className="flex md:hidden items-center gap-2 overflow-x-auto pb-1">
            {(
              [
                { view: 'settings-ai', label: '全局 AI 配置' },
                { view: 'settings-export', label: '个人信息导出' },
                { view: 'settings-templates', label: '简历模板设置' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.view}
                type="button"
                onClick={() => navigate(tab.view)}
                className={`px-3 py-1.5 rounded-full text-label-sm whitespace-nowrap shrink-0 cursor-pointer ${
                  activeView === tab.view
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'border border-light-outline-variant dark:border-dark-outline-variant'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* TAB 2: Global AI Config */}
          {activeView === 'settings-ai' && (
            <>
              <header className="flex flex-col gap-1 pb-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant">
                <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
                  全局 AI 配置
                </h1>
                <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  当前接通 DeepSeek。应用在你逐次确认后，经本地 Rust 后端直连其 API。
                </p>
              </header>

              <section aria-labelledby="provider-heading" className="flex flex-col gap-gutter-md">
                {/* API 对话头像选择 */}
                <div className="p-4 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div
                        onDoubleClick={() => {
                          if (draft.aiAvatarCustomUrl) setShowAvatarPreview(true);
                        }}
                        title={
                          draft.aiAvatarCustomUrl
                            ? '双击预览自定义头像实际效果'
                            : undefined
                        }
                        className={draft.aiAvatarCustomUrl ? 'cursor-pointer' : undefined}
                      >
                        <AiAssistantAvatar
                          aiAvatarId={draft.aiAvatarId}
                          aiAvatarCustomUrl={draft.aiAvatarCustomUrl}
                          sizeClass="w-8 h-8"
                          iconSizeClass="text-[16px]! w-[16px]! h-[16px]! leading-none!"
                        />
                      </div>
                      <div className="flex flex-col">
                        <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                          API 对话头像
                        </span>
                        <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          选择预设或上传裁切自定义头像（双击已上传头像可预览效果）
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        ref={aiAvatarInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif,image/*"
                        onChange={handleUploadAiAvatar}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => aiAvatarInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-badge-teal font-label text-label-sm hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <span
                          className="material-symbols-outlined text-[14px]! w-[14px]! h-[14px]! leading-none! flex items-center justify-center"
                          aria-hidden="true"
                        >
                          upload
                        </span>
                        <span>自定义上传</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {AI_AVATAR_PRESETS.map((preset) => {
                      const isSelected = (draft.aiAvatarId || 'spark') === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => handleSelectAiAvatarPreset(preset.id)}
                          aria-pressed={isSelected}
                          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border font-label text-label-sm transition-all cursor-pointer ${
                            isSelected
                              ? 'border-cerulean bg-cerulean/10 text-cerulean font-semibold ring-1 ring-cerulean/40'
                              : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
                          }`}
                        >
                          <span
                            className={`w-5 h-5 rounded-full ${preset.bgClass} flex items-center justify-center shrink-0`}
                          >
                            <span
                              className="material-symbols-outlined text-[12px]! w-[12px]! h-[12px]! leading-none! flex items-center justify-center"
                              aria-hidden="true"
                            >
                              {preset.icon}
                            </span>
                          </span>
                          <span>{preset.label}</span>
                        </button>
                      );
                    })}

                    {draft.aiAvatarCustomUrl && (
                      <button
                        type="button"
                        onClick={() => handleSelectAiAvatarPreset('custom')}
                        onDoubleClick={() => setShowAvatarPreview(true)}
                        aria-pressed={draft.aiAvatarId === 'custom'}
                        title="单击选用 · 双击预览实际效果"
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border font-label text-label-sm transition-all cursor-pointer ${
                          draft.aiAvatarId === 'custom'
                            ? 'border-cerulean bg-cerulean/10 text-cerulean font-semibold ring-1 ring-cerulean/40'
                            : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
                        }`}
                      >
                        <img
                          src={draft.aiAvatarCustomUrl}
                          alt="自定义头像"
                          className="w-5 h-5 rounded-full object-cover shrink-0"
                        />
                        <span>自定义图片</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 id="provider-heading" className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    服务商预设
                  </h2>
                  <div className="flex flex-wrap items-center gap-2">
                    {PROVIDER_PRESETS.map((p) => {
                      const active = draft.aiProvider === p.id;
                      const supported = p.id === 'deepseek';
                      return (
                        <button
                          key={p.id}
                          type="button"
                          disabled={!supported}
                          title={supported ? undefined : '当前版本仅接通 DeepSeek'}
                          onClick={() => supported &&
                            setDraft({
                              ...draft,
                              aiProvider: p.id,
                              aiBaseUrl: p.url,
                              aiModelId: p.model,
                            })
                          }
                          className={`px-3.5 py-1.5 rounded-full font-label text-label-md transition-colors whitespace-nowrap ${supported ? 'cursor-pointer' : 'cursor-not-allowed opacity-45'} ${
                            active
                              ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                              : 'border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low'
                          }`}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="p-3.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex items-center justify-between gap-3">
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.aiEnabled}
                      onChange={(e) => setDraft({ ...draft, aiEnabled: e.target.checked })}
                      className="w-4 h-4 rounded-sm text-cerulean border-light-outline focus:ring-cerulean"
                    />
                    <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                      启用全局 AI
                    </span>
                  </label>
                  <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    设置保存在本机，所有标签页共用
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="ai-mode"
                      className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    >
                      运行方式
                    </label>
                    <select
                      id="ai-mode"
                      value={draft.aiMode}
                      onChange={(e) => setDraft({ ...draft, aiMode: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-cerulean"
                    >
                      <option>Agent：观察、工具操作与核验</option>
                      <option>仅辅助填充：静态字段映射</option>
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="ai-protocol"
                      className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    >
                      Agent 接口协议
                    </label>
                    <select
                      id="ai-protocol"
                      value={draft.aiProtocol}
                      onChange={(e) => setDraft({ ...draft, aiProtocol: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-cerulean"
                    >
                      <option>Structured Output 原生推理</option>
                      <option>Chat Completions 兼容接口</option>
                      <option>Responses API 接口</option>
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="ai-base-url"
                      className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    >
                      API 根地址
                    </label>
                    <input
                      id="ai-base-url"
                      type="url"
                      value="https://api.deepseek.com"
                      readOnly
                      className="w-full px-3.5 py-2.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low font-mono text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-cerulean"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="ai-model-id"
                      className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    >
                      模型 ID
                    </label>
                    <input
                      id="ai-model-id"
                      type="text"
                      value={draft.aiModelId}
                      onChange={(e) => setDraft({ ...draft, aiModelId: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low font-mono text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-cerulean"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="deepseek-api-key" className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    DeepSeek API Key
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <input
                      id="deepseek-api-key"
                      type="password"
                      autoComplete="new-password"
                      value={apiKeyInput}
                      onChange={(e) => setApiKeyInput(e.target.value)}
                      placeholder={keyStored ? '已保存密钥；输入新密钥可替换' : '粘贴 DeepSeek API Key'}
                      className="flex-1 min-w-64 px-3.5 py-2.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low font-mono text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-cerulean"
                    />
                    {keyStored && (
                      <button type="button" onClick={async () => {
                        try { await clearDeepSeekKey(); setKeyStored(false); setApiKeyInput(''); setHintMsg('已从 Windows 凭据管理器删除 API Key'); }
                        catch (err) { setHintMsg(err instanceof Error ? err.message : '删除密钥失败'); }
                      }} className="px-4 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-light-error dark:text-dark-error">
                        删除密钥
                      </button>
                    )}
                  </div>
                  <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {keyStored ? '密钥已保存至 Windows 凭据管理器。' : '密钥仅在点击保存或测试时传给本地 Rust 后端，不写入设置、浏览器存储或 EXE。'}
                  </p>
                </div>

                {/* Windows Credential Manager status */}
                <div className="p-3.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="material-symbols-outlined text-body-lg text-badge-teal" aria-hidden="true">
                      verified_user
                    </span>
                    <div>
                      <p className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                        Windows 凭据保护
                      </p>
                      <p className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {keyStored ? 'API Key 已保存 · 前端不可读取' : '尚未保存 API Key'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleTestConnection}
                    disabled={testResult.status === 'loading'}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface font-label text-label-md hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer whitespace-nowrap ${
                      testResult.status === 'error'
                        ? 'text-light-error dark:text-dark-error'
                        : 'text-light-on-surface dark:text-dark-on-surface'
                    }`}
                  >
                    <span className="material-symbols-outlined text-body-md text-badge-teal" aria-hidden="true">
                      bolt
                    </span>
                    <span>{testResult.text}</span>
                  </button>
                </div>

                <section className="p-4 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface">
                  <label htmlFor="ai-remember-api-consent" className="flex items-start gap-3 cursor-pointer">
                    <input
                      id="ai-remember-api-consent"
                      type="checkbox"
                      checked={draft.aiRememberApiConsent}
                      onChange={(event) => setDraft({ ...draft, aiRememberApiConsent: event.target.checked })}
                      className="mt-1 accent-[#3579A8]"
                    />
                    <span>
                      <span className="block font-label text-label-md text-light-on-surface dark:text-dark-on-surface">首次确认后自动发送</span>
                      <span className="mt-1 block text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">默认开启。首次发送仍会展示完整请求并要求确认，确认后后续简历对话会自动发送至 DeepSeek。关闭后，每次调用前都需要确认。设置保存后生效。</span>
                    </span>
                  </label>
                </section>

                {/* Privacy Note */}
                <div className="p-3.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex items-start gap-2.5">
                  <span className="material-symbols-outlined text-body-lg text-badge-teal shrink-0 mt-0.5" aria-hidden="true">
                    shield
                  </span>
                  <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
                    首次确认或关闭自动发送后，对话发送前会展示接收方和完整请求内容。自动发送开启且已确认后，当前档案摘要、对话历史及简历草稿会发送至 DeepSeek；附件不会发送。API Key 保存在 Windows 凭据管理器，不随请求内容展示。
                  </p>
                </div>
              </section>
            </>
          )}

          {/* TAB 3: Personal Data Export */}
          {activeView === 'settings-export' && (
            <>
              <header className="flex flex-col gap-1 pb-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant">
                <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
                  个人信息导出
                </h1>
                <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  导出资料内容，或创建完整本地备份。
                </p>
              </header>

              <section aria-labelledby="export-heading" className="flex flex-col gap-gutter-md">
                <h2 id="export-heading" className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  导出与恢复方式
                </h2>

                <div className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                  {/* Row 1: Export Markdown */}
                  <div className="p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <span className="w-10 h-10 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center shrink-0 text-light-primary dark:text-dark-primary">
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          markdown
                        </span>
                      </span>
                      <div className="flex flex-col gap-1">
                        <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                          导出 Markdown
                        </h3>
                        <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          将当前个人资料导出为可读的 Markdown 文档。导出内容可能包含待确认资料，请核对后再分享。
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        exportMarkdown();
                        setHintMsg('已导出 Markdown 文档');
                        setTimeout(() => setHintMsg(null), 2000);
                      }}
                      className="shrink-0 inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                    >
                      <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                        download
                      </span>
                      <span>导出 Markdown</span>
                    </button>
                  </div>

                  {/* Row 2: Full Backup */}
                  <div className="p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <span className="w-10 h-10 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center shrink-0 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          inventory_2
                        </span>
                      </span>
                      <div className="flex flex-col gap-1">
                        <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                          完整备份
                        </h3>
                        <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          导出所有经历档案、附件索引、对话与生成简历记录的 JSON 完整快照。
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        ref={backupInputRef}
                        type="file"
                        accept=".json"
                        className="hidden"
                        onChange={(e) => handleImportBackup(e.target.files?.[0])}
                      />
                      <button
                        type="button"
                        onClick={() => backupInputRef.current?.click()}
                        className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                          restore
                        </span>
                        <span>导入恢复</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          exportFullBackup();
                          setHintMsg('已创建完整 JSON 备份');
                          setTimeout(() => setHintMsg(null), 2000);
                        }}
                        className="shrink-0 inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                          archive
                        </span>
                        <span>完整备份</span>
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            </>
          )}
          {/* TAB 3: Resume Template Settings (Reserved Entry) */}
          {activeView === 'settings-templates' && (
            <>
              <header className="flex flex-col gap-1 pb-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant">
                <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
                  简历模板设置
                </h1>
                <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  集中管理简历排版模板、默认版式规范与自定义模板配置入口。
                </p>
              </header>

              <section aria-labelledby="export-path-heading" className="flex flex-col gap-gutter-md">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2
                    id="export-path-heading"
                    className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface"
                  >
                    导出简历文件保存路径
                  </h2>
                  <div className="flex flex-wrap items-center gap-2">
                    {['浏览器默认下载目录', '~/Downloads/Resumes', '~/Documents/求职简历'].map(
                      (presetPath) => {
                        const isSelected =
                          (draft.exportSavePath || '浏览器默认下载目录') === presetPath;
                        return (
                          <button
                            key={presetPath}
                            type="button"
                            onClick={() => {
                              void clearExportDirectoryHandle();
                              setDraft((prev) => ({ ...prev, exportSavePath: presetPath }));
                              updateSettings({ exportSavePath: presetPath });
                              setHintMsg('已更新导出简历保存路径');
                              setTimeout(() => setHintMsg(null), 1800);
                            }}
                            className={`px-3 py-1 rounded-full font-label text-label-sm border transition-colors cursor-pointer whitespace-nowrap ${
                              isSelected
                                ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-transparent'
                                : 'bg-light-surface dark:bg-dark-surface text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
                            }`}
                          >
                            {presetPath}
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>

                <div className="p-gutter-lg rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col gap-3">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                    <div className="flex-1 flex items-center gap-2.5 px-3.5 py-2.5 rounded-sm border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface">
                      <span
                        className="material-symbols-outlined text-body-lg text-cerulean shrink-0"
                        aria-hidden="true"
                      >
                        folder_open
                      </span>
                      <input
                        type="text"
                        aria-label="导出简历文件保存路径"
                        value={draft.exportSavePath ?? '浏览器默认下载目录'}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, exportSavePath: e.target.value }))
                        }
                        placeholder="输入保存路径，例如 ~/Downloads/Resumes"
                        className="w-full border-0 bg-transparent p-0 font-mono text-body-sm text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:outline-none focus:ring-0"
                      />
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handlePickExportDirectory()}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-badge-teal font-label text-label-sm hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <span
                          className="material-symbols-outlined text-[16px]! w-[16px]! h-[16px]! leading-none! flex items-center justify-center"
                          aria-hidden="true"
                        >
                          create_new_folder
                        </span>
                        <span>选择文件夹</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleResetExportSavePath()}
                        className="inline-flex items-center gap-1 px-3.5 py-2.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-sm hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <span>恢复默认</span>
                      </button>
                    </div>
                  </div>

                  <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    可点击「选择文件夹」直接授权本地目标目录写入导出文件，或手动指定保存路径记录（使用「导出 PDF」打印存盘时也可参考该目录归档）。
                  </p>
                </div>
              </section>

              <section aria-labelledby="template-entry-heading" className="flex flex-col gap-gutter-md">
                <h2
                  id="template-entry-heading"
                  className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface"
                >
                  已预留模板配置模块
                </h2>

                <div className="rounded-md border border-dashed border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-gutter-xl flex flex-col gap-gutter-md">
                  <div className="flex items-start gap-3">
                    <span className="w-10 h-10 rounded-full bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center shrink-0 text-cerulean">
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        style
                      </span>
                    </span>
                    <div className="flex flex-col gap-1">
                      <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                        简历模板设置入口（已预留）
                      </h3>
                      <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        后续可在此处配置默认输出模板、A4 页边距与字体字号规范、模块顺序及自定义模板样式。
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm pt-2">
                    {[
                      { name: '一页极简版', desc: '单栏高密度校招/通用模板' },
                      { name: '双栏紧凑版', desc: '技术栈与项目并行双栏模板' },
                      { name: 'JD 定向优化版', desc: '高亮岗位匹配关键词的定制版式' },
                      { name: '学术科研详版', desc: '论文专利与科研经历展开版式' },
                    ].map((tpl) => (
                      <div
                        key={tpl.name}
                        className="px-4 py-3 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface flex flex-col gap-0.5"
                      >
                        <span className="font-label text-label-md font-semibold text-light-on-surface dark:text-dark-on-surface">
                          {tpl.name}
                        </span>
                        <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {tpl.desc}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            </>
          )}
        </div>

        {/* Sticky Footer */}
        <footer className="border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-xl py-gutter-md">
          <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-2 text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {activeView === 'settings-export' && (
                <span className="material-symbols-outlined text-body-md text-badge-teal" aria-hidden="true">
                  verified_user
                </span>
              )}
              <span>
                {hintMsg ||
                  (activeView === 'settings-export'
                    ? `上次备份：${settings.lastBackupDate} · 仅保存在本地设备`
                    : activeView === 'settings-templates'
                    ? `当前导出路径：${draft.exportSavePath || '浏览器默认下载目录'}`
                    : activeView === 'settings-ai'
                    ? 'AI 配置保存在本机；密钥由 Windows 凭据管理器保护'
                    : '设置保存在本机，所有标签页共用')}
              </span>
            </div>

            {activeView === 'settings-export' ? (
              <button
                type="button"
                onClick={() => navigate('profile-library')}
                className="px-5 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer whitespace-nowrap"
              >
                返回信息库
              </button>
            ) : (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleCancel}
                  className="px-5 py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer whitespace-nowrap"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  className="px-6 py-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                >
                  保存设置
                </button>
              </div>
            )}
          </div>
        </footer>
      </main>

      {/* Column 4: Far-Right Spaced Utility Strip */}
      <RightUtilityStrip
        onYellow={() => navigate('profile-library')}
        yellowTitle="信息库"
        onGreen={handleCancel}
        greenTitle="还原设置"
        onRed={() => navigate('profile-library')}
        redTitle="返回信息库"
        onBlue={() => navigate('settings-ai')}
      />

      {cropSourceImg && (
        <AiAvatarCropModal
          imageEl={cropSourceImg}
          onCancel={() => setCropSourceImg(null)}
          onConfirm={handleConfirmCroppedAiAvatar}
        />
      )}

      {showAvatarPreview && draft.aiAvatarCustomUrl && (
        <AiAvatarPreviewModal
          avatarUrl={draft.aiAvatarCustomUrl}
          isActive={draft.aiAvatarId === 'custom'}
          onClose={() => setShowAvatarPreview(false)}
          onUseAsCurrent={() => {
            handleSelectAiAvatarPreset('custom');
            setShowAvatarPreview(false);
          }}
          onRecrop={handleOpenRecrop}
          onUploadNew={() => {
            setShowAvatarPreview(false);
            aiAvatarInputRef.current?.click();
          }}
        />
      )}
    </div>
  );
};
