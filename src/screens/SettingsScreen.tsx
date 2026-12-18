import React, { useRef, useState, useEffect, useMemo } from 'react';
import {
  AppSettings,
  ThemeType,
  FontSizeType,
  TimerStyleType,
  SoundProfileType,
  LanguageType,
  ScreenId,
} from '../types';
import { DICT, SHORT_LESSON_MIN } from '../data/constants';
import { Account, changePassword } from '../services/accounts';
import { toDateKey } from '../services/classShared';
import { playSound, doVibro, canVibrate } from '../utils/audio';
import {
  Palette,
  Volume2,
  VolumeX,
  User,
  Shield,
  Download,
  Upload,
  AlertTriangle,
  Sparkles,
  Presentation,
  FileText,
  Wrench,
  Lock,
  EyeOff,
  ShieldCheck,
  ShieldAlert,
  Smartphone,
  Search,
  Sliders,
  Zap,
  Clock,
  Bot,
  GraduationCap,
  CheckCircle2,
  Trash2,
  RefreshCw,
  Maximize,
  Minimize,
  Radio,
  HardDrive,
  Play,
  Square,
  Vibrate,
  Layers,
  Activity,
  Flame,
  Bug,
  Info,
} from 'lucide-react';
import { downloadPresentationHtml, downloadPresentationMarkdown } from '../data/presentationData';
import { ApkSupportModal } from '../components/ApkSupportModal';
import { getApkDiagnostics } from '../utils/apkSupport';
import {
  isPinEnabled,
  isPrivacyBlurActive,
  setPrivacyBlurActive,
  isAutoBlurOnWindowBlur,
  setAutoBlurOnWindowBlur,
  isHideGradesInProfile,
  setHideGradesInProfile,
  wipeConfidentialData,
  clearCaches,
  PRIVACY_POLICY_URL,
} from '../utils/privacy';
import { THEMES } from '../data/themes';
import { isMePremium, onPremiumLoaded } from '../services/premium';
import { PREMIUM_ACCENTS } from '../utils/premium';
import { useOnline } from '../utils/useOnline';
import QRCode from 'qrcode';
import { createTransfer } from '../services/transfer';
import { isOptedIn, setOptIn } from '../services/online';
import { isNativeApp, requestNotificationPermission, exactAlarmsAllowed, openExactAlarmSettings } from '../services/bellNotifications';

type ThemeFilterId = 'all' | 'vip' | 'new' | 'dark' | 'light' | 'fx' | 'holiday';
// Фильтры над сеткой тем
const THEME_FILTERS: { id: ThemeFilterId; label: string; test: (t: (typeof THEMES)[number]) => boolean }[] = [
  { id: 'all', label: 'Все', test: () => true },
  { id: 'vip', label: '⭐ VIP', test: (t) => Boolean(t.vip) },
  { id: 'new', label: '🆕 Новые', test: (t) => Boolean(t.isNew) },
  { id: 'fx', label: '✨ Живые', test: (t) => Boolean(t.fx) },
  { id: 'dark', label: '🌙 Тёмные', test: (t) => !t.light },
  { id: 'light', label: '☀️ Светлые', test: (t) => t.light },
  { id: 'holiday', label: '🎉 Праздники', test: (t) => t.id.startsWith('hol_') },
];

interface SettingsScreenProps {
  settings: AppSettings;
  onUpdateSettings: (newSettings: Partial<AppSettings>) => void;
  lang: LanguageType;
  onLangChange: (lang: LanguageType) => void;
  studentName: string;
  parentName: string;
  onSaveProfile: (s: string, p: string) => void;
  onChangeClass: () => void;
  onExportData: () => void;
  onImportData: (data: string) => void;
  onResetAll: () => void;
  onShowToast: (msg: string) => void;
  onNavigate?: (screen: ScreenId) => void;
  onOpenDev?: () => void;
  onOpenPinSetup?: () => void;
  onTogglePrivacyBlur?: (enabled: boolean) => void;
  maintenanceMode?: boolean;
  onToggleMaintenanceMode?: (active: boolean) => void;
  onOpenMaintenanceScreen?: () => void;
  onTryTheme?: (id: ThemeType) => void; // примерка VIP-темы без премиума
  trialThemeId?: ThemeType | null;
  account?: Account | null;
  onOpenAccount?: () => void;
  onLogoutAccount?: () => void;
  cls?: string;
}

type SettingsSectionId =
  | 'all'
  | 'themes'
  | 'sound'
  | 'study'
  | 'privacy'
  | 'device'
  | 'storage'
  | 'server';

// Смена пароля аккаунта: нужен старый пароль, новый вводится дважды
const ChangePasswordForm: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [repeat, setRepeat] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (newPass !== repeat) {
      setMsg({ ok: false, text: 'Новый пароль и повтор не совпадают' });
      return;
    }
    if (newPass === oldPass) {
      setMsg({ ok: false, text: 'Новый пароль совпадает со старым' });
      return;
    }
    setBusy(true);
    setMsg(null);
    const res = await changePassword(oldPass, newPass);
    setBusy(false);
    if (res.ok) {
      setOldPass('');
      setNewPass('');
      setRepeat('');
      setOpen(false);
      setMsg({ ok: true, text: '✅ Пароль изменён. На других телефонах войди заново с новым паролем.' });
    } else {
      setMsg({ ok: false, text: 'error' in res ? res.error : 'Не получилось сменить пароль' });
    }
  };

  return (
    <div className="space-y-2">
      {!open && (
        <button type="button" onClick={() => { setOpen(true); setMsg(null); }} className="text-[11px] font-bold text-cyan-300 underline underline-offset-2 cursor-pointer">
          Сменить пароль
        </button>
      )}
      {open && (
        <form onSubmit={submit} className="space-y-2">
          <input type={show ? 'text' : 'password'} autoComplete="current-password" value={oldPass} onChange={(e) => setOldPass(e.target.value)} placeholder="Старый пароль" className="text-sm" required />
          <input type={show ? 'text' : 'password'} autoComplete="new-password" value={newPass} onChange={(e) => setNewPass(e.target.value)} placeholder="Новый пароль (от 8 символов)" className="text-sm" required />
          <input type={show ? 'text' : 'password'} autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} placeholder="Новый пароль ещё раз" className="text-sm" required />
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className="btn text-xs py-1.5 px-3 font-bold cursor-pointer disabled:opacity-50">
              {busy ? 'Меняю…' : 'Сменить пароль'}
            </button>
            <button type="button" onClick={() => setShow(!show)} className="btn darkBtn text-xs py-1.5 px-3 font-bold cursor-pointer">
              {show ? 'Скрыть' : 'Показать'}
            </button>
            <button type="button" onClick={() => { setOpen(false); setMsg(null); }} className="btn darkBtn text-xs py-1.5 px-3 font-bold cursor-pointer">
              Отмена
            </button>
          </div>
        </form>
      )}
      {msg && <div className={`text-[11px] font-bold ${msg.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{msg.text}</div>}
    </div>
  );
};

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  account,
  onOpenAccount,
  onLogoutAccount,
  settings,
  onUpdateSettings,
  lang,
  onLangChange,
  studentName,
  parentName,
  onSaveProfile,
  onChangeClass,
  onExportData,
  onImportData,
  onResetAll,
  onShowToast,
  cls,
  onNavigate,
  onOpenDev,
  onOpenPinSetup,
  onTogglePrivacyBlur,
  maintenanceMode = false,
  onToggleMaintenanceMode,
  onOpenMaintenanceScreen,
  onTryTheme,
  trialThemeId = null,
}) => {
  const [onlineOn, setOnlineOn] = useState(isOptedIn);
  // Премиум открывает VIP-темы; перерисовываемся, когда он выдан или истёк
  const [, setPremiumRev] = useState(0);
  useEffect(() => onPremiumLoaded(() => setPremiumRev((n) => n + 1)), []);
  const premium = isMePremium();
  const [transferQr, setTransferQr] = useState('');
  const [transferBusy, setTransferBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isApkModalOpen, setIsApkModalOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<SettingsSectionId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [themeFilter, setThemeFilter] = useState<ThemeFilterId>('all');
  // APK на Android 12+: можно ли ставить напоминания точно в срок
  const [exactDenied, setExactDenied] = useState(false);
  useEffect(() => {
    if (isNativeApp()) exactAlarmsAllowed().then((ok) => setExactDenied(!ok));
  }, []);
  const quality = settings.quality ?? (settings.perfLow ? 'eco' : 'normal');
  const online = useOnline();
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Sound Lab state
  const [playingTestSound, setPlayingTestSound] = useState<string | null>(null);

  // AI Voice test state
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);
  // Дни с сокращёнными уроками (YYYY-MM-DD)
  const shortDates = settings.shortLessonDates || [];
  const nowForShort = new Date();
  const shortTodayKey = toDateKey(nowForShort);
  const shortTomorrowKey = toDateKey(new Date(nowForShort.getFullYear(), nowForShort.getMonth(), nowForShort.getDate() + 1));
  const [aiVoiceSpeed, setAiVoiceSpeed] = useState<number>(settings.aiVoiceSpeed || 1.0);
  const [aiVoicePitch, setAiVoicePitch] = useState<number>(settings.aiVoicePitch || 1.0);

  // Server ping state
  const [pingResult, setPingResult] = useState<{ ms: number; status: 'ok' | 'testing' | 'idle' }>({
    ms: 14,
    status: 'idle',
  });

  // Storage stats calculation
  const [storageStats, setStorageStats] = useState({
    bytes: 0,
    kb: '0',
    keysCount: 0,
    hwCount: 0,
    gradesCount: 0,
  });

  useEffect(() => {
    try {
      let totalBytes = 0;
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k) {
          const v = localStorage.getItem(k) || '';
          totalBytes += k.length + v.length;
        }
      }
      let hwCount = 0;
      const hwSaved = localStorage.getItem('asosh_hw_v105');
      if (hwSaved) {
        try {
          const parsed = JSON.parse(hwSaved);
          if (Array.isArray(parsed)) hwCount = parsed.length;
        } catch {}
      }
      let gradesCount = 0;
      const gpaSaved = localStorage.getItem('asosh_gpa_subjects');
      if (gpaSaved) {
        try {
          const subjects = JSON.parse(gpaSaved);
          if (Array.isArray(subjects)) {
            gradesCount = subjects.reduce(
              (acc, s) => acc + (Array.isArray(s?.grades) ? s.grades.length : 0),
              0
            );
          }
        } catch {}
      }
      if (gradesCount === 0) {
        const gradesSaved = localStorage.getItem('asosh_marks_v105') || localStorage.getItem('asosh_grades');
        if (gradesSaved) {
          try {
            const parsed = JSON.parse(gradesSaved);
            if (Array.isArray(parsed)) gradesCount = parsed.length;
            else if (parsed && typeof parsed === 'object') gradesCount = Object.keys(parsed).length;
          } catch {}
        }
      }

      setStorageStats({
        bytes: totalBytes * 2, // UTF-16 bytes approx
        kb: ((totalBytes * 2) / 1024).toFixed(1),
        keysCount: localStorage.length,
        hwCount,
        gradesCount,
      });
    } catch {}
  }, []);

  // Monitor fullscreen change
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const toggleFullscreen = () => {
    try {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {
          onShowToast('Полноэкранный режим не поддерживается');
        });
      } else {
        document.exitFullscreen().catch(() => {});
      }
    } catch {}
  };

  const handleTestSound = (type: any, label: string) => {
    setPlayingTestSound(label);
    playSound(type, settings.soundProfile);
    doVibro(settings.vibro, 20);
    setTimeout(() => setPlayingTestSound(null), 1200);
    onShowToast(`Тест звука: ${label}`);
  };

  const handleTestVibro = (pattern: 'light' | 'medium' | 'heavy') => {
    if (pattern === 'light') doVibro(true, 15);
    else if (pattern === 'medium') doVibro(true, 40);
    else {
      doVibro(true, 30);
      setTimeout(() => doVibro(true, 50), 100);
    }
    onShowToast(`Тест вибрации: ${pattern}`);
  };

  const handleClearCacheOnly = () => {
    if (window.confirm('Очистить кэш: переписку с Асошиком и сохранённые копии чата, оценок и объявлений? ДЗ, класс и настройки останутся.')) {
      const n = clearCaches();
      onShowToast(n ? `Кэш очищен (${n}). ДЗ, класс и настройки на месте.` : 'Кэш уже пуст');
    }
  };



  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        onImportData(text);
      } catch {
        onShowToast('Ошибка чтения файла!');
      }
    };
    reader.readAsText(file);
  };

  const sectionsList: { id: SettingsSectionId; label: string; icon: string }[] = [
    { id: 'all', label: 'Все', icon: '🌟' },
    { id: 'themes', label: 'Оформление', icon: '🎨' },
    { id: 'sound', label: 'Звук', icon: '🔔' },
    { id: 'study', label: 'Учёба и звонки', icon: '🎒' },
    { id: 'privacy', label: 'Приватность', icon: '🔒' },
    { id: 'device', label: 'Экран', icon: '📱' },
    { id: 'storage', label: 'Память и резервная копия', icon: '💾' },
    { id: 'server', label: 'Для разработчиков', icon: '🛠️' },
  ];

  const query = searchQuery.trim().toLowerCase();
  const keywords: Record<Exclude<SettingsSectionId, 'all'>, string> = {
    themes: 'тема темы дизайн оформление цвет шрифты масштаб таймер помодоро цитата сплеши качество графики стекло liquid glass максимум ультра экономия',
    sound: 'звук звонок аудио синтезатор колокольчик вибро отклик предупреждение уведомления напоминания утро домашка',
    study: 'учёба смена расписание класс подгруппа звонки сокращенные уроки кабинеты',
    privacy: 'приватность безопасность пин пароль политика конфиденциальности данные анти палево шпион скрыть оценки',
    device: 'экран устройство мобильный пк планшет dynamic island fullscreen cordova apk язык language качество графики оптимизация экономия батарея максимум',
    storage: 'память хранилище бэкап экспорт импорт кэш сброс json localstorage',
    server: 'разработчик dev презентация слайды',
  };
  const visibleSections = Object.fromEntries(
    Object.entries(keywords).map(([id, terms]) => [
      id,
      (activeSection === 'all' || activeSection === id) && (!query || terms.includes(query)),
    ])
  );

  return (
    <div className="card screen-enter space-y-4 max-w-4xl mx-auto pb-12">
      {/* 🌟 МЕГА-ШАПКА НАСТРОЕК */}
      <div className="p-4 bg-gradient-to-r from-cyan-950/90 via-slate-900 to-indigo-950/90 rounded-3xl border border-cyan-400/40 shadow-xl space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl p-2 rounded-2xl bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 shadow-md">
              ⚙️
            </span>
            <div>
              <h2 className="text-xl font-black text-cyan-300 flex items-center gap-2 tracking-tight">
                <span>Настройки</span>
              </h2>
              <p className="text-xs text-white/70">
                Оформление, звук, звонки, приватность и резервная копия
              </p>
            </div>
          </div>
        </div>

        {!online && (
          <div className="p-2.5 bg-amber-950/70 border border-amber-500/40 rounded-xl text-xs text-amber-200">
            📴 <b>Ты офлайн — нет интернета.</b> Расписание, таймер, ДЗ и игры работают. Чат, общее ДЗ и замены обновятся, когда появится сеть.
          </div>
        )}

        {/* СТРОКА БЫСТРОГО ЖИВОГО ПОИСКА */}
        <div className="relative">
          <Search className="w-4 h-4 text-cyan-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Поиск настройки: тема, звук, PIN, смена, бэкап…"
            className="w-full pl-10 pr-9 py-2.5 bg-black/40 border border-white/15 rounded-2xl text-xs text-white placeholder-white/40 focus:border-cyan-400 focus:outline-none transition-all shadow-inner"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white text-xs font-bold p-1 cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>

        {/* НАВИГАЦИОННЫЕ ВКЛАДКИ РАЗДЕЛОВ */}
        <div className="flex gap-1.5 overflow-x-auto pb-1 pt-0.5 no-scrollbar scroll-smooth">
          {sectionsList.map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => {
                setActiveSection(sec.id);
                playSound('click', settings.soundProfile);
                doVibro(settings.vibro, 10);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer border ${
                activeSection === sec.id
                  ? 'bg-cyan-500 text-slate-950 font-black border-cyan-300 shadow-md scale-[1.02]'
                  : 'bg-white/6 text-white/80 border-white/10 hover:bg-white/12 hover:text-white'
              }`}
            >
              <span>{sec.label}</span>
            </button>
          ))}
        </div>
      </div>

      {query && !Object.values(visibleSections).some(Boolean) && (
        <p role="status" className="rounded-2xl border border-white/10 bg-white/5 p-4 text-center text-sm text-white/70">
          Ничего не найдено
        </p>
      )}

      {/* ========================================================
          1. ВНЕШНИЙ ВИД И 60 ГРАФИЧЕСКИХ ТЕМ
      ======================================================== */}
      {visibleSections.themes && (
        <div className="p-4 bg-white/6 rounded-3xl border border-white/12 space-y-3.5 shadow-md">
          <div className="flex items-center justify-between">
            <b className="text-sm text-cyan-200 flex items-center gap-2 font-black">
              <Palette className="w-4 h-4 text-cyan-400" />
              <span>Оформление</span>
            </b>
          </div>

          <p className="text-xs text-white/70">
            Каждая тема меняет не только цвета, но и фон, форму карточек, шрифт и анимации.
          </p>


          {/* Тема как в системе */}
          <label className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-white/5 border border-white/10 cursor-pointer !m-0">
            <span>
              <span className="block text-xs font-black text-white">🌗 Как в системе</span>
              <span className="block text-[11px] text-white/60">Днём «Минимализм», ночью «Тёмная» — вслед за телефоном или компьютером</span>
            </span>
            <input
              type="checkbox"
              className="w-5 h-5 shrink-0"
              checked={Boolean(settings.themeAuto)}
              onChange={(e) => onUpdateSettings({ themeAuto: e.target.checked, ...(e.target.checked ? { themeSchedule: false } : {}) })}
            />
          </label>

          {/* Тема по расписанию */}
          <div className="p-3 rounded-2xl bg-white/5 border border-white/10 space-y-2 !mt-2">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span>
                <span className="block text-xs font-black text-white">🕗 По расписанию</span>
                <span className="block text-[11px] text-white/60">Днём одна тема, вечером и ночью другая — сама по часам</span>
              </span>
              <input
                type="checkbox"
                className="w-5 h-5 shrink-0"
                checked={Boolean(settings.themeSchedule)}
                onChange={(e) =>
                  onUpdateSettings({
                    themeSchedule: e.target.checked,
                    ...(e.target.checked ? { themeAuto: false, themeDay: settings.themeDay || 'minimal', themeNight: settings.themeNight || 'dark' } : {}),
                  })
                }
              />
            </label>
            {settings.themeSchedule && (
              <div className="grid grid-cols-2 gap-2 text-[11px] text-white/80">
                <label className="space-y-1">
                  <span className="block">☀️ Днём</span>
                  <select className="w-full text-xs" value={settings.themeDay || 'minimal'} onChange={(e) => onUpdateSettings({ themeDay: e.target.value as ThemeType })}>
                    {THEMES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.vip && !premium ? '🔒 ' : ''}{t.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="block">🌙 Вечером</span>
                  <select className="w-full text-xs" value={settings.themeNight || 'dark'} onChange={(e) => onUpdateSettings({ themeNight: e.target.value as ThemeType })}>
                    {THEMES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.vip && !premium ? '🔒 ' : ''}{t.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="block">Вечер с</span>
                  <select className="w-full text-xs" value={settings.themeNightFrom || '20:00'} onChange={(e) => onUpdateSettings({ themeNightFrom: e.target.value })}>
                    {['17:00', '18:00', '19:00', '20:00', '21:00', '22:00', '23:00'].map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="block">Утро с</span>
                  <select className="w-full text-xs" value={settings.themeNightTo || '07:00'} onChange={(e) => onUpdateSettings({ themeNightTo: e.target.value })}>
                    {['05:00', '06:00', '07:00', '08:00', '09:00'].map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
          </div>

          {/* ⭐ Премиум-оформление: свой акцент и живые эффекты */}
          <div className="p-3 rounded-2xl border border-yellow-400/40 bg-gradient-to-br from-yellow-500/10 to-transparent space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span>
                <span className="block text-xs font-black text-yellow-200">⭐ Премиум-оформление</span>
                <span className="block text-[11px] text-white/60">
                  {premium ? 'Свой цвет акцента для любой темы' : `С премиумом: ${THEMES.filter((t) => t.vip).length} VIP-тем и свой цвет акцента`}
                </span>
              </span>
              {!premium && onNavigate && (
                <button type="button" className="btn !py-1.5 !px-3 !text-[11px] shrink-0" onClick={() => onNavigate('premium')}>
                  Подробнее
                </button>
              )}
            </div>
            <div>
              <div className="text-[11px] font-bold text-white/80 mb-1.5">🎯 Цвет акцента {!premium && '🔒'}</div>
              <div className="flex flex-wrap gap-1.5 items-center">
                <button
                  type="button"
                  title="Как в теме"
                  aria-pressed={!settings.premiumAccent}
                  className={`h-7 px-2 rounded-full text-[10px] font-black border-2 ${!settings.premiumAccent ? 'border-white text-white' : 'border-white/20 text-white/60'}`}
                  onClick={() => premium && onUpdateSettings({ premiumAccent: undefined })}
                >
                  Как в теме
                </button>
                {PREMIUM_ACCENTS.map((a) => {
                  const on = settings.premiumAccent?.toLowerCase() === a.hex;
                  return (
                    <button
                      key={a.hex}
                      type="button"
                      title={a.name}
                      aria-label={a.name}
                      aria-pressed={on}
                      className={`w-7 h-7 rounded-full border-2 transition-transform ${on ? 'border-white scale-110' : 'border-white/20 hover:scale-105'} ${!premium ? 'opacity-50' : ''}`}
                      style={{ background: a.hex, boxShadow: on ? `0 0 12px ${a.hex}` : undefined }}
                      onClick={() => {
                        if (!premium) {
                          onShowToast('⭐ Свой цвет акцента — только с премиумом');
                          doVibro(settings.vibro, 15);
                          return;
                        }
                        onUpdateSettings({ premiumAccent: a.hex });
                        doVibro(settings.vibro, 10);
                      }}
                    />
                  );
                })}
                <label
                  title="Любой цвет"
                  className={`relative w-7 h-7 rounded-full border-2 border-white/20 overflow-hidden cursor-pointer ${!premium ? 'opacity-50' : ''}`}
                  style={{ background: 'conic-gradient(#f43f5e,#facc15,#22c55e,#38bdf8,#a855f7,#f43f5e)' }}
                >
                  <input
                    type="color"
                    aria-label="Любой цвет"
                    className="absolute inset-0 opacity-0 cursor-pointer"
                    disabled={!premium}
                    value={settings.premiumAccent || '#d4af37'}
                    onChange={(e) => onUpdateSettings({ premiumAccent: e.target.value.toLowerCase() })}
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Живые эффекты тем: для всех */}
          <label className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-white/5 border border-white/10 cursor-pointer !mt-2">
            <span>
              <span className="block text-xs font-black text-white">✨ Живые эффекты тем</span>
              <span className="block text-[11px] text-white/60">Снег, светлячки, лепестки, рыбки, неоновый дождь… В «Экономии» выключены</span>
            </span>
            <input
              type="checkbox"
              className="w-5 h-5 shrink-0"
              checked={settings.themeFx !== false && settings.premiumFx !== false}
              onChange={(e) => onUpdateSettings({ themeFx: e.target.checked, premiumFx: undefined })}
            />
          </label>

          {/* Фильтр тем и случайная тема */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
            {THEME_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={themeFilter === f.id}
                className={`choice !py-1.5 !px-2.5 !text-[11px] whitespace-nowrap shrink-0 ${themeFilter === f.id ? 'active' : ''}`}
                onClick={() => setThemeFilter(f.id)}
              >
                {f.label} <span className="opacity-60">{THEMES.filter(f.test).length}</span>
              </button>
            ))}
            <button
              type="button"
              className="choice !py-1.5 !px-2.5 !text-[11px] whitespace-nowrap shrink-0"
              title="Случайная тема"
              onClick={() => {
                const pool = THEMES.filter((t) => (premium || !t.vip) && t.id !== 'first' && t.id !== settings.theme);
                const t = pool[Math.floor(Math.random() * pool.length)];
                if (!t) return;
                onUpdateSettings({ theme: t.id, themeAuto: false, themeSchedule: false });
                onShowToast(`🎲 Тема «${t.name}»`);
                doVibro(settings.vibro, 15);
              }}
            >
              🎲 Случайная
            </button>
          </div>

          {/* Сетка тем с мини-превью: при «Все» сначала VIP-коллекция, потом остальные */}
          {(themeFilter === 'all' ? (['vip', 'rest'] as const) : (['one'] as const)).map((group) => {
            const filter = THEME_FILTERS.find((f) => f.id === themeFilter) ?? THEME_FILTERS[0];
            const list = THEMES.filter((t) => (group === 'vip' ? t.vip : group === 'rest' ? !t.vip : filter.test(t))).filter(
              (t) => !query || `${t.name} ${t.desc} ${t.fx ?? ''}`.toLowerCase().includes(query)
            );
            if (!list.length) return null;
            list.sort((a, b) => Number(b.id === 'asosh') - Number(a.id === 'asosh'));
            return (
              <div key={group} className="space-y-2 pt-1">
                <div className={`text-[11px] font-black uppercase tracking-wider ${group === 'vip' ? 'text-yellow-200' : 'text-white/60'}`}>
                  {group === 'vip' ? `⭐ VIP-коллекция · ${list.length}` : group === 'rest' ? `Все темы · ${list.length}` : `${filter.label} · ${list.length}`}
                </div>
                {(group === 'vip' || themeFilter === 'vip') && !premium && (
                  <div className="text-[10px] text-white/55 -mt-1">Нажми на тему, чтобы примерить её на минуту бесплатно 👀</div>
                )}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {list.map((t) => {
                    const active = trialThemeId ? trialThemeId === t.id : !settings.themeAuto && !settings.themeSchedule && settings.theme === t.id;
                    const locked = Boolean(t.vip && !premium);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        aria-pressed={active}
                        className={`relative text-left rounded-2xl overflow-hidden border-2 transition-all cursor-pointer ${
                          t.vip ? `vip-tile ${active ? 'vip-active' : ''}` : ''
                        } ${active ? 'border-cyan-400 scale-[1.02] shadow-lg' : 'border-transparent hover:scale-[1.01]'}`}
                        onClick={() => {
                          if (locked) {
                            doVibro(settings.vibro, 15);
                            if (onTryTheme) onTryTheme(t.id);
                            else onShowToast('⭐ Эта тема только для премиума');
                            return;
                          }
                          onUpdateSettings({ theme: t.id, themeAuto: false, themeSchedule: false });
                          playSound('settings', settings.soundProfile);
                          doVibro(settings.vibro, 15);
                          if (t.id === 'first') {
                            onShowToast('📜 Пасхалка: добро пожаловать в первую версию приложения 5Б!');
                            if (onNavigate) onNavigate('retroFirst');
                          }
                        }}
                      >
                        {t.fx && <span className={`vip-fx-badge ${t.vip ? '' : 'fx-badge-free'}`}>{t.fx}</span>}
                        {t.isNew && <span className="theme-new-badge">NEW</span>}
                        {/* Мини-экран темы */}
                        <div className="h-24 p-2.5 flex flex-col gap-1.5" style={{ background: t.preview.background }}>
                          <div
                            className="flex-1 p-2 flex flex-col justify-between"
                            style={{
                              background: t.preview.card,
                              border: `1.5px solid ${t.preview.border}`,
                              borderRadius: t.preview.radius,
                              color: t.preview.text,
                              fontFamily: t.preview.font,
                            }}
                          >
                            {t.id === 'asosh' ? (
                              <div className="flex items-center gap-1.5">
                                <svg width="26" height="26" viewBox="0 0 28 28" aria-hidden="true">
                                  <circle cx="14" cy="14" r="11" fill="none" stroke="#9584ff" strokeWidth="3" />
                                  <circle cx="14" cy="14" r="11" fill="none" stroke="#50e6f5" strokeWidth="3" strokeDasharray="46 70" strokeLinecap="round" transform="rotate(-90 14 14)" />
                                  <path d="M14 7v7l5 3" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" />
                                </svg>
                                <b className="text-xs">№2</b>
                              </div>
                            ) : <span className="text-[13px] font-bold leading-none">Аа 7А</span>}
                            <span
                              className="self-start text-[9px] font-bold px-1.5 py-0.5"
                              style={{ background: t.preview.accent, color: t.light ? '#fff' : '#000', borderRadius: t.preview.radius / 2 }}
                            >
                              10:45
                            </span>
                          </div>
                        </div>
                        <div className="p-2 bg-black/30">
                          <div className="text-xs font-black text-white flex items-center gap-1">
                            {active && <span>✓</span>}
                            {t.vip && <span title={locked ? 'Только для премиума' : 'Премиум-тема'}>{locked ? '🔒' : '⭐'}</span>}
                            <span className="truncate">{t.name}</span>
                          </div>
                          <div className="text-[10px] text-white/60 leading-tight line-clamp-2">{t.desc}</div>
                          {locked && <div className="text-[10px] font-black text-yellow-200 mt-0.5">👀 Примерить</div>}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Качество графики */}
          <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 space-y-2">
            <div className="text-xs font-bold text-white">🎨 Качество графики</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  ['eco', '🔋', 'Экономия'],
                  ['normal', '⚖️', 'Обычное'],
                  ['ultra', '✨', 'Максимум'],
                  ['xultra', '💎', 'Ультра'],
                ] as const
              ).map(([id, icon, label]) => {
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={quality === id}
                    className={`choice !py-2 !px-1 flex flex-col items-center leading-tight ${quality === id ? 'active' : ''}`}
                    onClick={() => {
                      onUpdateSettings({ quality: id, perfLow: id === 'eco' });
                      playSound('settings', settings.soundProfile);
                      doVibro(settings.vibro, 15);
                    }}
                  >
                    <span className="text-base">{icon}</span>
                    <span className="text-xs font-black">{label}</span>
                  </button>
                );
              })}
            </div>
            <div className="text-[11px] text-white/60">
              {quality === 'eco' &&
                'Без размытия, теней и фоновых анимаций — быстрее на слабых телефонах и бережёт батарею.'}
              {quality === 'normal' &&
                'Баланс красоты и скорости — подходит для большинства телефонов.'}
              {quality === 'ultra' &&
                'Liquid Glass: прозрачное стекло с бликами на карточках и плитках, цветное свечение и плавные переходы. Для мощных телефонов и ПК.'}
              {quality === 'xultra' &&
                'Всё из «Максимума», плюс линза на карточках, плавающие цветные пятна и блик, который едет за пальцем. Самый красивый и самый тяжёлый режим.'}
            </div>
          </div>

          {/* МАСШТАБ ТЕКСТА И UI */}
          <div className="p-3 bg-white/5 rounded-2xl border border-white/10 space-y-2 mt-2">
            <div className="flex justify-between items-center">
              <label className="text-xs font-bold text-white/90">Размер текста и масштаб UI:</label>
              <span className="text-[11px] font-mono font-bold text-cyan-400 bg-cyan-400/10 px-2 py-0.5 rounded-full">
                {settings.fontSize === 'font-sm' && 'Мелкий (85%)'}
                {settings.fontSize === 'font-md' && 'Стандартный (100%)'}
                {settings.fontSize === 'font-lg' && 'Крупный (115%)'}
                {settings.fontSize === 'font-xl' && 'Очень крупный (130%)'}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {[
                { id: 'font-sm', label: 'Аа Мелкий' },
                { id: 'font-md', label: 'Аа Обычный' },
                { id: 'font-lg', label: 'Аа Крупный' },
                { id: 'font-xl', label: 'Аа Макс' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`py-2 px-1 text-xs font-black rounded-xl border transition-all text-center ${
                    settings.fontSize === f.id
                      ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-extrabold shadow-md'
                      : 'bg-white/5 text-white/80 border-white/10 hover:bg-white/10'
                  }`}
                  onClick={() => {
                    onUpdateSettings({ fontSize: f.id as FontSizeType });
                    playSound('click', settings.soundProfile);
                    doVibro(settings.vibro, 10);
                    onShowToast(`Масштаб изменен: ${f.label}`);
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* ТАЙМЕР И ПОМОДОРО */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            <div className="p-3 bg-white/5 rounded-2xl border border-white/10 space-y-1.5">
              <label className="text-xs font-bold text-white/80">Стиль таймера уроков:</label>
              <select
                value={settings.timerStyle}
                onChange={(e) => onUpdateSettings({ timerStyle: e.target.value as TimerStyleType })}
                className="text-xs w-full"
              >
                <option value="circle">Круговой индикатор (Classic Circle)</option>
                <option value="digital">Цифровое табло (Digital Minimal)</option>
              </select>
            </div>

            <div className="p-3 bg-white/5 rounded-2xl border border-white/10 space-y-1.5">
              <label className="text-xs font-bold text-white/80">Помодоро (фокус / отдых мин):</label>
              <div className="grid grid-cols-2 gap-1.5">
                <select
                  value={settings.pomodoroWorkMin || 25}
                  onChange={(e) => onUpdateSettings({ pomodoroWorkMin: Number(e.target.value) })}
                  className="text-xs"
                >
                  <option value={15}>15 мин</option>
                  <option value={20}>20 мин</option>
                  <option value={25}>25 мин (стандарт)</option>
                  <option value={30}>30 мин</option>
                  <option value={45}>45 мин (урок)</option>
                </select>
                <select
                  value={settings.pomodoroBreakMin || 5}
                  onChange={(e) => onUpdateSettings({ pomodoroBreakMin: Number(e.target.value) })}
                  className="text-xs"
                >
                  <option value={3}>3 мин</option>
                  <option value={5}>5 мин (перемена)</option>
                  <option value={10}>10 мин</option>
                  <option value={15}>15 мин (большая)</option>
                </select>
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <label className="flex items-center justify-between text-xs font-bold text-white cursor-pointer select-none p-2.5 rounded-xl bg-white/5 border border-white/10">
              <div>
                <div>Minecraft-сплеши у логотипа</div>
                <div className="text-[11px] text-white/60 font-normal">
                  Случайные весёлые фразы под логотипом школы
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.splash}
                onChange={(e) => onUpdateSettings({ splash: e.target.checked })}
                className="w-5 h-5 accent-cyan-400 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between text-xs font-bold text-white cursor-pointer select-none p-2.5 rounded-xl bg-white/5 border border-white/10">
              <div>
                <div>Мотиватор дня под таймером</div>
                <div className="text-[11px] text-white/60 font-normal">
                  Ежедневные ободряющие цитаты великих учёных и писателей
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.mot}
                onChange={(e) => onUpdateSettings({ mot: e.target.checked })}
                className="w-5 h-5 accent-cyan-400 cursor-pointer"
              />
            </label>
          </div>
        </div>
      )}

      {/* ========================================================
          2. ЗВУКОВОЙ ДВИЖОК, ЗВОНКИ И ИНТЕРАКТИВНАЯ ЗВУКОВАЯ ЛАБОРАТОРИЯ
      ======================================================== */}
      {visibleSections.sound && (
        <div className="p-4 bg-white/6 rounded-3xl border border-white/12 space-y-3.5 shadow-md">
          <div className="flex items-center justify-between">
            <b className="text-sm text-cyan-200 flex items-center gap-2 font-black">
              <Volume2 className="w-4 h-4 text-cyan-400" />
              <span>2. Звуковой Движок и Звуковая Лаборатория</span>
            </b>
            <span className="text-[11px] font-mono text-cyan-300 bg-cyan-500/20 px-2 py-0.5 rounded-lg border border-cyan-400/30 font-bold">
              {settings.soundProfile === '5' ? 'Свои записи АСОШ' : 'Синтезатор'}
            </span>
          </div>

          <p className="text-xs text-white/70 leading-relaxed">
            {settings.soundProfile === '5'
              ? 'Фирменные звуки АСОШ — наши собственные записи: маримба, стеклянные колокольчики и свой школьный звонок. Они лежат внутри приложения и работают без интернета. Проверьте любой звук прямо сейчас:'
              : 'Встроенный синтезатор собирает звуки на лету. Проверьте любой школьный звук прямо сейчас:'}
          </p>

          <div>
            <label className="text-xs font-bold text-white/80">Звуковой профиль:</label>
            <select
              value={settings.soundProfile}
              onChange={(e) => {
                const prof = e.target.value as SoundProfileType;
                onUpdateSettings({ soundProfile: prof });
                playSound('coin', prof);
              }}
              className="text-xs w-full mt-1"
            >
              <option value="5">АСОШ: фирменные звуки (свои записи)</option>
              <option value="1">Классический щелчок (Classic Triangle Wave)</option>
              <option value="2">8-bit Синтезатор (Retro Gaming Square Wave)</option>
              <option value="3">Мягкий клик (Soft Sine Wave)</option>
              <option value="4">Футуристический Sci-Fi колокольчик (Sawtooth)</option>
              <option value="0">Без звука (Тихий режим для уроков)</option>
            </select>
          </div>

          {/* ИНТЕРАКТИВНЫЙ ТЕСТОВЫЙ СТЕНД ЗВУКОВ */}
          <div className="p-3 bg-black/30 rounded-2xl border border-white/10 space-y-2">
            <div className="text-xs font-bold text-cyan-300 flex items-center gap-1.5">
              <Play className="w-3.5 h-3.5" />
              <span>Интерактивный тест звуков школы (Sound Test Bench):</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
              {[
                { type: 'bell', label: '🔔 Звонок на урок', desc: '12-импульсная трель' },
                { type: 'warn', label: '⏳ Скоро звонок', desc: 'Трёхтональный сигнал' },
                { type: 'pomodoro', label: '🍅 Сигнал Помодоро', desc: 'Аккорд C-E-G-C' },
                { type: 'victory', label: '🏆 Победа / Рекорд', desc: 'Фанфары победы' },
                { type: 'coin', label: '🪙 Монета / Успех', desc: 'Двойной щелчок' },
                { type: 'star', label: '⭐ Звезда опыта', desc: 'Восходящий тон' },
                { type: 'click', label: '🎚️ Клик меню', desc: 'Короткий импульс' },
                { type: 'levelup', label: '🚀 Новый уровень', desc: 'Арпеджио опыта' },
                { type: 'buzzer', label: '❌ Ошибка / Буззер', desc: 'Басовый сигнал' },
              ].map((s) => (
                <button
                  key={s.type}
                  type="button"
                  onClick={() => handleTestSound(s.type, s.label)}
                  className={`p-2 rounded-xl text-left border transition-all cursor-pointer ${
                    playingTestSound === s.label
                      ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-black scale-[1.02] shadow-md'
                      : 'bg-white/5 hover:bg-white/10 text-white/90 border-white/10'
                  }`}
                >
                  <div className="text-xs font-bold truncate">{s.label}</div>
                  <div className="text-[10px] text-white/60 truncate">{s.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* ВИБРООТКЛИК И ТЕСТ ХАПТИКИ */}
          <div className="p-3 bg-white/5 rounded-2xl border border-white/10 space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <b className="text-xs text-white block">Виброотклик кнопок (Haptic Touch)</b>
                <span className="text-[11px] text-white/60">Тактильная отдача при нажатиях на смартфоне</span>
              </div>
              <input
                type="checkbox"
                checked={settings.vibro}
                onChange={(e) => onUpdateSettings({ vibro: e.target.checked })}
                className="w-5 h-5 accent-cyan-400 cursor-pointer shrink-0"
              />
            </div>

            {settings.vibro && (
              <div className="pt-1 border-t border-white/10 flex flex-wrap items-center gap-2">
                <span className="text-[11px] text-white/70">Проверить виброотклик:</span>
                <button
                  type="button"
                  onClick={() => handleTestVibro('light')}
                  className="px-2.5 py-1 text-[11px] bg-white/10 hover:bg-white/20 text-white rounded-lg font-bold border border-white/15"
                >
                  Лёгкий (15мс)
                </button>
                <button
                  type="button"
                  onClick={() => handleTestVibro('medium')}
                  className="px-2.5 py-1 text-[11px] bg-white/10 hover:bg-white/20 text-white rounded-lg font-bold border border-white/15"
                >
                  Средний (40мс)
                </button>
                <button
                  type="button"
                  onClick={() => handleTestVibro('heavy')}
                  className="px-2.5 py-1 text-[11px] bg-white/10 hover:bg-white/20 text-white rounded-lg font-bold border border-white/15"
                >
                  Двойной пульс
                </button>
              </div>
            )}
          </div>

          <div className="space-y-2 pt-1">
            <label className="flex items-center justify-between text-xs font-bold text-white cursor-pointer select-none p-2.5 rounded-xl bg-white/5 border border-white/10">
              <div>
                <div>Уведомления о звонках 📲</div>
                <div className="text-[11px] text-white/60 font-normal">
                  {isNativeApp()
                    ? 'Напоминание за 5 минут до каждого урока, даже когда приложение закрыто'
                    : 'Системное уведомление, когда приложение свёрнуто. При полностью закрытом — только в APK для Android'}
                </div>
              </div>
              <input
                type="checkbox"
                className="w-5 h-5 shrink-0"
                checked={Boolean(settings.bellNotifications)}
                onChange={async (e) => {
                  if (!e.target.checked) {
                    onUpdateSettings({ bellNotifications: false });
                    return;
                  }
                  const ok = await requestNotificationPermission();
                  if (!ok) {
                    onShowToast('Разреши уведомления в настройках браузера или телефона');
                    return;
                  }
                  onUpdateSettings({ bellNotifications: true });
                  onShowToast('Уведомления о звонках включены 🔔');
                }}
              />
            </label>
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 space-y-2">
              <label className="flex items-center justify-between text-xs font-bold text-white cursor-pointer select-none">
                <div>
                  <div>Напоминать о домашке вечером 📘</div>
                  <div className="text-[11px] text-white/60 font-normal">
                    {isNativeApp()
                      ? 'Если на завтра что-то не сделано — уведомление, даже когда приложение закрыто'
                      : 'Если на завтра что-то не сделано — напоминание, когда приложение открыто'}
                  </div>
                </div>
                <input
                  type="checkbox"
                  className="w-5 h-5 shrink-0"
                  checked={settings.hwReminder !== false}
                  onChange={async (e) => {
                    if (!e.target.checked) {
                      onUpdateSettings({ hwReminder: false });
                      return;
                    }
                    await requestNotificationPermission().catch(() => false);
                    onUpdateSettings({ hwReminder: true });
                    onShowToast('Напоминание о домашке включено 📘');
                  }}
                />
              </label>
              {settings.hwReminder !== false && (
                <div className="flex items-center justify-between gap-2 text-xs text-white/80">
                  <span>Во сколько напоминать:</span>
                  <select
                    value={settings.hwReminderTime || '19:00'}
                    onChange={(e) => onUpdateSettings({ hwReminderTime: e.target.value })}
                    className="text-xs"
                  >
                    {['16:00', '17:00', '18:00', '19:00', '20:00', '21:00'].map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            {(
              [
                ['morningNotif', 'Утром: какие сегодня уроки ☀️', 'За час до первого урока: сколько уроков, с чего начинается день и кабинет'],
                ['endNotif', 'Уроки закончились 🎉', 'Уведомление после звонка с последнего урока'],
              ] as const
            ).map(([key, title, desc]) => (
              <label key={key} className="flex items-center justify-between text-xs font-bold text-white cursor-pointer select-none p-2.5 rounded-xl bg-white/5 border border-white/10">
                <div>
                  <div>{title}</div>
                  <div className="text-[11px] text-white/60 font-normal">
                    {desc}
                    {isNativeApp() ? '' : '. Работает в APK для Android'}
                  </div>
                </div>
                <input
                  type="checkbox"
                  className="w-5 h-5 shrink-0"
                  checked={settings[key] !== false}
                  onChange={async (e) => {
                    if (e.target.checked) await requestNotificationPermission().catch(() => false);
                    onUpdateSettings({ [key]: e.target.checked });
                  }}
                />
              </label>
            ))}
            {exactDenied && (
              <button
                type="button"
                onClick={() => openExactAlarmSettings().then(() => exactAlarmsAllowed().then((ok) => setExactDenied(!ok)))}
                className="w-full text-left p-2.5 rounded-xl bg-amber-500/10 border border-amber-400/40 text-xs text-amber-100 cursor-pointer"
              >
                <b>⏰ Уведомления могут опаздывать.</b> Телефон не разрешает приложению будильники точно в срок. Нажми и включи «Будильники и напоминания» для АСОШ Таймера.
              </button>
            )}
            <label className="flex items-center justify-between text-xs font-bold text-white cursor-pointer select-none p-2.5 rounded-xl bg-white/5 border border-white/10">
              <div>
                <div>Предупреждать за 2 минуты до звонка 🔔</div>
                <div className="text-[11px] text-white/60 font-normal">
                  Сигнал перед звонком на перемене — со звуком, на уроке — тихо, чтобы не мешать классу
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.warn2}
                onChange={(e) => onUpdateSettings({ warn2: e.target.checked })}
                className="w-5 h-5 accent-cyan-400 cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between text-xs font-bold text-white cursor-pointer select-none p-2.5 rounded-xl bg-white/5 border border-white/10">
              <div>
                <div>Вибрация перед концом урока 📳</div>
                <div className="text-[11px] text-white/60 font-normal">
                  {canVibrate() ? 'На уроке — за 5 минут и за 1 минуту до звонка, без звука. Работает, пока приложение открыто' : 'На этом устройстве вибрация недоступна (например, iPhone)'}
                </div>
              </div>
              <input
                type="checkbox"
                disabled={!canVibrate()}
                checked={!!settings.lessonEndWarn && canVibrate()}
                onChange={(e) => onUpdateSettings({ lessonEndWarn: e.target.checked })}
                className="w-5 h-5 accent-cyan-400 cursor-pointer"
              />
            </label>
          </div>
        </div>
      )}

      {/* ========================================================
          4. УЧЁБА, ЗВОНКИ И УЧЕБНЫЙ ПРОЦЕСС
      ======================================================== */}
      {visibleSections.study && (
        <div className="p-4 bg-white/6 rounded-3xl border border-white/12 space-y-3.5 shadow-md">
          <div className="flex items-center justify-between">
            <b className="text-sm text-cyan-200 flex items-center gap-2 font-black">
              <GraduationCap className="w-4 h-4 text-cyan-400" />
              <span>4. Учёба, Звонки и Учебный процесс</span>
            </b>
            <span className="text-[11px] font-mono text-cyan-300 bg-cyan-500/20 px-2 py-0.5 rounded-lg border border-cyan-400/30 font-bold">
              МОУ АСОШ №2
            </span>
          </div>

          <p className="text-xs text-white/70 leading-relaxed">
            Расписание звонков синхронизировано со школьными стандартами села Аргаяш. Смена ставится сама по классу:
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="p-3 bg-white/5 rounded-2xl border border-white/10 space-y-1">
              <b className="text-xs text-white block">1-я Смена (Утренняя):</b>
              <p className="text-[11px] text-white/60">08:00 – 14:20 • 5, 9, 10, 11 классы</p>
              <span className="badge bg-emerald-500/20 text-emerald-300 border-emerald-400/30 text-[10px] font-bold">
                Штатное расписание
              </span>
            </div>

            <div className="p-3 bg-white/5 rounded-2xl border border-white/10 space-y-1">
              <b className="text-xs text-white block">2-я Смена (Дневная):</b>
              <p className="text-[11px] text-white/60">13:00 – 19:15 • 2Б, 6, 7, 8 классы (с нулевым уроком)</p>
              <span className="badge bg-amber-500/20 text-amber-300 border-amber-400/30 text-[10px] font-bold">
                Вторая смена
              </span>
            </div>
          </div>

          {/* Аккаунт по логину и паролю */}
          <div className="p-3 bg-white/5 rounded-2xl border border-white/10 space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <b className="text-xs text-white block">🔑 Аккаунт</b>
              <span className="text-[11px] text-white/60 block">
                {account
                  ? `@${account.login} · ${({ student: 'ученик', teacher: 'учитель', parent: 'родитель' })[account.role]} · ${account.name}`
                  : 'Логин и пароль — дневник и оценки на любом телефоне'}
              </span>
            </div>
            {account ? (
              <button type="button" onClick={onLogoutAccount} className="btn darkBtn text-xs py-1.5 px-3 font-bold shrink-0 cursor-pointer">
                Выйти
              </button>
            ) : (
              <button type="button" onClick={onOpenAccount} className="btn darkBtn text-xs py-1.5 px-3 font-bold border-cyan-400/30 text-cyan-300 shrink-0 cursor-pointer">
                Войти / создать
              </button>
            )}
          </div>
          {account && <ChangePasswordForm />}
          </div>

          {/* Быстрая смена класса */}
          <div className="p-3 bg-white/5 rounded-2xl border border-white/10 flex items-center justify-between gap-3">
            <div>
              <b className="text-xs text-white block">Текущий класс и подгруппа</b>
              <span className="text-[11px] text-white/60">Смена класса мгновенно обновляет всё расписание уроков</span>
            </div>
            <button
              type="button"
              onClick={onChangeClass}
              className="btn darkBtn text-xs py-1.5 px-3 font-bold border-cyan-400/30 text-cyan-300 hover:bg-cyan-500/10 cursor-pointer shrink-0"
            >
              🎓 Сменить класс
            </button>
          </div>

          <div className="space-y-2 pt-1">
            <div className="text-xs font-bold text-white p-2.5 rounded-xl bg-white/5 border border-white/10 space-y-2">
              <div>
                <div>Сокращённые уроки ⏱</div>
                <div className="text-[11px] text-white/60 font-normal">
                  Таймер, расписание и напоминания пойдут по коротким звонкам. Начало смены и перемены те же. На следующий день выключится само.
                </div>
              </div>
              <div className="flex gap-1.5">
                {[
                  { key: shortTodayKey, label: 'Сегодня' },
                  { key: shortTomorrowKey, label: 'Завтра' },
                ].map(({ key, label }) => {
                  const on = shortDates.includes(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      className={`choice flex-1 !py-2 !text-xs ${on ? 'active' : ''}`}
                      onClick={() =>
                        onUpdateSettings({
                          shortLessonDates: on ? shortDates.filter((k) => k !== key) : [...shortDates.filter((k) => k >= shortTodayKey), key],
                        })
                      }
                    >
                      {on ? '✓ ' : ''}
                      {label}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-white/60 font-normal">Длина урока</span>
                <div className="flex gap-1">
                  {[30, 35, 40].map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={`choice !py-1 !px-2.5 !text-xs ${(settings.shortLessonMin ?? SHORT_LESSON_MIN) === m ? 'active' : ''}`}
                      onClick={() => onUpdateSettings({ shortLessonMin: m })}
                    >
                      {m} мин
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          5. КОНФИДЕНЦИАЛЬНОСТЬ, PIN-КОД И 152-ФЗ РФ
      ======================================================== */}
      {visibleSections.privacy && (
        <div className="p-4 bg-gradient-to-br from-slate-900/90 via-indigo-950/40 to-slate-900/90 rounded-3xl border border-indigo-400/35 space-y-3.5 shadow-lg">
          <div className="flex items-center justify-between">
            <b className="text-sm text-indigo-200 flex items-center gap-2 font-black">
              <ShieldCheck className="w-4 h-4 text-indigo-400" />
              <span>5. Конфиденциальность и безопасность</span>
            </b>
            <span className="bg-indigo-500/20 text-indigo-300 border border-indigo-400/30 text-[10px] font-mono px-2 py-0.5 rounded-full font-bold">
              LOCAL-FIRST
            </span>
          </div>

          <p className="text-xs text-white/80 leading-relaxed">
            Заметки, личные ДЗ и оценки из калькулятора хранятся только на этом устройстве. В интернет уходят сообщения чата, то, чем ты делишься с классом (ДЗ и замены), вопросы и фото Асошику (в Google Gemini вместе с классом, расписанием и домашкой — без имени), анонимная статистика устройства, а если заведёшь аккаунт — логин, «Имя Ф.», класс и оценки от учителей (их видишь ты, учителя и подключённые тобой родители).{' '}
            <span>В рейтинге «Онлайн» ученики школы (свой класс и вся школа) видят твой ник, эмодзи-аватар, класс, статус, «о себе», время в приложении за неделю и в сети ли ты — это можно выключить ниже.</span>{' '}
            <a
              href={PRIVACY_POLICY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-indigo-300 font-bold underline underline-offset-2"
            >
              Политика конфиденциальности
            </a>
          </p>

          <label className="flex items-center justify-between gap-3 text-xs font-bold text-white cursor-pointer select-none p-2.5 rounded-xl bg-white/5 border border-white/10">
            <div>
              <div>🏆 Показывать меня в рейтинге «Онлайн»</div>
              <div className="text-[11px] text-white/60 font-normal">Включено по умолчанию. Выключишь — тебя не будет ни в рейтинге класса, ни в рейтинге школы.</div>
            </div>
            <input
              type="checkbox"
              checked={onlineOn}
              onChange={async (e) => {
                const next = e.target.checked;
                setOnlineOn(next);
                const ok = await setOptIn(cls || '', next);
                if (!ok) onShowToast(next ? 'Включено — появишься в рейтинге, когда будет интернет' : 'Выключено. Запись удалится, когда будет интернет');
                else onShowToast(next ? '✅ Теперь ты в рейтинге класса и школы' : 'Ты скрыт из рейтинга');
              }}
              className="w-5 h-5 shrink-0"
            />
          </label>

          {/* PIN-код приложения */}
          <div className="p-3 bg-white/5 rounded-2xl border border-white/10 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs text-white flex items-center gap-1.5 font-bold">
                <Lock className="w-3.5 h-3.5 text-amber-400" />
                <span>Защита PIN-кодом (4 цифры)</span>
              </div>
              <div className="text-[11px] text-white/60">
                {isPinEnabled() ? '🟢 4-значный пароль активен' : '⚪ Вход свободный (без пароля)'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                playSound('click', settings.soundProfile);
                doVibro(settings.vibro, 20);
                if (onOpenPinSetup) onOpenPinSetup();
              }}
              className={`text-xs py-1.5 px-3 font-bold rounded-xl cursor-pointer transition-all ${
                isPinEnabled()
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40 hover:bg-amber-500/30'
                  : 'bg-white/10 hover:bg-white/20 text-white border border-white/15'
              }`}
            >
              {isPinEnabled() ? 'Изменить PIN' : 'Установить PIN'}
            </button>
          </div>

          {/* Режим Анти-Шпион */}
          <label className="flex items-center justify-between text-xs font-bold text-white cursor-pointer select-none p-2.5 rounded-xl bg-white/5 border border-white/10">
            <div className="pr-2">
              <div className="flex items-center gap-1.5 text-cyan-200">
                <EyeOff className="w-3.5 h-3.5 text-cyan-400" />
                <span>Режим «Анти-Шпион»</span>
              </div>
              <div className="text-[11px] text-white/60 font-normal">
                Размывает ФИО, оценки и сообщения в чате от подглядывания
              </div>
            </div>
            <input
              type="checkbox"
              checked={isPrivacyBlurActive()}
              onChange={(e) => {
                setPrivacyBlurActive(e.target.checked);
                onUpdateSettings({ privacyBlur: e.target.checked });
                if (onTogglePrivacyBlur) onTogglePrivacyBlur(e.target.checked);
                onShowToast(e.target.checked ? 'Режим «Анти-Шпион» включён' : 'Режим «Анти-Шпион» выключен');
              }}
              className="w-5 h-5 accent-cyan-400 cursor-pointer shrink-0"
            />
          </label>

          {/* Скрывать при сворачивании */}
          <label className="flex items-center justify-between text-xs font-bold text-white cursor-pointer select-none p-2.5 rounded-xl bg-white/5 border border-white/10">
            <div className="pr-2">
              <div className="text-white">Скрывать экран при сворачивании</div>
              <div className="text-[11px] text-white/60 font-normal">
                Защита от подглядывания в меню переключения приложений телефона
              </div>
            </div>
            <input
              type="checkbox"
              checked={isAutoBlurOnWindowBlur()}
              onChange={(e) => {
                setAutoBlurOnWindowBlur(e.target.checked);
                onUpdateSettings({ privacyBlurOnWindowBlur: e.target.checked });
              }}
              className="w-5 h-5 accent-cyan-400 cursor-pointer shrink-0"
            />
          </label>

          {/* Скрывать оценки в общем профиле */}
          <label className="flex items-center justify-between text-xs font-bold text-white cursor-pointer select-none p-2.5 rounded-xl bg-white/5 border border-white/10">
            <div className="pr-2">
              <div className="text-white">Скрывать оценки в общем профиле</div>
              <div className="text-[11px] text-white/60 font-normal">
                Показывает «[Скрыто]» вместо среднего балла для чужих глаз
              </div>
            </div>
            <input
              type="checkbox"
              checked={isHideGradesInProfile()}
              onChange={(e) => {
                setHideGradesInProfile(e.target.checked);
                onUpdateSettings({ hideGradesInProfile: e.target.checked });
              }}
              className="w-5 h-5 accent-cyan-400 cursor-pointer shrink-0"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                if (window.confirm('Удалить с этого телефона переписку с Асошиком, свои события календаря, портфолио и профиль чата? ДЗ и настройки останутся.')) {
                  wipeConfidentialData();
                  onShowToast('Конфиденциальные данные успешно очищены');
                }
              }}
              className="py-2.5 bg-rose-950/40 hover:bg-rose-900/60 border border-rose-400/30 rounded-xl text-rose-300 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
              <span>Очистить личные заметки</span>
            </button>
          </div>
        </div>
      )}

      {/* ========================================================
          6. ЭКРАН, УСТРОЙСТВО И СБОРКА ANDROID APK
      ======================================================== */}
      {visibleSections.device && (
        <div className="p-4 bg-white/6 rounded-3xl border border-white/12 space-y-3.5 shadow-md">
          <div className="flex items-center justify-between">
            <b className="text-sm text-cyan-200 flex items-center gap-2 font-black">
              <Smartphone className="w-4 h-4 text-cyan-400" />
              <span>6. Экран, Устройство и Сборка APK (Cordova)</span>
            </b>
            <span className="text-[11px] font-mono text-cyan-300 bg-cyan-500/20 px-2 py-0.5 rounded-lg border border-cyan-400/30 font-bold">
              Multi-Device
            </span>
          </div>

          <p className="text-xs text-white/70 leading-relaxed">
            Настройки отображения для смартфонов, планшетов и ПК, а также встроенная поддержка компиляции нативного Android APK:
          </p>

          <div>
            <label className="text-xs font-bold text-white/80">Язык интерфейса:</label>
            <select
              value={lang}
              onChange={(e) => onLangChange(e.target.value as LanguageType)}
              className="text-xs w-full mt-1"
            >
              <option value="ru">Русский</option>
              <option value="ba">Башҡорт теле</option>
              <option value="tj">Тоҷикӣ</option>
              <option value="kk">Қазақша</option>
              <option value="uz">O'zbekcha</option>
              <option value="ky">Кыргызча</option>
              <option value="be">Беларуская</option>
              <option value="hy">Հայերեն</option>
              <option value="az">Azərbaycan dili</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={toggleFullscreen}
              className="p-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-between text-left cursor-pointer transition-all"
            >
              <div>
                <b className="text-xs text-white block">Полноэкранный режим (Full Screen)</b>
                <span className="text-[11px] text-white/60">Убирает рамки и адресную строку браузера</span>
              </div>
              {isFullscreen ? (
                <Minimize className="w-4 h-4 text-cyan-400" />
              ) : (
                <Maximize className="w-4 h-4 text-white/70" />
              )}
            </button>

          </div>

          <div className="space-y-2 pt-1">
            <label className="flex items-center justify-between text-xs font-bold text-white cursor-pointer select-none p-2.5 rounded-xl bg-white/5 border border-white/10">
              <div>
                <div>📱 iOS Dynamic Island (Виджет урока вверху)</div>
                <div className="text-[11px] text-white/60 font-normal">
                  Интерактивная плавающая «капсула» с текущим уроком и минутами до звонка
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.dynamicIsland ?? true}
                onChange={(e) => onUpdateSettings({ dynamicIsland: e.target.checked })}
                className="w-5 h-5 accent-cyan-400 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between text-xs font-bold text-white cursor-pointer select-none p-2.5 rounded-xl bg-white/5 border border-white/10">
              <div>
                <div>Широкий экран (режим ПК и планшета)</div>
                <div className="text-[11px] text-white/60 font-normal">
                  Отображение расписания и виджетов в 2-3 колонки на больших экранах
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.devicePC}
                onChange={(e) => onUpdateSettings({ devicePC: e.target.checked })}
                className="w-5 h-5 accent-cyan-400 cursor-pointer"
              />
            </label>

          </div>
        </div>
      )}

      {/* ========================================================
          7. ПАМЯТЬ, ХРАНИЛИЩЕ И БЭКАП ДАННЫХ
      ======================================================== */}
      {visibleSections.storage && (
        <div className="p-4 bg-white/6 rounded-3xl border border-white/12 space-y-3.5 shadow-md">
          <div className="flex items-center justify-between">
            <b className="text-sm text-cyan-200 flex items-center gap-2 font-black">
              <HardDrive className="w-4 h-4 text-cyan-400" />
              <span>7. Память, Хранилище и Резервное копирование</span>
            </b>
            <span className="text-[11px] font-mono text-cyan-300 bg-cyan-500/20 px-2 py-0.5 rounded-lg border border-cyan-400/30 font-bold">
              LocalStorage
            </span>
          </div>

          {/* ИНСПЕКТОР ПАМЯТИ LOCALSTORAGE */}
          <div className="p-3 bg-black/30 rounded-2xl border border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            <div className="p-2 bg-white/5 rounded-xl border border-white/8">
              <span className="text-[10px] text-white/60 block">Занято памяти:</span>
              <b className="text-sm font-mono text-cyan-300">{storageStats.kb} КБ</b>
            </div>
            <div className="p-2 bg-white/5 rounded-xl border border-white/8">
              <span className="text-[10px] text-white/60 block">Записей ключей:</span>
              <b className="text-sm font-mono text-emerald-300">{storageStats.keysCount}</b>
            </div>
            <div className="p-2 bg-white/5 rounded-xl border border-white/8">
              <span className="text-[10px] text-white/60 block">Домашних заданий:</span>
              <b className="text-sm font-mono text-amber-300">{storageStats.hwCount}</b>
            </div>
            <div className="p-2 bg-white/5 rounded-xl border border-white/8">
              <span className="text-[10px] text-white/60 block">Предметов с оценками:</span>
              <b className="text-sm font-mono text-purple-300">{storageStats.gradesCount}</b>
            </div>
          </div>

          {/* Перенос на новый телефон по QR-коду */}
          <div className="p-3 rounded-2xl bg-cyan-500/10 border border-cyan-400/30 space-y-2">
            <div className="text-xs font-black text-white">📲 Перенести на новый телефон</div>
            <p className="text-[11px] text-white/70">
              Покажи QR-код новому телефону и наведи на него камеру. Данные шифруются, код действует 30 минут и срабатывает один раз.
            </p>
            {transferQr ? (
              <div className="flex flex-col items-center gap-2">
                <img src={transferQr} alt="QR-код для переноса" className="w-56 h-56 rounded-xl bg-white p-2" />
                <button type="button" className="text-[11px] text-cyan-300 underline cursor-pointer" onClick={() => setTransferQr('')}>
                  Скрыть код
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={transferBusy}
                className="btn cyan w-full text-xs justify-center py-2.5 font-bold cursor-pointer disabled:opacity-60"
                onClick={async () => {
                  setTransferBusy(true);
                  try {
                    const res = await createTransfer();
                    if ('error' in res) {
                      onShowToast(res.error);
                      return;
                    }
                    setTransferQr(await QRCode.toDataURL(res.link, { margin: 1, width: 448, errorCorrectionLevel: 'M' }));
                  } catch {
                    onShowToast('Этот браузер не умеет переносить по QR. Используй резервную копию файлом.');
                  } finally {
                    setTransferBusy(false);
                  }
                }}
              >
                {transferBusy ? 'Готовлю…' : 'Показать QR-код'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              className="btn purple text-xs justify-center py-2.5 font-bold flex items-center gap-1.5 cursor-pointer"
              onClick={onExportData}
            >
              <Download className="w-4 h-4" />
              <span>Экспорт бэкапа JSON</span>
            </button>

            <button
              type="button"
              className="btn darkBtn text-xs justify-center py-2.5 font-bold flex items-center gap-1.5 cursor-pointer"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="w-4 h-4 text-cyan-300" />
              <span>Импорт бэкапа JSON</span>
            </button>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              accept=".json"
              className="hidden"
            />

            <button
              type="button"
              className="btn text-xs justify-center py-2.5 font-bold bg-white/10 hover:bg-white/20 text-white border border-white/20 flex items-center gap-1.5 cursor-pointer"
              onClick={handleClearCacheOnly}
            >
              <RefreshCw className="w-3.5 h-3.5 text-cyan-300" />
              <span>Очистить только кэш</span>
            </button>
          </div>

          {/* ПОЛНЫЙ СБРОС ДАННЫХ */}
          <div className="pt-2 border-t border-white/10">
            <button
              type="button"
              className="btn orange w-full text-xs justify-center py-2.5 font-bold flex items-center gap-1.5 cursor-pointer"
              onClick={onResetAll}
            >
              <AlertTriangle className="w-4 h-4" />
              <span>Сбросить все данные приложения (Полный сброс)</span>
            </button>
          </div>
        </div>
      )}

      {/* ========================================================
          8. СТАТУС СЕРВЕРОВ АСОШ №2, ПИНГ И DEV-ПАШЕЛЬ
      ======================================================== */}
      {visibleSections.server && (
        <div className="p-4 bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950/40 rounded-3xl border border-emerald-400/40 space-y-3.5 shadow-md">
          <b className="text-sm text-white flex items-center gap-2 font-black">
            <Wrench className="w-4 h-4 text-cyan-400" />
            <span>Для разработчиков</span>
          </b>

          {/* ПРЕЗЕНТАЦИЯ ШКОЛЫ */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              className="btn cyan text-xs justify-center py-2.5 font-black flex items-center gap-1.5 cursor-pointer"
              onClick={() => {
                downloadPresentationHtml();
                onShowToast('🎉 Презентация АСОШ №2 скачана (.HTML)!');
              }}
            >
              <Download className="w-4 h-4" />
              <span>Скачать презентацию (.HTML)</span>
            </button>

            <button
              type="button"
              className="btn text-xs justify-center py-2.5 font-bold bg-white/10 hover:bg-white/20 text-white border border-white/20 flex items-center gap-1.5 cursor-pointer"
              onClick={() => {
                downloadPresentationMarkdown();
                onShowToast('📄 Текст презентации и посты скачаны (.MD)!');
              }}
            >
              <FileText className="w-4 h-4 text-cyan-300" />
              <span>Скачать тексты (.MD)</span>
            </button>
          </div>

          {/* ВХОД В ПАНЕЛЬ РАЗРАБОТЧИКА */}
          {onOpenDev && (
            <button
              type="button"
              className="btn darkBtn w-full text-xs justify-center py-2.5 border-cyan-400/30 text-cyan-300 hover:bg-cyan-500/10 flex items-center justify-between px-3.5 cursor-pointer mt-1 rounded-2xl"
              onClick={onOpenDev}
            >
              <div className="flex items-center gap-1.5">
                <Wrench className="w-3.5 h-3.5" />
                <span className="font-bold">Панель разработчика (Dev Suite)</span>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 bg-red-500/20 text-red-300 border border-red-400/30 rounded-md font-bold flex items-center gap-1">
                🔒 Строго по паролю
              </span>
            </button>
          )}
        </div>
      )}

      <button
        type="button"
        className="btn darkBtn w-full text-xs justify-center py-2.5 rounded-2xl cursor-pointer"
        onClick={() => onNavigate?.('about')}
      >
        ℹ️ О приложении
      </button>

      {/* Modal for MConvertor parameters */}
      <ApkSupportModal
        isOpen={isApkModalOpen}
        onClose={() => setIsApkModalOpen(false)}
        onShowToast={onShowToast}
      />
    </div>
  );
};
