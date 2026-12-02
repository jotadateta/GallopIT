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
  LayoutGrid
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

// Monograma da marca
const Brand = ({ size = 'md' }: { size?: 'md' | 'lg' }) => (
  <div
    className={`${size === 'lg' ? 'w-12 h-12 text-xl rounded-2xl' : 'w-9 h-9 text-base rounded-xl'} bg-primary text-on-primary flex items-center justify-center font-semibold shrink-0`}
    aria-hidden="true"
  >
    G
  </div>
);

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
      ? { label: 'A ligar…', dot: 'bg-ink-3', text: 'text-ink-2' }
      : { label: 'Sem ligação', dot: 'bg-danger', text: 'text-danger' }
    : presenceOnline
    ? { label: 'Armário online', dot: 'bg-primary', text: 'text-primary-ink' }
    : { label: 'Armário offline', dot: 'bg-danger', text: 'text-danger' };

  const tabs: { id: TabType; label: string; icon: React.ReactNode }[] = [
    { id: 'boxes', label: 'Baias', icon: <LayoutGrid className="w-5 h-5" aria-hidden="true" /> },
    { id: 'modes', label: 'Programação', icon: <Clock className="w-5 h-5" aria-hidden="true" /> },
    { id: 'logs', label: 'Consola', icon: <Terminal className="w-5 h-5" aria-hidden="true" /> },
    { id: 'simulator', label: 'Simulador', icon: <Cpu className="w-5 h-5" aria-hidden="true" /> }
  ];

  const abertas = boxes.filter((b) => b.status === 'ABERTA').length;

  // Classes partilhadas
  const card = 'bg-surface border border-line rounded-2xl';
  const btnBase =
    'inline-flex items-center justify-center gap-2 rounded-xl font-medium text-sm transition-colors duration-150 touch-manipulation select-none disabled:opacity-40';
  const btnPrimary = `${btnBase} bg-primary text-on-primary hover:bg-primary-hover`;
  const btnSecondary = `${btnBase} bg-surface text-ink border border-line-strong hover:bg-subtle`;
  const btnGhost = `${btnBase} text-ink-2 hover:text-ink hover:bg-subtle`;
  const iconBtn =
    'items-center justify-center w-11 h-11 rounded-xl text-ink-2 hover:text-ink hover:bg-subtle transition-colors duration-150 disabled:opacity-40 touch-manipulation';
  const input =
    'w-full h-12 px-3.5 rounded-xl bg-surface border border-line-strong text-ink text-base placeholder:text-ink-3 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-colors';
  const label = 'block text-sm font-medium text-ink-2 mb-1.5';


  // ==============================================================================
  // ECRÃ DE AUTENTICAÇÃO
  // ==============================================================================
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-canvas text-ink flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm space-y-8">
          <div className="flex flex-col items-center text-center gap-4">
            <Brand size="lg" />
            <div className="space-y-1">
              <h1 className="text-2xl font-semibold">GallopIT</h1>
              <p className="text-sm text-ink-2">Controlo das boxes da cavalariça</p>
            </div>
          </div>

          <form onSubmit={handleLogin} className={`${card} p-6 space-y-5`} noValidate>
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

            <button type="submit" className={`${btnPrimary} w-full h-12`}>
              Entrar
            </button>
          </form>

          <p className="text-center text-xs text-ink-3">GallopIT v1.0</p>
        </div>
      </div>
    );
  }

  // ==============================================================================
  // PAINEL
  // ==============================================================================
  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col pb-24 sm:pb-12">
      {/* Cabeçalho */}
      <header className="sticky top-0 z-30 bg-canvas/90 backdrop-blur-md border-b border-line">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Brand />
            <div className="min-w-0">
              <h1 className="text-base font-semibold leading-tight">GallopIT</h1>
              <button
                onClick={openSettings}
                className="text-xs text-ink-3 hover:text-ink font-mono truncate max-w-[7rem] sm:max-w-none block text-left"
                title="Alterar cliente e armário"
              >
                {clientId} / {machineId}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <div
              className={`flex items-center gap-2 px-2 sm:px-3 text-sm font-medium ${connection.text}`}
              role="status"
              aria-live="polite"
            >
              <span className={`w-2 h-2 rounded-full ${connection.dot}`} aria-hidden="true" />
              <span className="hidden sm:inline">{connection.label}</span>
              <span className="sm:hidden sr-only">{connection.label}</span>
              {lastPingLatency !== null && isOnline && (
                <span className="hidden sm:inline font-mono text-xs text-ink-3">{lastPingLatency} ms</span>
              )}
            </div>

            <button
              onClick={handleSendPing}
              disabled={!isOnline}
              className={`${iconBtn} inline-flex`}
              aria-label="Testar ligação (ping)"
              title="Testar ligação (ping)"
            >
              <Zap className="w-[18px] h-[18px]" />
            </button>
            <button
              onClick={handleRefreshState}
              disabled={!isOnline}
              className={`${iconBtn} inline-flex`}
              aria-label="Atualizar estado do armário"
              title="Atualizar estado do armário"
            >
              <RefreshCw className="w-[18px] h-[18px]" />
            </button>
            <button onClick={openSettings} className={`${iconBtn} inline-flex`} aria-label="Definições" title="Definições">
              <Settings className="w-[18px] h-[18px]" />
            </button>
            <button
              onClick={handleLogout}
              className={`${iconBtn} hidden sm:inline-flex`}
              aria-label="Terminar sessão"
              title="Terminar sessão"
            >
              <LogOut className="w-[18px] h-[18px]" />
            </button>
          </div>
        </div>

        {/* Abas (tablet e desktop) */}
        <nav className="hidden sm:block max-w-4xl mx-auto px-6" aria-label="Secções">
          <div className="flex gap-6" role="tablist">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`h-11 -mb-px border-b-2 text-sm font-medium transition-colors duration-150 ${
                    active ? 'border-primary text-ink' : 'border-transparent text-ink-3 hover:text-ink'
                  }`}
                >
                  {tab.label}
                  {tab.id === 'logs' && logs.length > 0 && (
                    <span className="ml-1.5 font-mono text-xs text-ink-3">{logs.length}</span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      <main className="max-w-4xl mx-auto w-full px-4 sm:px-6 pt-6 sm:pt-8 space-y-6 flex-1">
        {!isOnline && (
          <div className="flex items-start gap-3 p-4 rounded-2xl bg-subtle text-sm text-ink-2" role="status">
            <AlertCircle className="w-5 h-5 shrink-0 text-ink-3" aria-hidden="true" />
            <p>
              {statusConexao === 'connecting'
                ? 'A ligar ao servidor. Os comandos ficam disponíveis assim que a ligação estiver ativa.'
                : 'Sem ligação ao servidor. Os comandos estão desativados até a ligação voltar.'}
            </p>
          </div>
        )}

        {/* ============================== BAIAS ============================== */}
        {activeTab === 'boxes' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold">Baias</h2>
                <p className="text-sm text-ink-2 mt-1">
                  {abertas === 0
                    ? 'Todas as boxes estão armadas.'
                    : `${abertas} ${abertas === 1 ? 'box aberta' : 'boxes abertas'}, ${4 - abertas} ${
                        4 - abertas === 1 ? 'armada' : 'armadas'
                      }.`}
                </p>
              </div>
              <div className="grid grid-cols-2 sm:flex gap-2">
                <button
                  onClick={handleArmarTodas}
                  disabled={!isOnline}
                  className={`${btnSecondary} h-11 px-4`}
                >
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
                  className={`${btnBase} h-11 px-4 border ${
                    confirmOpenAll
                      ? 'bg-accent text-white border-accent'
                      : 'bg-surface text-ink border-line-strong hover:bg-subtle'
                  }`}
                  aria-live="polite"
                >
                  <Unlock className="w-4 h-4" aria-hidden="true" />
                  {confirmOpenAll ? 'Confirmar' : 'Abrir todas'}
                </button>
              </div>
            </div>

            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              {boxes.map((box) => {
                const isAberta = box.status === 'ABERTA';
                const isPulsando = box.pulseCountdown > 0 || box.rele_ativo;

                return (
                  <li
                    key={box.id}
                    className={`${card} p-5 flex flex-col gap-5 ${isAberta ? 'border-accent/40' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-ink-3">Box {box.id}</p>
                        <h3 className="text-lg font-semibold truncate">{box.nome}</h3>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full text-xs font-medium shrink-0 ${
                          isAberta ? 'bg-accent-soft text-accent-ink' : 'bg-primary-soft text-primary-ink'
                        }`}
                      >
                        {isAberta ? (
                          <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        {isAberta ? 'Aberta' : 'Armada'}
                      </span>
                    </div>

                    {isPulsando ? (
                      <div className="space-y-2" role="status" aria-live="polite">
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-accent-ink font-medium">A abrir o trinco…</span>
                          <span className="tabular-nums text-ink-2">{box.pulseCountdown} s</span>
                        </div>
                        <div className="h-1 rounded-full bg-subtle overflow-hidden">
                          <div key={`pulse-${box.id}`} className="h-full bg-accent pulse-bar" />
                        </div>
                      </div>
                    ) : (
                      <p className="flex items-center gap-2 text-sm text-ink-2">
                        <Clock className="w-4 h-4 text-ink-3" aria-hidden="true" />
                        Agendada para as <span className="font-mono text-ink">{box.agendaHora}</span>
                      </p>
                    )}

                    {isAberta ? (
                      <button
                        onClick={() => handleArmarBox(box.id)}
                        disabled={!isOnline || isPulsando}
                        className={`${btnSecondary} h-12 w-full`}
                        aria-label={`Armar box ${box.id}, ${box.nome}`}
                      >
                        <Lock className="w-4 h-4" aria-hidden="true" />
                        Armar
                      </button>
                    ) : (
                      <button
                        onClick={() => handleAbrirBox(box.id)}
                        disabled={!isOnline || isPulsando}
                        className={`${btnPrimary} h-12 w-full`}
                        aria-label={`Abrir box ${box.id}, ${box.nome}`}
                      >
                        <Unlock className="w-4 h-4" aria-hidden="true" />
                        Abrir
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>

            <p className="text-xs text-ink-3">Cada abertura ativa a fechadura durante 4 segundos.</p>
          </div>
        )}

        {/* ============================ PROGRAMAÇÃO ============================ */}
        {activeTab === 'modes' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-semibold">Programação</h2>
              <p className="text-sm text-ink-2 mt-1">Escolhe como o armário abre as boxes sem intervenção.</p>
            </div>

            <div className="grid grid-cols-2 p-1 rounded-xl bg-subtle" role="radiogroup" aria-label="Modo de operação">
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
                    className={`h-11 rounded-lg text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors duration-150 ${
                      active ? 'bg-surface text-ink shadow-sm' : 'text-ink-2 hover:text-ink'
                    }`}
                  >
                    {m.icon}
                    {m.label}
                  </button>
                );
              })}
            </div>

            {modoOperacao === 'DELAY' && (
              <section className={`${card} p-5 sm:p-6 space-y-6`}>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-base font-semibold">Sequência temporizada</h3>
                    <p className="text-sm text-ink-2 mt-1">
                      Abre a box 1 de imediato e as seguintes, uma a uma, com o intervalo escolhido.
                    </p>
                  </div>
                  {sequenceRunning && (
                    <span className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full bg-primary-soft text-primary-ink text-xs font-medium shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary" aria-hidden="true" />
                      Em curso
                    </span>
                  )}
                </div>

                <fieldset className="space-y-3">
                  <legend className={label}>Intervalo entre boxes</legend>
                  <div className="flex flex-wrap gap-2">
                    {[5, 10, 15, 30, 60].map((min) => {
                      const active = intervaloMinutos === min;
                      return (
                        <button
                          key={min}
                          onClick={() => handleSaveDelayInterval(min)}
                          aria-pressed={active}
                          className={`h-11 min-w-[4.5rem] px-3 rounded-xl text-sm font-medium border transition-colors duration-150 ${
                            active
                              ? 'bg-primary text-on-primary border-primary'
                              : 'bg-surface text-ink border-line-strong hover:bg-subtle'
                          }`}
                        >
                          {min} min
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-end gap-2 pt-1">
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
                    <button
                      onClick={() => handleSaveDelayInterval()}
                      disabled={!isOnline}
                      className={`${btnSecondary} h-11 px-4`}
                    >
                      Guardar
                    </button>
                  </div>
                </fieldset>

                <div className="pt-5 border-t border-line grid grid-cols-2 gap-2">
                  <button onClick={handleStartSequence} disabled={!isOnline} className={`${btnPrimary} h-12`}>
                    <Play className="w-4 h-4" aria-hidden="true" />
                    Iniciar
                  </button>
                  <button
                    onClick={handleStopSequence}
                    disabled={!isOnline}
                    className={`${btnSecondary} h-12 text-danger`}
                  >
                    <Square className="w-4 h-4" aria-hidden="true" />
                    Parar
                  </button>
                </div>
              </section>
            )}

            {modoOperacao === 'AGENDA' && (
              <section className={`${card} p-5 sm:p-6 space-y-4`}>
                <div>
                  <h3 className="text-base font-semibold">Agenda diária</h3>
                  <p className="text-sm text-ink-2 mt-1">
                    Cada box abre todos os dias à hora definida (hora sincronizada por NTP).
                  </p>
                </div>

                <ul className="divide-y divide-line">
                  {boxes.map((box) => (
                    <li key={box.id} className="py-4 first:pt-2 last:pb-0 flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-ink-3">Box {box.id}</p>
                        <label htmlFor={`hora-${box.id}`} className="text-sm font-medium truncate block">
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
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold">Consola</h2>
                <p className="text-sm text-ink-2 mt-1">Mensagens MQTT trocadas com o armário.</p>
              </div>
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
            </div>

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
                    className={`h-9 px-3 rounded-full text-sm whitespace-nowrap transition-colors duration-150 ${
                      active ? 'bg-ink text-canvas font-medium' : 'text-ink-2 hover:bg-subtle'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>

            <div className={`${card} h-[60vh] sm:h-[28rem] overflow-y-auto`}>
              {filteredLogs.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center px-6 gap-1">
                  <Terminal className="w-6 h-6 text-ink-3 mb-2" aria-hidden="true" />
                  <p className="text-sm text-ink-2">Ainda não há mensagens.</p>
                  <p className="text-xs text-ink-3">Faz um ping ou envia um comando para ver tráfego aqui.</p>
                </div>
              ) : (
                <ol className="divide-y divide-line font-mono text-xs">
                  {filteredLogs.map((log) => {
                    const meta =
                      log.type === 'sent'
                        ? { tag: 'ENV', cls: 'text-primary-ink' }
                        : log.type === 'received'
                        ? { tag: 'REC', cls: 'text-ink-2' }
                        : log.type === 'err'
                        ? { tag: 'ERR', cls: 'text-danger' }
                        : { tag: 'SIS', cls: 'text-ink-3' };
                    return (
                      <li key={log.id} className="flex items-start gap-3 px-4 py-2.5 leading-relaxed">
                        <span className="text-ink-3 shrink-0 tabular-nums">{log.timestamp}</span>
                        <span className={`shrink-0 font-medium ${meta.cls}`}>{meta.tag}</span>
                        <span className={`break-all flex-1 ${log.type === 'err' ? 'text-danger' : 'text-ink'}`}>
                          {log.text}
                        </span>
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
            <div>
              <h2 className="text-xl font-semibold">Simulador</h2>
              <p className="text-sm text-ink-2 mt-1">
                Responde como o ESP32 real, para testar a app sem a placa ligada.
              </p>
            </div>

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
                <div key={a.title} className="flex items-center gap-4 p-4 sm:p-5">
                  <div className="w-10 h-10 rounded-xl bg-subtle text-ink-2 flex items-center justify-center shrink-0">
                    {a.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">{a.title}</p>
                    <p className="text-xs text-ink-3">{a.desc}</p>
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
        className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-surface/95 backdrop-blur-md border-t border-line pb-[env(safe-area-inset-bottom)]"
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
                className={`h-16 flex flex-col items-center justify-center gap-1 text-xs transition-colors duration-150 touch-manipulation ${
                  active ? 'text-primary-ink font-medium' : 'text-ink-3'
                }`}
              >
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
          className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowSettingsModal(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-title"
            className="w-full sm:max-w-md bg-surface rounded-t-2xl sm:rounded-2xl p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 id="settings-title" className="text-lg font-semibold">
                Definições
              </h2>
              <button onClick={() => setShowSettingsModal(false)} className={`${iconBtn} inline-flex -mr-2`} aria-label="Fechar">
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

              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setShowSettingsModal(false)} className={`${btnSecondary} h-12`}>
                  Cancelar
                </button>
                <button type="submit" className={`${btnPrimary} h-12`}>
                  Aplicar
                </button>
              </div>
            </form>

            <div className="pt-5 border-t border-line">
              <button onClick={handleLogout} className={`${btnBase} h-11 w-full text-danger hover:bg-danger-soft`}>
                <LogOut className="w-4 h-4" aria-hidden="true" />
                Terminar sessão
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
