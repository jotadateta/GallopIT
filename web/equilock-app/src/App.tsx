import React, { useState, useEffect, useRef } from 'react';
import {
  Radio,
  Lock,
  Unlock,
  Clock,
  Terminal,
  Activity,
  Zap,
  RefreshCw,
  Trash2,
  Copy,
  Cpu,
  Settings,
  X,
  Play,
  Square,
  CheckCircle2,
  Calendar,
  Eye,
  EyeOff,
  LogOut,
  AlertCircle,
  LayoutGrid,
  ArrowDown
} from 'lucide-react';
import { GallopItMqttClient } from './lib/mqttClient';
import { Esp32FullStatePayload } from './types';

// Interface for 4-Box Cabinet State
interface BoxItem {
  id: number;
  nome: string;
  status: 'ARMADA' | 'ABERTA';
  rele_ativo: boolean;
  pulseCountdown: number; // 4s countdown
  agendaHora: string; // "07:30"
  hora: number;
  minuto: number;
  ativo: boolean;
}

// Log Message Item Interface
interface LogEntry {
  id: string;
  timestamp: string;
  text: string;
  type: 'sent' | 'received' | 'sys' | 'err';
}

type TabType = 'boxes' | 'modes' | 'logs' | 'simulator';

// ==============================================================================
// Identidade visual: ferradura (marca) e porta de box ilustrada
// ==============================================================================
const Horseshoe = ({ className = '' }: { className?: string }) => (
  <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
    <path
      d="M9 27c-3.2-2.6-5-6.6-5-11.2C4 9.1 9.4 4 16 4s12 5.1 12 11.8c0 4.6-1.8 8.6-5 11.2"
      stroke="currentColor"
      strokeWidth="3.4"
      strokeLinecap="round"
    />
    <g fill="currentColor" opacity=".55">
      <circle cx="7.6" cy="20.5" r="1" />
      <circle cx="7.4" cy="14" r="1" />
      <circle cx="11" cy="8.4" r="1" />
      <circle cx="21" cy="8.4" r="1" />
      <circle cx="24.6" cy="14" r="1" />
      <circle cx="24.4" cy="20.5" r="1" />
    </g>
  </svg>
);

const BrandMark = ({ size = 'md' }: { size?: 'md' | 'lg' }) => (
  <div
    className={`${
      size === 'lg' ? 'w-16 h-16 rounded-2xl' : 'w-10 h-10 rounded-xl'
    } flex items-center justify-center shrink-0 border border-brass/50 bg-band-2 text-brass`}
    aria-hidden="true"
  >
    <Horseshoe className={size === 'lg' ? 'w-9 h-9' : 'w-6 h-6'} />
  </div>
);

// Porta de box "holandesa" (meia-porta). Fechada: tábuas e travessa em X.
// Aberta: a folha roda para o lado e mostra o interior.
const StallDoor = ({ open, className = '' }: { open: boolean; className?: string }) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <path d="M8 60V12a4 4 0 0 1 4-4h40a4 4 0 0 1 4 4v48" stroke="currentColor" strokeWidth="2" opacity=".5" />
    <path d="M4 60h56" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity=".5" />
    {open ? (
      <>
        <rect x="12" y="12" width="40" height="48" rx="1.5" fill="currentColor" opacity=".08" />
        <path d="M12 12l11 4v40l-11 4z" fill="var(--surface)" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        <path d="M12 34l11 2" stroke="currentColor" strokeWidth="1.5" opacity=".6" />
        <circle cx="20" cy="36" r="1.4" fill="var(--brass)" />
      </>
    ) : (
      <>
        <rect x="12" y="12" width="40" height="21" rx="1.5" stroke="currentColor" strokeWidth="2" />
        <path d="M22 12v21M32 12v21M42 12v21" stroke="currentColor" strokeWidth="1.2" opacity=".35" />
        <rect x="12" y="35" width="40" height="25" rx="1.5" stroke="currentColor" strokeWidth="2" />
        <path d="M14 37l36 21M50 37L14 58" stroke="currentColor" strokeWidth="1.5" opacity=".5" />
        <rect x="45" y="30" width="7" height="8" rx="1.5" fill="var(--brass)" />
      </>
    )}
  </svg>
);

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];

const greeting = () => {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return 'Bom dia';
  if (h >= 12 && h < 20) return 'Boa tarde';
  return 'Boa noite';
};

export default function App() {
  // Authentication State
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return localStorage.getItem('gallopit_auth') === 'true';
  });
  const [loginUser, setLoginUser] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [loginError, setLoginError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Navigation State
  const [activeTab, setActiveTab] = useState<TabType>('boxes');
  const [showSettingsModal, setShowSettingsModal] = useState(false);

  // 1. Connection Target Settings
  const [clientId, setClientId] = useState('Emanuel');
  const [machineId, setMachineId] = useState('Maquina1');
  const [tempClientId, setTempClientId] = useState('Emanuel');
  const [tempMachineId, setTempMachineId] = useState('Maquina1');

  // Connection & Latency Status
  const [statusConexao, setStatusConexao] = useState<'connecting' | 'online' | 'offline' | 'disconnected'>('disconnected');
  const [presenceOnline, setPresenceOnline] = useState<boolean>(true);
  const [lastPingLatency, setLastPingLatency] = useState<number | null>(null);

  // 2. 4 Boxes Logical State (Prateleiras 1 a 4)
  const [boxes, setBoxes] = useState<BoxItem[]>([
    { id: 1, nome: 'Baia Principal', status: 'ARMADA', rele_ativo: false, pulseCountdown: 0, agendaHora: '07:00', hora: 7, minuto: 0, ativo: true },
    { id: 2, nome: 'Baia Central', status: 'ARMADA', rele_ativo: false, pulseCountdown: 0, agendaHora: '07:30', hora: 7, minuto: 30, ativo: true },
    { id: 3, nome: 'Baia Desportiva', status: 'ARMADA', rele_ativo: false, pulseCountdown: 0, agendaHora: '08:00', hora: 8, minuto: 0, ativo: true },
    { id: 4, nome: 'Paddock Poente', status: 'ARMADA', rele_ativo: false, pulseCountdown: 0, agendaHora: '08:30', hora: 8, minuto: 30, ativo: true },
  ]);

  // 3. Operating Mode & Sequence Config
  const [modoOperacao, setModoOperacao] = useState<'DELAY' | 'AGENDA'>('DELAY');
  const [intervaloMinutos, setIntervaloMinutos] = useState<number>(5);
  const [sequenceRunning, setSequenceRunning] = useState(false);

  // 4. Telemetry Details
  const [firmware, setFirmware] = useState('1.0.0-ESP32');
  const [wifiRssi, setWifiRssi] = useState(-45);

  // 5. Console Logs
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [copiedLogToast, setCopiedLogToast] = useState(false);
  const [logFilter, setLogFilter] = useState<'all' | 'sent' | 'received' | 'err'>('all');

  // MQTT Client Reference
  const mqttClientRef = useRef<GallopItMqttClient | null>(null);

  // Add Log Helper
  const addLog = (text: string, type: 'sent' | 'received' | 'sys' | 'err' = 'sys') => {
    const entry: LogEntry = {
      id: Math.random().toString(36).substring(2, 9),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      text,
      type
    };
    setLogs((prev) => [entry, ...prev].slice(0, 150));
  };

  // Login Handler
  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (loginUser.trim().toLowerCase() === 'jota' && loginPass.trim() === 'jota123') {
      setIsAuthenticated(true);
      localStorage.setItem('gallopit_auth', 'true');
      setLoginError('');
      addLog('Sessão iniciada com sucesso como [jota]', 'sys');
    } else {
      setLoginError('Credenciais inválidas. Verifique o utilizador e a palavra-passe.');
    }
  };

  // Logout Handler
  const handleLogout = () => {
    setIsAuthenticated(false);
    localStorage.removeItem('gallopit_auth');
    if (mqttClientRef.current) {
      mqttClientRef.current.disconnect();
    }
    setLoginUser('');
    setLoginPass('');
    setShowSettingsModal(false);
    setLastPingLatency(null);
  };

  // Initialize and Connect MQTT (Only when authenticated)
  useEffect(() => {
    if (!isAuthenticated) return;

    const client = new GallopItMqttClient({
      brokerHost: 'broker.emqx.io',
      brokerPort: 8084,
      brokerPath: '/mqtt',
      useSSL: true,
      clientId,
      machineId,
      onStatusChange: (status) => setStatusConexao(status),
      onLogMessage: (msg, type) => addLog(msg, type),
      onPresenceChange: (isOnline) => setPresenceOnline(isOnline),
      onPongReceived: (latency) => setLastPingLatency(latency),
      onStateReceived: (state: Esp32FullStatePayload) => {
        if (state.modo_ativo) setModoOperacao(state.modo_ativo);
        if (state.intervalo_minutos !== undefined) setIntervaloMinutos(state.intervalo_minutos);
        if (state.wifi_rssi !== undefined) setWifiRssi(state.wifi_rssi);
        if (state.firmware) setFirmware(state.firmware);

        if (state.boxes && Array.isArray(state.boxes)) {
          setBoxes((prev) =>
            prev.map((box) => {
              const tel = state.boxes.find((b) => b.box === box.id);
              if (!tel) return box;
              const isPulse = tel.rele_ativo || false;
              const h = tel.hora !== undefined && tel.hora >= 0 ? tel.hora : box.hora;
              const m = tel.minuto !== undefined && tel.minuto >= 0 ? tel.minuto : box.minuto;
              const horaFormatted = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

              return {
                ...box,
                status: tel.status === 'ABERTA' ? 'ABERTA' : 'ARMADA',
                rele_ativo: isPulse,
                agendaHora: horaFormatted,
                hora: h,
                minuto: m,
                ativo: tel.ativo !== undefined ? tel.ativo : box.ativo
              };
            })
          );
        }
      },
      onEventReceived: (evt) => {
        const str = typeof evt === 'object' ? JSON.stringify(evt) : String(evt);
        addLog(`[EVENTO ESP32]: ${str}`, 'received');
      }
    });

    mqttClientRef.current = client;
    client.connect();

    return () => {
      client.disconnect();
    };
  }, [isAuthenticated]);

  // Handle Client ID or Machine ID Target Changes
  const handleApplyNewTarget = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!mqttClientRef.current) return;
    const finalClient = tempClientId.trim() || 'Emanuel';
    const finalMachine = tempMachineId.trim() || 'Maquina1';
    setClientId(finalClient);
    setMachineId(finalMachine);
    setLastPingLatency(null);
    mqttClientRef.current.updateTarget(finalClient, finalMachine);
    setShowSettingsModal(false);
    addLog(`Alvo atualizado para: [${finalClient} / ${finalMachine}]`, 'sys');
  };

  // Trigger 4s Pulse Countdown on UI for specific box
  const startPulseCountdown = (boxId: number) => {
    setBoxes((prev) =>
      prev.map((b) => (b.id === boxId ? { ...b, rele_ativo: true, pulseCountdown: 4 } : b))
    );

    let count = 4;
    const interval = setInterval(() => {
      count -= 1;
      setBoxes((prev) =>
        prev.map((b) =>
          b.id === boxId ? { ...b, pulseCountdown: count, rele_ativo: count > 0 } : b
        )
      );

      if (count <= 0) {
        clearInterval(interval);
      }
    }, 1000);
  };

  // 1. Abrir Box Individual (`/cmd/open` -> `{"box": N}`)
  const handleAbrirBox = (boxId: number) => {
    if (!mqttClientRef.current) return;
    mqttClientRef.current.openBox(boxId);
    startPulseCountdown(boxId);
    setBoxes((prev) =>
      prev.map((b) => (b.id === boxId ? { ...b, status: 'ABERTA' } : b))
    );
    addLog(`Solenoide ativado! Abertura enviada para Box 0${boxId} (4s)`, 'sent');
  };

  // 2. Armar Box Individual (`/cmd/arm` -> `{"box": N}`)
  const handleArmarBox = (boxId: number) => {
    if (!mqttClientRef.current) return;
    mqttClientRef.current.armBox(boxId);
    setBoxes((prev) =>
      prev.map((b) => (b.id === boxId ? { ...b, status: 'ARMADA', rele_ativo: false, pulseCountdown: 0 } : b))
    );
    addLog(`Bloqueio ativado! Box 0${boxId} marcada como ARMADA`, 'sent');
  };

  // 3. Abrir Todas as Boxes (`/cmd/open` -> `{"box": "all"}`)
  const handleAbrirTodas = () => {
    if (!mqttClientRef.current) return;
    mqttClientRef.current.openBox('all');
    [1, 2, 3, 4].forEach((id) => startPulseCountdown(id));
    setBoxes((prev) => prev.map((b) => ({ ...b, status: 'ABERTA' })));
    addLog('COMANDO MASTER: Abertura simultânea enviada para as 4 boxes!', 'sent');
  };

  // 4. Armar Todas as Boxes (`/cmd/arm` -> `{"box": "all"}`)
  const handleArmarTodas = () => {
    if (!mqttClientRef.current) return;
    mqttClientRef.current.armBox('all');
    setBoxes((prev) =>
      prev.map((b) => ({ ...b, status: 'ARMADA', rele_ativo: false, pulseCountdown: 0 }))
    );
    addLog('COMANDO MASTER: Re-arme simultâneo enviado para as 4 boxes!', 'sent');
  };

  // 5. Ping de Diagnóstico (`/cmd/ping` -> `{}`)
  const handleSendPing = () => {
    if (!mqttClientRef.current) return;
    mqttClientRef.current.ping(3500);
    addLog('PING enviado ao microcontrolador ESP32 (Aguardando resposta)...', 'sent');
  };

  // 6. Atualizar Telemetria Completa (`/cmd/status_get` -> `{}`)
  const handleRefreshState = () => {
    if (!mqttClientRef.current) return;
    mqttClientRef.current.requestState();
    addLog('Pedido de estado completo enviado ao ESP32 (status_get)...', 'sent');
  };

  // 7. Alternar Modo de Funcionamento (`/cmd/mode` -> `{"modo": "DELAY"|"AGENDA"}`)
  const handleToggleModo = (newModo: 'DELAY' | 'AGENDA') => {
    if (!mqttClientRef.current) return;
    setModoOperacao(newModo);
    mqttClientRef.current.setMode(newModo, intervaloMinutos);
    addLog(`Modo de funcionamento alterado para: ${newModo}`, 'sent');
  };

  // 8. Iniciar Sequência Temporizada
  const handleStartSequence = () => {
    if (!mqttClientRef.current) return;
    mqttClientRef.current.startSequence();
    setSequenceRunning(true);
    addLog('▶ COMANDO: Iniciar Sequência Temporizada em Cadeia', 'sent');
  };

  // 9. Parar Sequência Temporizada
  const handleStopSequence = () => {
    if (!mqttClientRef.current) return;
    mqttClientRef.current.stopSequence();
    setSequenceRunning(false);
    addLog('⏹ COMANDO: Parar Sequência Temporizada', 'sent');
  };

  // 10. Atualizar Intervalo do Timer
  const handleSaveDelayInterval = (min?: number) => {
    if (!mqttClientRef.current) return;
    const finalVal = min !== undefined ? min : intervaloMinutos;
    setIntervaloMinutos(finalVal);
    mqttClientRef.current.setTimerMin(finalVal);
    addLog(`Intervalo do Timer atualizado para ${finalVal} minutos`, 'sent');
  };

  // 11. Atualizar Agendamento Diário por Box
  const handleUpdateSchedule = (boxId: number, horaStr: string) => {
    if (!mqttClientRef.current) return;
    const [hStr, mStr] = horaStr.split(':');
    const h = parseInt(hStr, 10);
    const m = parseInt(mStr, 10);

    if (isNaN(h) || isNaN(m)) {
      addLog(`Formato de hora inválido para Box 0${boxId}: ${horaStr}`, 'err');
      return;
    }

    mqttClientRef.current.setSchedule(boxId, h, m, true);
    mqttClientRef.current.setBoxScheduleDirect(boxId, horaStr);
    addLog(`Agendamento de Box 0${boxId} atualizado para as ${horaStr}`, 'sent');
  };

  // Limpar e Copiar Logs
  const handleClearLogs = () => {
    setLogs([]);
  };

  const handleCopyLogs = () => {
    const text = logs.map((l) => `[${l.timestamp}] ${l.text}`).join('\n');
    navigator.clipboard.writeText(text);
    setCopiedLogToast(true);
    setTimeout(() => setCopiedLogToast(false), 2500);
  };

  // Simulator Handlers
  const handleSimulatePresence = (statusStr: 'online' | 'offline') => {
    if (!mqttClientRef.current) return;
    const topic = `gallopit/${clientId}/${machineId}/status/presence`;
    mqttClientRef.current.publishRaw(topic, statusStr);
    addLog(`[SIMULADOR ESP32] Presença emitida: ${statusStr.toUpperCase()}`, 'received');
  };

  const handleSimulateFullState = () => {
    if (!mqttClientRef.current) return;
    const mockState: Esp32FullStatePayload = {
      system: 'gallopit',
      client_id: clientId,
      machine_id: machineId,
      mac_address: '88:57:21:78:EF:3C',
      provisioned: true,
      modo_ativo: modoOperacao,
      intervalo_minutos: intervaloMinutos,
      firmware: '1.0.0-ESP32-MVP',
      wifi_rssi: -42,
      boxes: boxes.map((b) => ({
        box: b.id,
        status: b.status,
        rele_ativo: b.rele_ativo,
        hora: b.hora,
        minuto: b.minuto,
        ativo: true
      }))
    };
    const topic = `gallopit/${clientId}/${machineId}/status/state`;
    mqttClientRef.current.publishRaw(topic, JSON.stringify(mockState));
    addLog('[SIMULADOR ESP32] Telemetria completa enviada via status/state', 'received');
  };

  const handleSimulatePong = () => {
    if (!mqttClientRef.current) return;
    const topic = `gallopit/${clientId}/${machineId}/status/event`;
    mqttClientRef.current.publishRaw(topic, JSON.stringify({ event: 'PONG', message: 'ESP32 Hardware Alive' }));
    addLog('[SIMULADOR ESP32] Resposta PONG emitida com sucesso!', 'received');
  };

  // Filtered Logs
  const filteredLogs = logs.filter((l) => {
    if (logFilter === 'all') return true;
    return l.type === logFilter;
  });

  // ==============================================================================
  // UI: estado auxiliar só de apresentação
  // ==============================================================================
  const [confirmOpenAll, setConfirmOpenAll] = useState(false);

  // A confirmação de "Abrir todas" expira ao fim de 4 s
  useEffect(() => {
    if (!confirmOpenAll) return;
    const t = setTimeout(() => setConfirmOpenAll(false), 4000);
    return () => clearTimeout(t);
  }, [confirmOpenAll]);

  // Fechar o modal de definições com Escape
  useEffect(() => {
    if (!showSettingsModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowSettingsModal(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showSettingsModal]);

  const isOnline = statusConexao === 'online';

  const openSettings = () => {
    setTempClientId(clientId);
    setTempMachineId(machineId);
    setShowSettingsModal(true);
  };

  // Estado combinado: ligação ao broker + presença do armário
  const connection = !isOnline
    ? statusConexao === 'connecting'
      ? { label: 'A ligar…', dot: 'bg-on-band-2', ok: false }
      : { label: 'Sem ligação', dot: 'bg-danger', ok: false }
    : presenceOnline
    ? { label: 'Armário online', dot: 'bg-[#7fc48f]', ok: true }
    : { label: 'Armário offline', dot: 'bg-danger', ok: false };

  const tabs: { id: TabType; label: string; icon: React.ReactNode }[] = [
    { id: 'boxes', label: 'Boxes', icon: <LayoutGrid className="w-5 h-5" aria-hidden="true" /> },
    { id: 'modes', label: 'Programação', icon: <Clock className="w-5 h-5" aria-hidden="true" /> },
    { id: 'logs', label: 'Consola', icon: <Terminal className="w-5 h-5" aria-hidden="true" /> },
    { id: 'simulator', label: 'Simulador', icon: <Cpu className="w-5 h-5" aria-hidden="true" /> }
  ];

  const abertas = boxes.filter((b) => b.status === 'ABERTA').length;

  // Próxima abertura agendada (a partir das horas de cada box)
  const nextOpening = (() => {
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const sorted = boxes
      .map((b) => {
        const [h, m] = b.agendaHora.split(':').map((n) => parseInt(n, 10));
        return { box: b, min: (h || 0) * 60 + (m || 0) };
      })
      .sort((a, b) => a.min - b.min);
    if (sorted.length === 0) return null;
    const next = sorted.find((s) => s.min > nowMin) || sorted[0];
    return { box: next.box, tomorrow: next.min <= nowMin };
  })();

  const today = new Date().toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' });

  // Classes partilhadas
  const card = 'card-premium';
  const btnBase =
    'inline-flex items-center justify-center gap-2 rounded-xl font-medium text-sm transition-all duration-200 touch-manipulation select-none disabled:opacity-40 active:scale-[0.98]';
  const btnPrimary = `${btnBase} bg-primary text-on-primary hover:bg-primary-hover shadow-[0_1px_0_rgba(255,255,255,.12)_inset,0_6px_16px_-8px_rgba(23,38,29,.6)]`;
  const btnSecondary = `${btnBase} bg-surface text-ink border border-line-strong hover:border-brass hover:bg-subtle`;
  const btnGhost = `${btnBase} text-ink-2 hover:text-ink hover:bg-subtle`;
  const bandBtn =
    'items-center justify-center w-11 h-11 rounded-xl text-on-band-2 hover:text-on-band hover:bg-white/5 transition-colors duration-150 disabled:opacity-40 touch-manipulation';
  const input =
    'w-full h-12 px-4 rounded-xl bg-surface border border-line-strong text-ink text-base placeholder:text-ink-3 focus:outline-none focus:border-brass focus:ring-4 focus:ring-brass/15 transition-colors';
  const label = 'block text-sm font-medium text-ink-2 mb-1.5';

  const SectionTitle = ({ eyebrow, title, desc, right }: { eyebrow: string; title: string; desc?: string; right?: React.ReactNode }) => (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
      <div>
        <p className="eyebrow text-brass">{eyebrow}</p>
        <h2 className="font-display text-3xl font-medium mt-1">{title}</h2>
        {desc && <p className="text-sm text-ink-2 mt-2 max-w-prose">{desc}</p>}
      </div>
      {right}
    </div>
  );

  // ==============================================================================
  // ECRÃ DE AUTENTICAÇÃO
  // ==============================================================================
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen grid lg:grid-cols-2">
        {/* Painel de marca */}
        <div className="relative overflow-hidden bg-band text-on-band px-6 pt-14 pb-10 lg:p-16 flex flex-col justify-between gap-10">
          <Horseshoe className="absolute -right-24 -bottom-24 w-[28rem] h-[28rem] text-brass opacity-[0.07] rotate-12 pointer-events-none" />
          <div className="flex items-center gap-3 relative">
            <BrandMark />
            <span className="font-display text-xl">GallopIT</span>
          </div>
          <div className="relative max-w-md">
            <p className="eyebrow text-brass">Cavalariça inteligente</p>
            <h1 className="font-display text-4xl lg:text-5xl leading-[1.1] mt-3">
              As boxes <span className="whitespace-nowrap">abrem-se</span> a horas.
              <span className="block italic text-brass">Os cavalos agradecem.</span>
            </h1>
            <p className="text-on-band-2 mt-5 text-base hidden sm:block">
              Controlo das fechaduras, sequências e horários do armário, onde quer que esteja.
            </p>
          </div>
          <p className="relative text-xs text-on-band-2 hidden lg:block">GallopIT v1.0</p>
        </div>

        {/* Formulário */}
        <div className="flex items-center justify-center px-4 py-10 sm:py-16">
          <div className="w-full max-w-sm">
            <h2 className="font-display text-3xl font-medium">Entrar</h2>
            <p className="text-sm text-ink-2 mt-2">Use as credenciais da sua cavalariça.</p>
            <div className="brass-rule my-7" />

            <form onSubmit={handleLogin} className="space-y-5" noValidate>
              <div>
                <label htmlFor="login-user" className={label}>
                  Utilizador
                </label>
                <input
                  id="login-user"
                  type="text"
                  required
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  value={loginUser}
                  onChange={(e) => {
                    setLoginUser(e.target.value);
                    if (loginError) setLoginError('');
                  }}
                  className={input}
                />
              </div>

              <div>
                <label htmlFor="login-pass" className={label}>
                  Palavra-passe
                </label>
                <div className="relative">
                  <input
                    id="login-pass"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={loginPass}
                    onChange={(e) => {
                      setLoginPass(e.target.value);
                      if (loginError) setLoginError('');
                    }}
                    aria-invalid={!!loginError}
                    aria-describedby={loginError ? 'login-error' : undefined}
                    className={`${input} pr-12`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 w-12 flex items-center justify-center text-ink-3 hover:text-ink rounded-r-xl"
                    aria-label={showPassword ? 'Esconder palavra-passe' : 'Mostrar palavra-passe'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {loginError && (
                  <p id="login-error" role="alert" className="mt-2 text-sm text-danger flex items-start gap-1.5">
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                    <span>{loginError}</span>
                  </p>
                )}
              </div>

              <button type="submit" className={`${btnPrimary} w-full h-12 text-base`}>
                Entrar
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // ==============================================================================
  // PAINEL
  // ==============================================================================
  return (
    <div className="min-h-screen text-ink flex flex-col pb-24 sm:pb-16">
      {/* Cabeçalho (faixa verde-floresta) */}
      <header className="sticky top-0 z-30 bg-band text-on-band shadow-[0_1px_0_rgba(168,132,73,.35)]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <BrandMark />
            <div className="min-w-0">
              <p className="font-display text-lg leading-tight">GallopIT</p>
              <button
                onClick={openSettings}
                className="text-xs text-on-band-2 hover:text-on-band truncate max-w-[7.5rem] sm:max-w-none block text-left"
                title="Alterar cliente e armário"
              >
                {clientId} · {machineId}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <div className="flex items-center gap-2 px-2 sm:px-3 h-8 sm:rounded-full sm:border sm:border-white/10 text-sm" role="status" aria-live="polite">
              <span className="relative flex w-2 h-2" aria-hidden="true">
                {connection.ok && <span className="absolute inset-0 rounded-full bg-[#7fc48f] opacity-60 animate-ping" />}
                <span className={`relative w-2 h-2 rounded-full ${connection.dot}`} />
              </span>
              <span className="hidden sm:inline text-on-band">{connection.label}</span>
              <span className="sm:hidden sr-only">{connection.label}</span>
              {lastPingLatency !== null && isOnline && (
                <span className="hidden md:inline font-mono text-xs text-on-band-2">{lastPingLatency} ms</span>
              )}
            </div>

            <button onClick={handleSendPing} disabled={!isOnline} className={`${bandBtn} inline-flex`} aria-label="Testar ligação (ping)" title="Testar ligação (ping)">
              <Zap className="w-[18px] h-[18px]" />
            </button>
            <button onClick={handleRefreshState} disabled={!isOnline} className={`${bandBtn} inline-flex`} aria-label="Atualizar estado do armário" title="Atualizar estado do armário">
              <RefreshCw className="w-[18px] h-[18px]" />
            </button>
            <button onClick={openSettings} className={`${bandBtn} inline-flex`} aria-label="Definições" title="Definições">
              <Settings className="w-[18px] h-[18px]" />
            </button>
            <button onClick={handleLogout} className={`${bandBtn} hidden sm:inline-flex`} aria-label="Terminar sessão" title="Terminar sessão">
              <LogOut className="w-[18px] h-[18px]" />
            </button>
          </div>
        </div>

        {/* Abas (tablet e desktop) */}
        <nav className="hidden sm:block max-w-5xl mx-auto px-6" aria-label="Secções">
          <div className="flex gap-8" role="tablist">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`h-11 border-b-2 text-sm transition-colors duration-150 ${
                    active ? 'border-brass text-on-band font-medium' : 'border-transparent text-on-band-2 hover:text-on-band'
                  }`}
                >
                  {tab.label}
                  {tab.id === 'logs' && logs.length > 0 && (
                    <span className="ml-1.5 font-mono text-xs text-on-band-2">{logs.length}</span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      <main className="max-w-5xl mx-auto w-full px-4 sm:px-6 pt-8 sm:pt-12 space-y-8 flex-1">
        {!isOnline && (
          <div className="flex items-start gap-3 p-4 rounded-2xl border border-line bg-surface/70 text-sm text-ink-2" role="status">
            <AlertCircle className="w-5 h-5 shrink-0 text-accent" aria-hidden="true" />
            <p>
              {statusConexao === 'connecting'
                ? 'A ligar ao servidor. Os comandos ficam disponíveis assim que a ligação estiver ativa.'
                : 'Sem ligação ao servidor. Os comandos estão desativados até a ligação voltar.'}
            </p>
          </div>
        )}

        {/* ============================== BOXES ============================== */}
        {activeTab === 'boxes' && (
          <div className="space-y-8">
            {/* Saudação */}
            <section className="rise">
              <p className="eyebrow text-brass first-letter:uppercase">{today}</p>
              <h1 className="font-display text-4xl sm:text-5xl font-medium mt-2 leading-tight">
                {greeting()}, <span className="italic">{loginUser || 'Jota'}</span>.
              </h1>
              <p className="text-base text-ink-2 mt-3">
                {abertas === 0
                  ? 'Todas as boxes estão fechadas e armadas.'
                  : `${abertas} ${abertas === 1 ? 'box aberta' : 'boxes abertas'}, ${4 - abertas} ${4 - abertas === 1 ? 'armada' : 'armadas'}.`}
                {nextOpening && (
                  <>
                    {' '}
                    Próxima abertura {nextOpening.tomorrow ? 'amanhã ' : ''}às{' '}
                    <span className="font-mono text-ink">{nextOpening.box.agendaHora}</span>, {nextOpening.box.nome}.
                  </>
                )}
              </p>
            </section>

            <div className="flex items-center gap-4">
              <div className="brass-rule flex-1" />
              <div className="flex gap-2 shrink-0">
                <button onClick={handleArmarTodas} disabled={!isOnline} className={`${btnSecondary} h-11 px-4`}>
                  <Lock className="w-4 h-4" aria-hidden="true" />
                  Armar todas
                </button>
                <button
                  onClick={() => {
                    if (confirmOpenAll) {
                      setConfirmOpenAll(false);
                      handleAbrirTodas();
                    } else {
                      setConfirmOpenAll(true);
                    }
                  }}
                  disabled={!isOnline}
                  className={
                    confirmOpenAll
                      ? `${btnBase} h-11 px-4 bg-accent text-white border border-accent`
                      : `${btnSecondary} h-11 px-4`
                  }
                  aria-live="polite"
                >
                  <Unlock className="w-4 h-4" aria-hidden="true" />
                  {confirmOpenAll ? 'Confirmar' : 'Abrir todas'}
                </button>
              </div>
            </div>

            {/* Estante ilustrada: o armário real, com um nível por prateleira */}
            <figure className="rise mx-auto w-full max-w-3xl" aria-label="Armário com 4 prateleiras">
              {/* Coroa do armário */}
              <div className="cabinet-crown mx-3 sm:mx-6 h-4 rounded-t-xl" aria-hidden="true" />
              <div className="cabinet-frame rounded-2xl p-3 sm:p-4">
                <div className="flex items-center justify-between px-2 pb-3">
                  <span className="eyebrow text-[var(--wood-label)]">Armário · {machineId}</span>
                  <span className="flex items-center gap-1.5 text-[var(--wood-label)]">
                    <Horseshoe className="w-4 h-4" />
                    <span className="eyebrow">GallopIT</span>
                  </span>
                </div>

                {/* Nível I em baixo: é a primeira dose a cair. As prateleiras abrem de baixo para cima. */}
                <ol className="space-y-0" aria-label="Níveis, de cima para baixo">
                  {[...boxes].sort((a, b) => b.id - a.id).map((box, i) => {
                    const isAberta = box.status === 'ABERTA';
                    const isPulsando = box.pulseCountdown > 0 || box.rele_ativo;
                    const nivel = ROMAN[box.id - 1] || String(box.id);
                    // A prateleira só cai se as de baixo já tiverem aberto
                    const esperaPor = [...boxes]
                      .sort((a, b) => a.id - b.id)
                      .find((b) => b.id < box.id && b.status !== 'ABERTA');
                    const nivelEspera = esperaPor ? ROMAN[esperaPor.id - 1] || String(esperaPor.id) : null;

                    return (
                      <li key={box.id} className="relative">
                        {i > 0 && <div className="shelf-board my-0" aria-hidden="true" />}
                        <div
                          className={`shelf-bay flex items-stretch gap-3 sm:gap-5 p-3 sm:p-4 ${
                            isPulsando ? 'shelf-bay--active' : ''
                          }`}
                        >
                          {/* Compartimento: prateleira em dobradiça, presa pelo trinco elétrico */}
                          <div
                            className={`compartment shrink-0 w-28 sm:w-44 ${isAberta ? 'is-open' : ''}`}
                            aria-hidden="true"
                          >
                            <span className="level-plaque font-display">{nivel}</span>
                            <span className="hay" />
                            <span className="shelf-flap" />
                            <span className="flap-hinge" />
                            <span className="flap-latch" />
                          </div>

                          {/* Informação + botão do nível */}
                          <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-6 py-0.5">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="eyebrow text-ink-3">Nível {nivel}</p>
                                <span
                                  className={`inline-flex items-center gap-1 h-6 px-2 rounded-full text-xs font-medium ${
                                    isAberta ? 'bg-accent-soft text-accent-ink' : 'bg-primary-soft text-primary-ink'
                                  }`}
                                >
                                  {isAberta ? <Unlock className="w-3 h-3" aria-hidden="true" /> : <Lock className="w-3 h-3" aria-hidden="true" />}
                                  {isAberta ? 'Aberta' : 'Armada'}
                                </span>
                              </div>
                              <h3 className="font-display text-lg sm:text-2xl font-medium leading-tight truncate mt-1">
                                {box.nome}
                              </h3>
                              {isPulsando ? (
                                <div className="mt-2 space-y-1.5" role="status" aria-live="polite">
                                  <div className="flex items-center justify-between text-xs sm:text-sm">
                                    <span className="text-accent-ink font-medium">A abrir o trinco…</span>
                                    <span className="tabular-nums text-ink-2">{box.pulseCountdown} s</span>
                                  </div>
                                  <div className="h-1 rounded-full bg-subtle overflow-hidden">
                                    <div key={`pulse-${box.id}`} className="h-full bg-accent pulse-bar" />
                                  </div>
                                </div>
                              ) : !isAberta && nivelEspera ? (
                                <p className="mt-1 flex items-center gap-1.5 text-xs sm:text-sm text-ink-2">
                                  <ArrowDown className="w-3.5 h-3.5 text-brass shrink-0" aria-hidden="true" />
                                  <span className="truncate">Abre depois do nível {nivelEspera}</span>
                                </p>
                              ) : (
                                <p className="mt-1 flex items-center gap-1.5 text-xs sm:text-sm text-ink-2">
                                  <Clock className="w-3.5 h-3.5 text-brass shrink-0" aria-hidden="true" />
                                  <span className="truncate">
                                    Abre às <span className="font-mono text-ink">{box.agendaHora}</span>
                                  </span>
                                </p>
                              )}
                            </div>

                            {isAberta ? (
                              <button
                                onClick={() => handleArmarBox(box.id)}
                                disabled={!isOnline || isPulsando}
                                className={`${btnSecondary} h-11 sm:h-12 w-full sm:w-36 shrink-0`}
                                aria-label={`Armar nível ${box.id}, ${box.nome}`}
                              >
                                <Lock className="w-4 h-4" aria-hidden="true" />
                                Armar
                              </button>
                            ) : (
                              <button
                                onClick={() => handleAbrirBox(box.id)}
                                disabled={!isOnline || isPulsando || !!esperaPor}
                                className={`${btnPrimary} h-11 sm:h-12 w-full sm:w-36 shrink-0`}
                                aria-label={
                                  esperaPor
                                    ? `Abrir nível ${box.id}, ${box.nome}: abre primeiro o nível ${esperaPor.id}`
                                    : `Abrir nível ${box.id}, ${box.nome}`
                                }
                              >
                                <Unlock className="w-4 h-4" aria-hidden="true" />
                                Abrir
                              </button>
                            )}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
              {/* Pés do armário */}
              <div className="flex justify-between px-6 sm:px-10" aria-hidden="true">
                <span className="cabinet-foot" />
                <span className="cabinet-foot" />
              </div>
              <figcaption className="text-xs text-ink-3 text-center mt-4">
                Cada nível é uma prateleira em dobradiça presa por um trinco elétrico. Abrir solta o trinco durante 4 segundos e a
                prateleira cai com a dose. Abrem de baixo para cima: o nível I é a primeira dose. Armar regista que a prateleira foi
                reabastecida e trancada.
              </figcaption>
            </figure>
          </div>
        )}

        {/* ============================ PROGRAMAÇÃO ============================ */}
        {activeTab === 'modes' && (
          <div className="space-y-8">
            <SectionTitle
              eyebrow="Rotina diária"
              title="Programação"
              desc="Escolha como o armário abre as boxes sem intervenção."
            />

            <div className="grid grid-cols-2 p-1 rounded-2xl bg-subtle border border-line" role="radiogroup" aria-label="Modo de operação">
              {(
                [
                  { id: 'DELAY', label: 'Sequência', icon: <Clock className="w-4 h-4" aria-hidden="true" /> },
                  { id: 'AGENDA', label: 'Agenda diária', icon: <Calendar className="w-4 h-4" aria-hidden="true" /> }
                ] as const
              ).map((m) => {
                const active = modoOperacao === m.id;
                return (
                  <button
                    key={m.id}
                    role="radio"
                    aria-checked={active}
                    onClick={() => handleToggleModo(m.id)}
                    className={`h-12 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2 transition-all duration-200 ${
                      active ? 'bg-surface text-ink shadow-[0_2px_8px_-2px_rgba(23,38,29,.15)] ring-1 ring-brass/40' : 'text-ink-2 hover:text-ink'
                    }`}
                  >
                    {m.icon}
                    {m.label}
                  </button>
                );
              })}
            </div>

            {modoOperacao === 'DELAY' && (
              <section className={`${card} rise p-6 sm:p-8 space-y-7`}>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="font-display text-2xl font-medium">Sequência temporizada</h3>
                    <p className="text-sm text-ink-2 mt-1.5">
                      Abre a box I de imediato e as seguintes, uma a uma, com o intervalo escolhido.
                    </p>
                  </div>
                  {sequenceRunning && (
                    <span className="inline-flex items-center gap-1.5 h-7 px-3 rounded-full bg-primary-soft text-primary-ink text-xs font-medium shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary-ink" aria-hidden="true" />
                      Em curso
                    </span>
                  )}
                </div>

                <fieldset className="space-y-3">
                  <legend className="eyebrow text-ink-3 mb-3">Intervalo entre boxes</legend>
                  <div className="flex flex-wrap gap-2">
                    {[5, 10, 15, 30, 60].map((min) => {
                      const active = intervaloMinutos === min;
                      return (
                        <button
                          key={min}
                          onClick={() => handleSaveDelayInterval(min)}
                          aria-pressed={active}
                          className={`h-11 min-w-[4.75rem] px-3 rounded-xl text-sm font-medium border transition-all duration-200 ${
                            active
                              ? 'bg-primary text-on-primary border-primary'
                              : 'bg-surface text-ink border-line-strong hover:border-brass'
                          }`}
                        >
                          {min} min
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-end gap-2 pt-2">
                    <div className="w-32">
                      <label htmlFor="intervalo" className="block text-xs text-ink-3 mb-1">
                        Outro valor (min)
                      </label>
                      <input
                        id="intervalo"
                        type="number"
                        inputMode="numeric"
                        min="1"
                        max="1440"
                        value={intervaloMinutos}
                        onChange={(e) => setIntervaloMinutos(Math.max(1, parseInt(e.target.value, 10) || 1))}
                        className={`${input} h-11 font-mono`}
                      />
                    </div>
                    <button onClick={() => handleSaveDelayInterval()} disabled={!isOnline} className={`${btnSecondary} h-11 px-4`}>
                      Guardar
                    </button>
                  </div>
                </fieldset>

                <div className="brass-rule" />

                <div className="grid grid-cols-2 gap-3">
                  <button onClick={handleStartSequence} disabled={!isOnline} className={`${btnPrimary} h-12`}>
                    <Play className="w-4 h-4" aria-hidden="true" />
                    Iniciar<span className="hidden sm:inline"> sequência</span>
                  </button>
                  <button onClick={handleStopSequence} disabled={!isOnline} className={`${btnSecondary} h-12 text-danger`}>
                    <Square className="w-4 h-4" aria-hidden="true" />
                    Parar
                  </button>
                </div>
              </section>
            )}

            {modoOperacao === 'AGENDA' && (
              <section className={`${card} rise p-6 sm:p-8 space-y-4`}>
                <div>
                  <h3 className="font-display text-2xl font-medium">Agenda diária</h3>
                  <p className="text-sm text-ink-2 mt-1.5">
                    Cada box abre todos os dias à hora definida (hora sincronizada por NTP).
                  </p>
                </div>

                <ul className="divide-y divide-line">
                  {boxes.map((box) => (
                    <li key={box.id} className="py-4 last:pb-0 flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <span className="font-display italic text-xl text-brass w-8 shrink-0">{ROMAN[box.id - 1] || box.id}</span>
                        <label htmlFor={`hora-${box.id}`} className="font-medium truncate">
                          {box.nome}
                        </label>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          id={`hora-${box.id}`}
                          type="time"
                          value={box.agendaHora}
                          onChange={(e) => {
                            const val = e.target.value;
                            setBoxes((prev) => prev.map((b) => (b.id === box.id ? { ...b, agendaHora: val } : b)));
                          }}
                          className={`${input} h-11 sm:w-36 font-mono`}
                        />
                        <button
                          onClick={() => handleUpdateSchedule(box.id, box.agendaHora)}
                          disabled={!isOnline}
                          className={`${btnSecondary} h-11 px-4 shrink-0`}
                        >
                          Guardar
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}

        {/* ============================== CONSOLA ============================== */}
        {activeTab === 'logs' && (
          <div className="space-y-6">
            <SectionTitle
              eyebrow="Diagnóstico"
              title="Consola"
              desc="Mensagens MQTT trocadas com o armário."
              right={
                <div className="flex gap-1">
                  <button onClick={handleCopyLogs} className={`${btnGhost} h-11 px-3`}>
                    {copiedLogToast ? <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
                    <span aria-live="polite">{copiedLogToast ? 'Copiado' : 'Copiar'}</span>
                  </button>
                  <button onClick={handleClearLogs} className={`${btnGhost} h-11 px-3`}>
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                    Limpar
                  </button>
                </div>
              }
            />

            <div className="flex gap-1 overflow-x-auto" role="radiogroup" aria-label="Filtrar mensagens">
              {(
                [
                  { id: 'all', label: `Todas (${logs.length})` },
                  { id: 'sent', label: 'Enviadas' },
                  { id: 'received', label: 'Recebidas' },
                  { id: 'err', label: 'Erros' }
                ] as const
              ).map((f) => {
                const active = logFilter === f.id;
                return (
                  <button
                    key={f.id}
                    role="radio"
                    aria-checked={active}
                    onClick={() => setLogFilter(f.id)}
                    className={`h-9 px-4 rounded-full text-sm whitespace-nowrap transition-colors duration-150 ${
                      active ? 'bg-primary text-on-primary font-medium' : 'text-ink-2 hover:bg-subtle'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>

            <div className="rounded-2xl overflow-hidden border border-line bg-band text-on-band h-[60vh] sm:h-[30rem] overflow-y-auto">
              {filteredLogs.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center px-6 gap-1">
                  <Terminal className="w-6 h-6 text-brass mb-2" aria-hidden="true" />
                  <p className="text-sm text-on-band">Ainda não há mensagens.</p>
                  <p className="text-xs text-on-band-2">Faça um ping ou envie um comando para ver tráfego aqui.</p>
                </div>
              ) : (
                <ol className="divide-y divide-white/5 font-mono text-xs">
                  {filteredLogs.map((log) => {
                    const meta =
                      log.type === 'sent'
                        ? { tag: 'ENV', cls: 'text-brass' }
                        : log.type === 'received'
                        ? { tag: 'REC', cls: 'text-[#9fd0aa]' }
                        : log.type === 'err'
                        ? { tag: 'ERR', cls: 'text-[#f0a094]' }
                        : { tag: 'SIS', cls: 'text-on-band-2' };
                    return (
                      <li key={log.id} className="flex items-start gap-3 px-4 py-2.5 leading-relaxed">
                        <span className="text-on-band-2 shrink-0 tabular-nums">{log.timestamp}</span>
                        <span className={`shrink-0 font-medium ${meta.cls}`}>{meta.tag}</span>
                        <span className={`break-all flex-1 ${log.type === 'err' ? 'text-[#f0a094]' : 'text-on-band'}`}>{log.text}</span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          </div>
        )}

        {/* ============================= SIMULADOR ============================= */}
        {activeTab === 'simulator' && (
          <div className="space-y-6">
            <SectionTitle
              eyebrow="Bancada de testes"
              title="Simulador"
              desc="Responde como o ESP32 real, para testar a app sem a placa ligada."
            />

            <div className={`${card} divide-y divide-line`}>
              {[
                {
                  icon: <Radio className="w-5 h-5" aria-hidden="true" />,
                  title: 'Presença online',
                  desc: 'Publica "online" em status/presence.',
                  onClick: () => handleSimulatePresence('online')
                },
                {
                  icon: <Activity className="w-5 h-5" aria-hidden="true" />,
                  title: 'Telemetria completa',
                  desc: 'Publica o estado das 4 boxes em status/state.',
                  onClick: handleSimulateFullState
                },
                {
                  icon: <Zap className="w-5 h-5" aria-hidden="true" />,
                  title: 'Responder PONG',
                  desc: 'Publica um evento PONG em status/event.',
                  onClick: handleSimulatePong
                }
              ].map((a) => (
                <div key={a.title} className="flex items-center gap-4 p-5 sm:p-6">
                  <div className="w-11 h-11 rounded-xl bg-primary-soft text-primary-ink flex items-center justify-center shrink-0">{a.icon}</div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium">{a.title}</p>
                    <p className="text-xs text-ink-3 mt-0.5">{a.desc}</p>
                  </div>
                  <button onClick={a.onClick} disabled={!isOnline} className={`${btnSecondary} h-11 px-4 shrink-0`}>
                    Enviar
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* Navegação inferior (telemóvel) */}
      <nav
        className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-band text-on-band border-t border-brass/30 pb-[env(safe-area-inset-bottom)]"
        aria-label="Secções"
      >
        <div className="grid grid-cols-4 max-w-md mx-auto">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative h-16 flex flex-col items-center justify-center gap-1 text-xs transition-colors duration-150 touch-manipulation ${
                  active ? 'text-brass font-medium' : 'text-on-band-2'
                }`}
              >
                {active && <span className="absolute top-0 w-8 h-[2px] rounded-b bg-brass" aria-hidden="true" />}
                {tab.icon}
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Definições */}
      {showSettingsModal && (
        <div
          className="fixed inset-0 z-50 bg-[#0a120e]/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowSettingsModal(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-title"
            className="w-full sm:max-w-md bg-surface rounded-t-3xl sm:rounded-3xl p-6 sm:p-8 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-6 shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="eyebrow text-brass">Ligação</p>
                <h2 id="settings-title" className="font-display text-2xl font-medium mt-1">
                  Definições
                </h2>
              </div>
              <button
                onClick={() => setShowSettingsModal(false)}
                className="inline-flex items-center justify-center w-11 h-11 -mr-2 rounded-xl text-ink-2 hover:text-ink hover:bg-subtle"
                aria-label="Fechar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleApplyNewTarget} className="space-y-5">
              <div>
                <label htmlFor="cfg-client" className={label}>
                  Cliente
                </label>
                <input
                  id="cfg-client"
                  type="text"
                  value={tempClientId}
                  onChange={(e) => setTempClientId(e.target.value)}
                  placeholder="Emanuel"
                  className={`${input} font-mono`}
                  autoFocus
                />
              </div>

              <div>
                <label htmlFor="cfg-machine" className={label}>
                  Armário
                </label>
                <input
                  id="cfg-machine"
                  type="text"
                  value={tempMachineId}
                  onChange={(e) => setTempMachineId(e.target.value)}
                  placeholder="Maquina1"
                  className={`${input} font-mono`}
                />
              </div>

              <p className="text-xs text-ink-3">
                Tópico:{' '}
                <span className="font-mono text-ink-2 break-all">
                  gallopit/{tempClientId || '{cliente}'}/{tempMachineId || '{armário}'}/…
                </span>
              </p>

              <div className="grid grid-cols-2 gap-3">
                <button type="button" onClick={() => setShowSettingsModal(false)} className={`${btnSecondary} h-12`}>
                  Cancelar
                </button>
                <button type="submit" className={`${btnPrimary} h-12`}>
                  Aplicar
                </button>
              </div>
            </form>

            <div className="brass-rule" />
            <button onClick={handleLogout} className={`${btnBase} h-11 w-full text-danger hover:bg-danger-soft`}>
              <LogOut className="w-4 h-4" aria-hidden="true" />
              Terminar sessão
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
