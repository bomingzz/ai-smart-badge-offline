import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  HardDrive,
  Volume2,
  VolumeX,
  Sun,
  RefreshCw,
  Signal,
  Check,
  Loader2,
  Battery,
  ChevronRight,
  ChevronLeft,
  BookOpen,
  AlertTriangle,
  Pencil,
  X,
  Copy,
  CheckCheck
} from 'lucide-react';
import { Device, DeviceLanguageOption, BadgeCardConfig } from '../types';
import { BadgeCardGeneratorModal, DEFAULT_BADGE_CARD_CONFIG } from './BadgeCardGeneratorModal';

interface SettingsProps {
  device: Device;
  onBackToDevices?: () => void;
  onRenameDevice?: (newName: string) => void;
  onUpdateDeviceLanguage?: (
    field: 'transcriptionLanguage' | 'summaryLanguage',
    language: DeviceLanguageOption
  ) => void;
  onUnbindDevice?: () => void;
  onOpenEInkModule?: () => void;
  badgeCardConfig?: BadgeCardConfig;
  onUpdateBadgeCardConfig?: (newConfig: BadgeCardConfig, navigateToBadge?: boolean) => void;
}

type ActiveSheetType =
  | null
  | 'rename'
  | 'network'
  | 'battery'
  | 'badge'
  | 'transcriptionLanguage'
  | 'summaryLanguage'
  | 'volume'
  | 'brightness'
  | 'storage'
  | 'tutorials'
  | 'firmware'
  | 'unbind';

function deriveDeviceSn(device: Device): string {
  const digits = device.id.replace(/\D/g, '');
  const suffix = digits ? digits.padStart(4, '0').slice(-4) : '2001';
  return `HS20260812010082${suffix}`;
}

interface BottomSheetProps {
  isOpen: boolean;
  title: string;
  onClose: () => void;
  backdropId?: string;
  titleId?: string;
  children: React.ReactNode;
}

function BottomSheet({
  isOpen,
  title,
  onClose,
  backdropId,
  titleId,
  children
}: BottomSheetProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <div
          id={backdropId}
          className="fixed inset-0 max-w-md mx-auto bg-slate-900/45 backdrop-blur-[2px] z-50 flex items-end"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
        >
          <motion.div
            initial={{ opacity: 0, y: '100%' }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: '100%' }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-h-[88vh] bg-white rounded-t-3xl border-t border-slate-200/80 shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Top Drag Handle */}
            <div className="pt-2.5 pb-1 flex justify-center flex-shrink-0">
              <div className="w-10 h-1 bg-slate-200 rounded-full" />
            </div>

            {/* Sticky Sheet Header */}
            <div className="px-5 py-2.5 border-b border-slate-100 flex items-center justify-between flex-shrink-0">
              <h4 id={titleId} className="text-[15px] font-bold text-slate-900">
                {title}
              </h4>
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label="关闭面板"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="px-5 pt-4 pb-6 overflow-y-auto flex-1">
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function Settings({
  device,
  onBackToDevices,
  onRenameDevice,
  onUpdateDeviceLanguage,
  onUnbindDevice,
  onOpenEInkModule,
  badgeCardConfig,
  onUpdateBadgeCardConfig
}: SettingsProps) {
  // Volume & Brightness State (灯光、音量调整)
  const [volume, setVolume] = useState<number>(75);
  const [brightness, setBrightness] = useState<number>(85);

  // Storage States (自动上传、自动释放)
  const [storageUsed] = useState<number>(3.4);
  const storageTotal = 25.2;
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing'>('idle');
  const [recentUploadsCount, setRecentUploadsCount] = useState<number>(28);

  // Firmware states (固件版本、推送更新与直接升级)
  const LATEST_FIRMWARE_VERSION = 'v2.5.0-stable';
  const [firmwareVersion, setFirmwareVersion] = useState<string>('v2.4.1-stable');
  const hasNewFirmware = firmwareVersion !== LATEST_FIRMWARE_VERSION;
  const [isUpgrading, setIsUpgrading] = useState<boolean>(false);
  const [upgradeProgress, setUpgradeProgress] = useState<number>(0);
  const [upgradeStep, setUpgradeStep] = useState<
    'idle' | 'downloading' | 'installing' | 'success'
  >('idle');

  // Badge card configuration
  const [localBadgeConfig, setLocalBadgeConfig] = useState<BadgeCardConfig>(
    badgeCardConfig || DEFAULT_BADGE_CARD_CONFIG
  );

  // Device name rename draft
  const [editingName, setEditingName] = useState<string>(device.name);
  const [snCopied, setSnCopied] = useState<boolean>(false);
  const [activeTutorialTab, setActiveTutorialTab] = useState<'focus' | 'led'>('focus');
  const [selectedSignalIndex, setSelectedSignalIndex] = useState<number>(12);

  // Last 6 hours 4G RSRP signal samples (every 30 min, 13 points)
  const signalHistory6h = React.useMemo(() => {
    const isOffline = device.status !== 'online';
    const baseOffsets = isOffline
      ? [-92, -94, -95, -97, -96, -99, -102, -104, -106, -108, -110, -112, -115]
      : [-84, -81, -78, -82, -88, -93, -86, -80, -77, -79, -85, -83, -82];
    const now = new Date();
    return baseOffsets.map((rsrp, idx) => {
      const minutesAgo = (12 - idx) * 30;
      const sampleTime = new Date(now.getTime() - minutesAgo * 60 * 1000);
      const hh = String(sampleTime.getHours()).padStart(2, '0');
      const mm = String(sampleTime.getMinutes()).padStart(2, '0');
      const label = idx === 12 ? '现在' : `${hh}:${mm}`;
      const quality =
        rsrp >= -80 ? '极佳' : rsrp >= -90 ? '良好' : rsrp >= -100 ? '一般' : '较弱';
      return {
        label,
        shortTick: idx === 0 ? '6小时前' : idx === 4 ? '4小时前' : idx === 8 ? '2小时前' : idx === 12 ? '现在' : '',
        rsrp,
        quality
      };
    });
  }, [device.status, device.id]);

  // Default Languages
  const [transcriptionLanguage, setTranscriptionLanguage] = useState<DeviceLanguageOption>(
    device.transcriptionLanguage || '自动'
  );
  const [summaryLanguage, setSummaryLanguage] = useState<DeviceLanguageOption>(
    device.summaryLanguage || '自动'
  );

  // Single unified bottom-sheet controller for all secondary pages
  const [activeSheet, setActiveSheet] = useState<ActiveSheetType>(null);

  const deviceSn = deriveDeviceSn(device);

  useEffect(() => {
    setTranscriptionLanguage(device.transcriptionLanguage || '自动');
    setSummaryLanguage(device.summaryLanguage || '自动');
  }, [device.id, device.transcriptionLanguage, device.summaryLanguage]);

  useEffect(() => {
    if (badgeCardConfig) {
      setLocalBadgeConfig(badgeCardConfig);
    }
  }, [badgeCardConfig]);

  // Background auto-sync simulator
  useEffect(() => {
    const timer = setInterval(() => {
      setSyncStatus('syncing');
      setTimeout(() => {
        setSyncStatus('idle');
        setRecentUploadsCount((prev) => prev + 1);
      }, 3000);
    }, 15000);

    return () => clearInterval(timer);
  }, []);

  const handleCopySn = () => {
    navigator.clipboard?.writeText(deviceSn).catch(() => {});
    setSnCopied(true);
    setTimeout(() => setSnCopied(false), 1800);
  };

  const handleStartUpgrade = () => {
    if (isUpgrading || !hasNewFirmware) return;
    setUpgradeProgress(0);
    setUpgradeStep('downloading');
    setIsUpgrading(true);

    let progress = 0;
    const interval = setInterval(() => {
      progress += 10;
      if (progress >= 100) {
        clearInterval(interval);
        setUpgradeProgress(100);
        setUpgradeStep('installing');

        setTimeout(() => {
          setUpgradeStep('success');
          setFirmwareVersion(LATEST_FIRMWARE_VERSION);
          setTimeout(() => {
            setUpgradeStep('idle');
            setIsUpgrading(false);
          }, 1800);
        }, 1400);
      } else {
        setUpgradeProgress(progress);
      }
    }, 100);
  };

  const percentStorage = (storageUsed / storageTotal) * 100;
  const badgeSummaryText = localBadgeConfig.generatedAt
    ? `已下发 ${localBadgeConfig.generatedAt}`
    : '480×720 PNG';

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className="flex flex-col min-h-full bg-[#F5F6F8] text-slate-900"
    >
      {/* Top Sub-Header: Left Back Chevron + Centered Title */}
      <div className="sticky top-0 z-10 bg-white border-b border-slate-100 px-3 h-12 flex items-center justify-between">
        <button
          type="button"
          id="back-to-device-list-btn"
          onClick={onBackToDevices}
          className="min-w-[44px] min-h-[44px] flex items-center justify-start text-slate-800 hover:text-blue-600 transition-colors cursor-pointer"
          aria-label="返回设备列表"
        >
          <ChevronLeft className="w-5 h-5 stroke-[2.2]" />
        </button>

        <h2 className="text-[16px] font-semibold text-slate-900 tracking-tight">
          设备信息
        </h2>

        <div className="min-w-[44px]" />
      </div>

      {/* Centered Hardware Hero Block */}
      <div className="flex flex-col items-center px-4 pt-6 pb-5">
        <div className="w-24 h-24 flex items-center justify-center">
          <img
            src="/assets/aistudio/image_75e64ff6.png"
            alt={device.name}
            className="max-h-24 w-auto object-contain drop-shadow-sm"
          />
        </div>

        {/* SN + Copy Trigger */}
        <div className="mt-3 flex items-center gap-1.5 text-[13px] text-slate-700">
          <span className="font-mono tabular-nums tracking-tight">
            SN：{deviceSn}
          </span>
          <button
            type="button"
            id="copy-device-sn-btn"
            onClick={handleCopySn}
            className="inline-flex items-center gap-1 px-1.5 py-1 rounded-md text-slate-500 hover:text-blue-600 hover:bg-slate-200/60 transition-colors cursor-pointer"
            aria-label="复制设备序列号"
            title="复制序列号"
          >
            {snCopied ? (
              <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-emerald-600">
                <CheckCheck className="w-3.5 h-3.5" />
                已复制
              </span>
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {/* Device Name */}
        <h3
          id="hero-device-name"
          className="mt-1.5 text-[16px] font-medium text-slate-900 text-center max-w-[280px] truncate"
        >
          {device.name}
        </h3>
        <p className="text-[12px] text-slate-500 mt-0.5 text-center">
          {device.location}
        </p>

        {/* Centered Outlined Edit Button */}
        <button
          type="button"
          id="edit-device-name-btn"
          onClick={() => {
            setEditingName(device.name);
            setActiveSheet('rename');
          }}
          className="mt-2.5 inline-flex items-center gap-1 px-4 py-1 rounded-full bg-white border border-blue-500 text-blue-600 hover:bg-blue-50 text-[12px] font-medium whitespace-nowrap shrink-0 transition-colors active:scale-95 cursor-pointer"
        >
          <Pencil className="w-3 h-3" />
          <span>编辑</span>
        </button>
      </div>

      {/* Grouped White Cards List */}
      <div className="px-3.5 space-y-3 pb-8">
        {/* Card 1: Network Status & Battery Level (Separated Rows) */}
        <div className="bg-white rounded-2xl overflow-hidden divide-y divide-slate-100">
          <button
            type="button"
            id="network-status-row"
            onClick={() => setActiveSheet('network')}
            className="w-full min-h-[54px] px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 active:bg-slate-100/70 transition-colors cursor-pointer text-left"
          >
            <span className="text-[15px] text-slate-900 whitespace-nowrap">网络状态</span>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <span
                className={`text-[14px] ${
                  device.status === 'online' ? 'text-emerald-600 font-medium' : 'text-slate-400'
                }`}
              >
                {device.status === 'online' ? '在线' : '离线'}
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>
          </button>

          <button
            type="button"
            id="battery-status-row"
            onClick={() => setActiveSheet('battery')}
            className="w-full min-h-[54px] px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 active:bg-slate-100/70 transition-colors cursor-pointer text-left"
          >
            <span className="text-[15px] text-slate-900 whitespace-nowrap">设备电量</span>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <span
                id="battery-row-value"
                className={`text-[14px] tabular-nums ${
                  device.battery <= 20
                    ? 'text-rose-600 font-medium'
                    : device.battery <= 45
                    ? 'text-amber-600 font-medium'
                    : 'text-slate-500'
                }`}
              >
                {device.battery}%
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>
          </button>
        </div>

        {/* Card 2: Badge Identity Card Settings */}
        <div className="bg-white rounded-2xl overflow-hidden">
          <button
            type="button"
            id="open-badge-card-editor-btn"
            onClick={() => setActiveSheet('badge')}
            className="w-full min-h-[54px] px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 active:bg-slate-100/70 transition-colors cursor-pointer text-left"
          >
            <span className="text-[15px] text-slate-900 whitespace-nowrap">工牌身份名片设置</span>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <span className="text-[14px] text-slate-500 tabular-nums">{badgeSummaryText}</span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>
          </button>
        </div>

        {/* Card 3: Default Languages (转写默认语言 & 纪要默认语言) */}
        <div className="bg-white rounded-2xl overflow-hidden divide-y divide-slate-100">
          <button
            type="button"
            id="transcription-language-row"
            onClick={() => setActiveSheet('transcriptionLanguage')}
            className="w-full min-h-[54px] px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 active:bg-slate-100/70 transition-colors cursor-pointer text-left"
          >
            <span className="text-[15px] text-slate-900 whitespace-nowrap">转写默认语言</span>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <span id="transcription-language-value" className="text-[14px] text-slate-500">
                {transcriptionLanguage}
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>
          </button>

          <button
            type="button"
            id="summary-language-row"
            onClick={() => setActiveSheet('summaryLanguage')}
            className="w-full min-h-[54px] px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 active:bg-slate-100/70 transition-colors cursor-pointer text-left"
          >
            <span className="text-[15px] text-slate-900 whitespace-nowrap">纪要默认语言</span>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <span id="summary-language-value" className="text-[14px] text-slate-500">
                {summaryLanguage}
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>
          </button>
        </div>

        {/* Card 4: Hardware Audio, Light & Storage (3-row group) */}
        <div className="bg-white rounded-2xl overflow-hidden divide-y divide-slate-100">
          <button
            type="button"
            id="volume-setting-row"
            onClick={() => setActiveSheet('volume')}
            className="w-full min-h-[54px] px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 active:bg-slate-100/70 transition-colors cursor-pointer text-left"
          >
            <span className="text-[15px] text-slate-900 whitespace-nowrap">设备播报音量</span>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <span id="volume-row-value" className="text-[14px] text-slate-500 tabular-nums">
                {volume}%
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>
          </button>

          <button
            type="button"
            id="brightness-setting-row"
            onClick={() => setActiveSheet('brightness')}
            className="w-full min-h-[54px] px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 active:bg-slate-100/70 transition-colors cursor-pointer text-left"
          >
            <span className="text-[15px] text-slate-900 whitespace-nowrap">辅助灯光亮度</span>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <span id="brightness-row-value" className="text-[14px] text-slate-500 tabular-nums">
                {brightness}%
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>
          </button>

          <button
            type="button"
            id="storage-setting-row"
            onClick={() => setActiveSheet('storage')}
            className="w-full min-h-[54px] px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 active:bg-slate-100/70 transition-colors cursor-pointer text-left"
          >
            <span className="text-[15px] text-slate-900 whitespace-nowrap">设备内部存储</span>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <span className="text-[14px] text-slate-500 tabular-nums">
                {storageUsed.toFixed(1)} / {storageTotal} GB
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>
          </button>
        </div>

        {/* Card 5: Tutorials & Guides (Subtitle row matching screenshot's Advanced Settings style) */}
        <div className="bg-white rounded-2xl overflow-hidden">
          <button
            type="button"
            id="tutorials-setting-row"
            onClick={() => setActiveSheet('tutorials')}
            className="w-full min-h-[60px] px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 active:bg-slate-100/70 transition-colors cursor-pointer text-left"
          >
            <div className="min-w-0">
              <div className="text-[15px] text-slate-900">使用教程与指南</div>
              <div className="text-[12px] text-slate-400 mt-0.5 truncate">
                第一视角对焦指南、指示灯交互说明
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 flex-shrink-0" />
          </button>
        </div>

        {/* Card 6: Device Type & System Info (Matches reference bottom card) */}
        <div className="bg-white rounded-2xl overflow-hidden divide-y divide-slate-100">
          <div
            id="device-model-row"
            className="w-full min-h-[54px] px-4 py-3.5 flex items-center justify-between gap-3"
          >
            <span className="text-[15px] text-slate-900 whitespace-nowrap">设备类型</span>
            <span className="text-[14px] text-slate-500 truncate max-w-[190px]">
              {device.model}
            </span>
          </div>

          <button
            type="button"
            id="firmware-setting-row"
            onClick={() => setActiveSheet('firmware')}
            className="w-full min-h-[54px] px-4 py-3.5 flex items-center justify-between gap-2 hover:bg-slate-50/70 active:bg-slate-100/70 transition-colors cursor-pointer text-left"
          >
            <span className="text-[15px] text-slate-900 whitespace-nowrap">系统信息</span>
            <div className="flex items-center gap-2 flex-shrink-0">
              {hasNewFirmware && (
                <span
                  id="new-firmware-badge"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200/80 text-[11px] font-medium text-rose-600 whitespace-nowrap tabular-nums"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                  <span>最新 v2.5.0</span>
                </span>
              )}
              <span className="text-[14px] text-slate-500 tabular-nums">{firmwareVersion}</span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>
          </button>
        </div>

        {/* Inline Bottom Unbind Action Card (Low-frequency, non-floating, no restart button) */}
        <div className="pt-2">
          <button
            type="button"
            id="unbind-device-bottom-btn"
            onClick={() => setActiveSheet('unbind')}
            className="w-full min-h-[52px] bg-white hover:bg-orange-50/60 active:scale-[0.99] rounded-2xl text-[15px] font-medium text-[#EA580C] flex items-center justify-center transition-all cursor-pointer"
          >
            解除设备绑定
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* UNIFIED SLIDE-UP BOTTOM SHEETS FOR ALL SECONDARY VIEWS                */}
      {/* ===================================================================== */}

      {/* 1. Rename Device Sheet */}
      <BottomSheet
        isOpen={activeSheet === 'rename'}
        title="修改设备名称"
        onClose={() => setActiveSheet(null)}
        backdropId="rename-sheet-backdrop"
        titleId="rename-modal-title"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">
              设备显示名称
            </label>
            <input
              type="text"
              id="device-name-input"
              value={editingName}
              onChange={(e) => setEditingName(e.target.value)}
              placeholder="请输入设备名称..."
              maxLength={24}
              autoFocus
              className="w-full px-3.5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white text-sm font-semibold text-slate-900 outline-none transition-all"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-400 mb-2">
              常用岗位快捷命名
            </span>
            <div className="flex flex-wrap gap-2">
              {['主厨视角设备', 'A区后厨1号工牌', '配电室巡检工牌', '冷链仓管终端'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setEditingName(preset)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    editingName === preset
                      ? 'bg-blue-50 border-blue-400 text-blue-700 font-semibold'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              onClick={() => setActiveSheet(null)}
              className="min-h-[44px] py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm transition-colors cursor-pointer"
            >
              取消
            </button>
            <button
              type="button"
              id="save-device-name-btn"
              disabled={!editingName.trim()}
              onClick={() => {
                const trimmed = editingName.trim();
                if (trimmed) {
                  onRenameDevice?.(trimmed);
                  setActiveSheet(null);
                }
              }}
              className="min-h-[44px] py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold text-sm transition-all cursor-pointer"
            >
              保存修改
            </button>
          </div>
        </div>
      </BottomSheet>

      {/* 2. Network Status Sheet (4G LTE Params + 6h Signal Fluctuation Chart) */}
      <BottomSheet
        isOpen={activeSheet === 'network'}
        title="网络状态 · 4G 移动网络"
        onClose={() => setActiveSheet(null)}
        backdropId="network-sheet-backdrop"
        titleId="network-sheet-title"
      >
        {(() => {
          const activeSample = signalHistory6h[selectedSignalIndex] ?? signalHistory6h[12];
          const rsrpValues = signalHistory6h.map((item) => item.rsrp);
          const maxRsrp = Math.max(...rsrpValues);
          const minRsrp = Math.min(...rsrpValues);
          const avgRsrp = Math.round(
            rsrpValues.reduce((sum, val) => sum + val, 0) / rsrpValues.length
          );
          const currentRsrp = signalHistory6h[12].rsrp;

          // SVG chart geometry (viewBox 340 x 136)
          const chartW = 340;
          const chartH = 136;
          const padLeft = 36;
          const padRight = 12;
          const padTop = 14;
          const padBottom = 22;
          const plotW = chartW - padLeft - padRight;
          const plotH = chartH - padTop - padBottom;
          const minBound = -120;
          const maxBound = -65;

          const points = signalHistory6h.map((item, idx) => {
            const x = padLeft + (idx / (signalHistory6h.length - 1)) * plotW;
            const clamped = Math.min(maxBound, Math.max(minBound, item.rsrp));
            const ratio = (clamped - minBound) / (maxBound - minBound);
            const y = padTop + (1 - ratio) * plotH;
            return { x, y, ...item };
          });

          const linePath = points
            .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
            .join(' ');
          const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(
            padTop + plotH
          ).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;

          const refLines = [-75, -90, -105];

          return (
            <div className="space-y-3.5">
              {/* 4G Parameters Group */}
              <div className="rounded-2xl bg-slate-50 border border-slate-200/80 divide-y divide-slate-200/70">
                <div className="px-4 py-3 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
                    <Signal className="w-4 h-4 text-blue-600" />
                    <span>网络制式与连接</span>
                  </div>
                  <span
                    className={`text-xs font-semibold ${
                      device.status === 'online' ? 'text-emerald-600' : 'text-slate-500'
                    }`}
                  >
                    {device.status === 'online' ? '4G LTE · 在线实时推流' : '4G LTE · 离线'}
                  </span>
                </div>

                <div className="px-4 py-3 flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-600">信号强度 (RSRP)</span>
                  <div className="flex items-center gap-2">
                    <div className="flex items-end gap-0.5 h-3" aria-hidden="true">
                      {[1, 2, 3, 4].map((bar) => {
                        const activeBars =
                          device.status !== 'online'
                            ? 0
                            : currentRsrp >= -80
                            ? 4
                            : currentRsrp >= -90
                            ? 3
                            : 2;
                        return (
                          <span
                            key={bar}
                            style={{ height: `${bar * 25}%` }}
                            className={`w-1 rounded-xs ${
                              bar <= activeBars ? 'bg-emerald-500' : 'bg-slate-200'
                            }`}
                          />
                        );
                      })}
                    </div>
                    <span className="text-xs font-semibold font-mono tabular-nums text-slate-800">
                      {currentRsrp} dBm ({signalHistory6h[12].quality})
                    </span>
                  </div>
                </div>

                <div className="px-4 py-3 flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-600">信噪比 (SINR) / 频段</span>
                  <span className="text-xs font-mono tabular-nums text-slate-700">
                    {device.status === 'online' ? '18.4 dB · Band 3 (1800MHz)' : '-- · Band 3'}
                  </span>
                </div>

                <div className="px-4 py-3 flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-600">APN 专网 / 所属区域</span>
                  <span className="text-xs text-slate-700 truncate max-w-[190px]">
                    CMNET · {device.location}
                  </span>
                </div>
              </div>

              {/* Last 6 Hours Network Signal Fluctuation Chart */}
              <div
                id="network-signal-6h-chart-card"
                className="rounded-2xl bg-white border border-slate-200 p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-slate-900">最近 6 小时 4G 信号波动</div>
                    <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                      峰值 {maxRsrp} · 均值 {avgRsrp} · 谷值 {minRsrp} dBm
                    </div>
                  </div>
                  <div className="text-right px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-100">
                    <div className="text-[10px] text-blue-600 font-medium tabular-nums">
                      {activeSample.label}
                    </div>
                    <div className="text-xs font-bold font-mono tabular-nums text-blue-700">
                      {activeSample.rsrp} dBm · {activeSample.quality}
                    </div>
                  </div>
                </div>

                <div className="w-full">
                  <svg
                    id="network-signal-6h-svg"
                    viewBox={`0 0 ${chartW} ${chartH}`}
                    className="w-full h-auto overflow-visible select-none"
                    role="img"
                    aria-label="最近6小时4G网络信号强度波动统计图"
                  >
                    <defs>
                      <linearGradient id="rsrpAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#2563EB" stopOpacity="0.24" />
                        <stop offset="100%" stopColor="#2563EB" stopOpacity="0.02" />
                      </linearGradient>
                    </defs>

                    {/* Horizontal Reference Grid Lines */}
                    {refLines.map((val) => {
                      const ratio = (val - minBound) / (maxBound - minBound);
                      const y = padTop + (1 - ratio) * plotH;
                      return (
                        <g key={val}>
                          <line
                            x1={padLeft}
                            y1={y}
                            x2={chartW - padRight}
                            y2={y}
                            stroke="#E2E8F0"
                            strokeWidth="1"
                            strokeDasharray="3 3"
                          />
                          <text
                            x={padLeft - 5}
                            y={y + 3}
                            textAnchor="end"
                            className="fill-slate-400 text-[9px] font-mono tabular-nums"
                          >
                            {val}
                          </text>
                        </g>
                      );
                    })}

                    {/* Area & Signal Line */}
                    <path d={areaPath} fill="url(#rsrpAreaGrad)" />
                    <path
                      d={linePath}
                      fill="none"
                      stroke="#2563EB"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />

                    {/* Interactive Sample Points & X-Axis Labels */}
                    {points.map((pt, idx) => {
                      const isSelected = idx === selectedSignalIndex;
                      return (
                        <g key={idx}>
                          {isSelected && (
                            <line
                              x1={pt.x}
                              y1={padTop}
                              x2={pt.x}
                              y2={padTop + plotH}
                              stroke="#93C5FD"
                              strokeWidth="1"
                              strokeDasharray="2 2"
                            />
                          )}
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={isSelected ? 4.5 : 2.5}
                            fill={isSelected ? '#2563EB' : '#FFFFFF'}
                            stroke="#2563EB"
                            strokeWidth={isSelected ? 2 : 1.5}
                          />
                          {/* Larger hit area for mobile touch */}
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={12}
                            fill="transparent"
                            className="cursor-pointer"
                            onClick={() => setSelectedSignalIndex(idx)}
                          />
                          {pt.shortTick && (
                            <text
                              x={pt.x}
                              y={chartH - 4}
                              textAnchor={idx === 0 ? 'start' : idx === 12 ? 'end' : 'middle'}
                              className="fill-slate-400 text-[9px]"
                            >
                              {pt.shortTick}
                            </text>
                          )}
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                className="w-full min-h-[44px] py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm transition-colors cursor-pointer"
              >
                完成
              </button>
            </div>
          );
        })()}
      </BottomSheet>

      {/* 2B. Device Battery Sheet */}
      <BottomSheet
        isOpen={activeSheet === 'battery'}
        title="设备电量"
        onClose={() => setActiveSheet(null)}
        backdropId="battery-sheet-backdrop"
        titleId="battery-sheet-title"
      >
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                    device.battery <= 20
                      ? 'bg-rose-50 text-rose-600'
                      : device.battery <= 45
                      ? 'bg-amber-50 text-amber-600'
                      : 'bg-emerald-50 text-emerald-600'
                  }`}
                >
                  <Battery className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-800">当前剩余电量</div>
                  <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    预计可持续工作约 {Math.max(0.5, (device.battery / 100) * 11.2).toFixed(1)} 小时
                  </div>
                </div>
              </div>
              <span
                className={`text-xl font-bold font-mono tabular-nums ${
                  device.battery <= 20
                    ? 'text-rose-600'
                    : device.battery <= 45
                    ? 'text-amber-600'
                    : 'text-emerald-600'
                }`}
              >
                {device.battery}%
              </span>
            </div>

            <div className="w-full h-2 bg-slate-200/80 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  device.battery <= 20
                    ? 'bg-rose-500'
                    : device.battery <= 45
                    ? 'bg-amber-500'
                    : 'bg-emerald-500'
                }`}
                style={{ width: `${Math.min(100, Math.max(0, device.battery))}%` }}
              />
            </div>

            <div className="pt-1 flex items-center justify-between text-xs text-slate-500">
              <span>供电模式</span>
              <span className="font-medium text-slate-700">
                {device.battery <= 20 ? '建议立即磁吸补电' : '电池供电 · 正常功耗模式'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveSheet(null)}
            className="w-full min-h-[44px] py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm transition-colors cursor-pointer"
          >
            完成
          </button>
        </div>
      </BottomSheet>

      {/* 3. Badge Card Editor & E-Ink Sync Sheet */}
      <BottomSheet
        isOpen={activeSheet === 'badge'}
        title="工牌身份名片设置"
        onClose={() => setActiveSheet(null)}
        backdropId="badge-sheet-backdrop"
        titleId="badge-sheet-title"
      >
        <BadgeCardGeneratorModal
          isOpen={activeSheet === 'badge'}
          mode="employee"
          embeddedInSheet={true}
          initialConfig={localBadgeConfig}
          onClose={() => setActiveSheet(null)}
          onSaveAndSync={(newConfig, navigateToBadge) => {
            setLocalBadgeConfig(newConfig);
            onUpdateBadgeCardConfig?.(newConfig, navigateToBadge);
            if (navigateToBadge) {
              setActiveSheet(null);
              onOpenEInkModule?.();
            }
          }}
        />
      </BottomSheet>

      {/* 4. Default Transcription & Summary Language Picker Sheet */}
      <BottomSheet
        isOpen={
          activeSheet === 'transcriptionLanguage' || activeSheet === 'summaryLanguage'
        }
        title={
          activeSheet === 'transcriptionLanguage' ? '选择转写默认语言' : '选择纪要默认语言'
        }
        onClose={() => setActiveSheet(null)}
        backdropId="language-picker-backdrop"
        titleId="language-sheet-title"
      >
        <div className="flex flex-col gap-2">
          {(
            [
              {
                value: '自动' as DeviceLanguageOption,
                hint:
                  activeSheet === 'transcriptionLanguage'
                    ? '默认 · 智能识别当前语音语种'
                    : '默认 · 自动匹配纪要输出语种'
              },
              { value: '中文' as DeviceLanguageOption },
              { value: '英文' as DeviceLanguageOption },
              { value: '俄文' as DeviceLanguageOption }
            ] as const
          ).map((option) => {
            const currentVal =
              activeSheet === 'transcriptionLanguage' ? transcriptionLanguage : summaryLanguage;
            const isSelected = currentVal === option.value;

            return (
              <button
                key={option.value}
                type="button"
                id={`language-option-${option.value}`}
                onClick={() => {
                  if (activeSheet === 'transcriptionLanguage') {
                    setTranscriptionLanguage(option.value);
                    onUpdateDeviceLanguage?.('transcriptionLanguage', option.value);
                  } else {
                    setSummaryLanguage(option.value);
                    onUpdateDeviceLanguage?.('summaryLanguage', option.value);
                  }
                  setActiveSheet(null);
                }}
                className={`w-full min-h-[48px] px-4 py-3 rounded-2xl border flex items-center justify-between transition-all cursor-pointer active:scale-[0.99] ${
                  isSelected
                    ? 'bg-blue-50/90 border-blue-500 text-blue-700'
                    : 'bg-slate-50/70 border-slate-200/90 text-slate-800 hover:bg-slate-100/80'
                }`}
              >
                <div className="flex items-center gap-2.5 text-left">
                  <span className="text-sm font-bold">{option.value}</span>
                  {'hint' in option && option.hint && (
                    <span className="text-[11px] text-slate-400 font-normal">{option.hint}</span>
                  )}
                </div>
                {isSelected && (
                  <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center flex-shrink-0">
                    <Check className="w-3 h-3 stroke-[3]" />
                  </span>
                )}
              </button>
            );
          })}

          <button
            type="button"
            id="cancel-language-sheet-btn"
            onClick={() => setActiveSheet(null)}
            className="mt-2 w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm transition-colors cursor-pointer"
          >
            取消
          </button>
        </div>
      </BottomSheet>

      {/* 5. Device Volume Control Sheet */}
      <BottomSheet
        isOpen={activeSheet === 'volume'}
        title="设备播报音量"
        onClose={() => setActiveSheet(null)}
        backdropId="volume-sheet-backdrop"
        titleId="volume-sheet-title"
      >
        <div className="space-y-5">
          <div className="flex items-center justify-between bg-slate-50 border border-slate-200/80 rounded-2xl px-4 py-3.5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <Volume2 className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-800">当前播报音量</div>
                <div className="text-xs text-slate-400">用于规范提醒及语音核验反馈</div>
              </div>
            </div>
            <span className="text-xl font-bold font-mono tabular-nums text-blue-600">
              {volume}%
            </span>
          </div>

          <div className="flex items-center gap-3 px-1">
            <VolumeX className="w-4 h-4 text-slate-400 flex-shrink-0" />
            <input
              id="volume-range-input"
              type="range"
              min="0"
              max="100"
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
            />
            <Volume2 className="w-4 h-4 text-blue-600 flex-shrink-0" />
          </div>

          <div className="grid grid-cols-4 gap-2">
            {[
              { label: '静音', val: 0 },
              { label: '适中', val: 50 },
              { label: '清晰', val: 75 },
              { label: '最大', val: 100 }
            ].map((item) => (
              <button
                key={item.val}
                type="button"
                onClick={() => setVolume(item.val)}
                className={`py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                  volume === item.val
                    ? 'bg-blue-50 border-blue-500 text-blue-700'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {item.label} {item.val}%
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setActiveSheet(null)}
            className="w-full min-h-[44px] py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm transition-colors cursor-pointer"
          >
            完成
          </button>
        </div>
      </BottomSheet>

      {/* 6. Auxiliary Light Brightness Sheet */}
      <BottomSheet
        isOpen={activeSheet === 'brightness'}
        title="辅助灯光亮度"
        onClose={() => setActiveSheet(null)}
        backdropId="brightness-sheet-backdrop"
        titleId="brightness-sheet-title"
      >
        <div className="space-y-5">
          <div className="flex items-center justify-between bg-slate-50 border border-slate-200/80 rounded-2xl px-4 py-3.5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-500 flex items-center justify-center">
                <Sun className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-800">当前补光亮度</div>
                <div className="text-xs text-slate-400">弱光作业环境下的第一视角补光灯</div>
              </div>
            </div>
            <span className="text-xl font-bold font-mono tabular-nums text-amber-600">
              {brightness}%
            </span>
          </div>

          <div className="flex items-center gap-3 px-1">
            <Sun className="w-4 h-4 text-slate-400 flex-shrink-0" />
            <input
              id="brightness-range-input"
              type="range"
              min="0"
              max="100"
              value={brightness}
              onChange={(e) => setBrightness(Number(e.target.value))}
              className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-amber-500"
            />
            <Sun className="w-4 h-4 text-amber-500 flex-shrink-0" />
          </div>

          <div className="grid grid-cols-4 gap-2">
            {[
              { label: '关闭', val: 0 },
              { label: '柔和', val: 40 },
              { label: '推荐', val: 85 },
              { label: '高亮', val: 100 }
            ].map((item) => (
              <button
                key={item.val}
                type="button"
                onClick={() => setBrightness(item.val)}
                className={`py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                  brightness === item.val
                    ? 'bg-amber-50 border-amber-500 text-amber-700'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {item.label} {item.val}%
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setActiveSheet(null)}
            className="w-full min-h-[44px] py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm transition-colors cursor-pointer"
          >
            完成
          </button>
        </div>
      </BottomSheet>

      {/* 7. Device Internal Storage (Auto-Release) Sheet */}
      <BottomSheet
        isOpen={activeSheet === 'storage'}
        title="设备内部存储（自动释放）"
        onClose={() => setActiveSheet(null)}
        backdropId="storage-sheet-backdrop"
        titleId="storage-sheet-title"
      >
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center">
                  <HardDrive className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-800">终端本地缓存空间</div>
                  <div className="text-xs text-slate-500 font-mono mt-0.5 tabular-nums">
                    已自动归档并上传 {recentUploadsCount} 个第一视角流片段
                  </div>
                </div>
              </div>
              <div className="text-right tabular-nums">
                <span className="text-sm font-bold font-mono text-slate-800">
                  {storageUsed.toFixed(1)} GB
                </span>
                <span className="text-xs text-slate-400 font-mono"> / {storageTotal} GB</span>
              </div>
            </div>

            <div className="w-full h-2 bg-slate-200/80 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-600 rounded-full transition-all duration-500"
                style={{ width: `${percentStorage}%` }}
              />
            </div>

            <div className="p-3 bg-white border border-slate-200/80 rounded-xl flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">
                全时自动同步上传已激活
              </span>
              {syncStatus === 'syncing' ? (
                <span className="text-[11px] text-blue-600 font-mono flex items-center gap-1">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  正在流式上传片段...
                </span>
              ) : (
                <span className="text-[11px] text-slate-500 font-mono">
                  终端即捕获，云端即释放
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveSheet(null)}
            className="w-full min-h-[44px] py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm transition-colors cursor-pointer"
          >
            关闭
          </button>
        </div>
      </BottomSheet>

      {/* 8. Tutorials & Guides Sheet */}
      <BottomSheet
        isOpen={activeSheet === 'tutorials'}
        title="使用教程与指南"
        onClose={() => setActiveSheet(null)}
        backdropId="tutorials-sheet-backdrop"
        titleId="tutorials-sheet-title"
      >
        <div className="space-y-4">
          {/* Tab Switcher */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTutorialTab('focus')}
              className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeTutorialTab === 'focus'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              第一视角对焦指南
            </button>
            <button
              type="button"
              onClick={() => setActiveTutorialTab('led')}
              className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeTutorialTab === 'led'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              指示灯交互说明
            </button>
          </div>

          {activeTutorialTab === 'focus' ? (
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2.5 text-xs text-slate-600 leading-relaxed">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                <BookOpen className="w-4 h-4 text-blue-600" />
                <span>佩戴角度与对焦调节建议</span>
              </div>
              <p>1. 将工牌磁吸背夹固定于左胸前口袋上方约 5cm 处，确保摄像头朝前无衣领遮挡。</p>
              <p>2. 轻推背部阻尼转轴调至向上 10° 仰角，可同时覆盖操作台面与正前方核验区域。</p>
              <p>3. 弱光环境下可在设备详情“辅助灯光亮度”中开启 50%–85% 补光以提升识别准确率。</p>
            </div>
          ) : (
            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 divide-y divide-slate-200/70 text-xs">
              <div className="px-4 py-3 flex items-center justify-between">
                <span className="font-semibold text-slate-800">蓝灯长亮</span>
                <span className="text-slate-500">已连接企业专网，AI 实时核验中</span>
              </div>
              <div className="px-4 py-3 flex items-center justify-between">
                <span className="font-semibold text-slate-800">绿灯慢闪</span>
                <span className="text-slate-500">正在同步历史视频至云端存储</span>
              </div>
              <div className="px-4 py-3 flex items-center justify-between">
                <span className="font-semibold text-slate-800">橙灯快闪</span>
                <span className="text-slate-500">低电量（&lt; 20%）或待配对状态</span>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setActiveSheet(null)}
            className="w-full min-h-[44px] py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm transition-colors cursor-pointer"
          >
            我知道了
          </button>
        </div>
      </BottomSheet>

      {/* 9. System Info & Firmware Direct Upgrade Sheet */}
      <BottomSheet
        isOpen={activeSheet === 'firmware'}
        title="系统信息与版本升级"
        onClose={() => setActiveSheet(null)}
        backdropId="firmware-sheet-backdrop"
        titleId="firmware-sheet-title"
      >
        <div className="space-y-4">
          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 divide-y divide-slate-200/70">
            <div className="px-4 py-3.5 flex items-center justify-between text-sm">
              <span className="text-slate-600">终端微系统</span>
              <span className="font-mono font-medium text-slate-800">AuraOS v1.4.2</span>
            </div>
            <div className="px-4 py-3.5 flex items-center justify-between text-sm">
              <span className="text-slate-600">当前固件版本</span>
              <span className="font-mono font-semibold text-slate-800 tabular-nums">
                {firmwareVersion}
              </span>
            </div>
            {hasNewFirmware && (
              <div className="px-4 py-3.5 flex items-center justify-between text-sm">
                <span className="text-slate-600">推送最新版本</span>
                <span className="font-mono font-semibold text-rose-600 tabular-nums">
                  {LATEST_FIRMWARE_VERSION}
                </span>
              </div>
            )}
            <div className="px-4 py-3.5 flex items-center justify-between text-sm">
              <span className="text-slate-600">硬件型号</span>
              <span className="font-mono text-slate-700">{device.model}</span>
            </div>
          </div>

          {isUpgrading ? (
            <div className="p-4 bg-blue-50/60 border border-blue-200/80 rounded-2xl space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-blue-700 font-bold">
                  {upgradeStep === 'downloading' &&
                    `正在下载 ${LATEST_FIRMWARE_VERSION} 固件包 (${upgradeProgress}%)`}
                  {upgradeStep === 'installing' && '正在向工牌硬件写入新版本固件...'}
                  {upgradeStep === 'success' && `已升级至 ${LATEST_FIRMWARE_VERSION}，即将生效`}
                </span>
                {upgradeStep === 'downloading' && (
                  <span className="font-mono text-[11px] text-slate-500 tabular-nums">2.4 MB/s</span>
                )}
              </div>
              {upgradeStep === 'downloading' && (
                <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 transition-all duration-150"
                    style={{ width: `${upgradeProgress}%` }}
                  />
                </div>
              )}
              {upgradeStep === 'installing' && (
                <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden relative">
                  <div className="absolute h-full w-1/3 bg-blue-600 rounded-full animate-pulse left-1/3" />
                </div>
              )}
            </div>
          ) : hasNewFirmware ? (
            <div className="space-y-3">
              <div className="p-3.5 rounded-2xl bg-blue-50/50 border border-blue-100 text-xs text-slate-600 leading-relaxed space-y-1">
                <div className="font-semibold text-slate-800">
                  新版本更新说明 ({LATEST_FIRMWARE_VERSION})
                </div>
                <p>优化第一视角低光场景核验准确率与 4G 弱网语音分片续传稳定性。</p>
              </div>
              <button
                type="button"
                id="start-firmware-upgrade-btn"
                onClick={handleStartUpgrade}
                className="w-full min-h-[46px] py-2.5 px-4 bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>立即升级至 {LATEST_FIRMWARE_VERSION}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200/70 text-xs text-emerald-700 font-medium text-center">
                当前固件 {firmwareVersion} 已是最新版本
              </div>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                className="w-full min-h-[44px] py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm transition-colors cursor-pointer"
              >
                完成
              </button>
            </div>
          )}
        </div>
      </BottomSheet>

      {/* 10. Confirm Unbind Device Sheet */}
      <BottomSheet
        isOpen={activeSheet === 'unbind'}
        title="解除设备绑定"
        onClose={() => setActiveSheet(null)}
        backdropId="unbind-sheet-backdrop"
        titleId="unbind-modal-title"
      >
        <div className="flex flex-col items-center text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600">
            <AlertTriangle className="w-6 h-6" />
          </div>

          <h4 className="text-base font-bold text-slate-900">确认解除当前设备绑定？</h4>

          <div className="px-3.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 inline-flex items-center gap-2 text-xs">
            <span className="font-bold text-slate-800">{device.name}</span>
            <span className="text-slate-400 font-mono">({device.model})</span>
          </div>

          <p className="text-xs text-slate-500 leading-relaxed">
            解绑后将断开与该设备的实时连接及新片段录制功能。已归档至云端的历史视频不会丢失，确认后将返回工作台。
          </p>

          <div className="grid grid-cols-2 gap-3 w-full pt-3">
            <button
              type="button"
              id="cancel-unbind-btn"
              onClick={() => setActiveSheet(null)}
              className="min-h-[44px] py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm transition-colors cursor-pointer"
            >
              取消
            </button>
            <button
              type="button"
              id="confirm-unbind-btn"
              onClick={() => {
                setActiveSheet(null);
                onUnbindDevice?.();
              }}
              className="min-h-[44px] py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm shadow-sm transition-colors cursor-pointer"
            >
              确认解绑
            </button>
          </div>
        </div>
      </BottomSheet>
    </motion.div>
  );
}
