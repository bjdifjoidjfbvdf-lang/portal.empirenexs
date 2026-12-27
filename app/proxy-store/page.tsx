'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  ShieldCheck,
  Zap,
  Globe,
  Wallet,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  RefreshCw,
  LogOut,
  Clock,
  Server,
  PlusCircle,
  Building2,
  Lock,
  User,
  Mail,
  Phone,
  Eye,
  EyeOff,
  Download,
  Youtube,
  Share2,
  Sparkles,
  Monitor,
  CalendarClock,
  X,
  Minus,
  Plus,
  MessageCircle,
  Activity,
  AlertTriangle,
} from 'lucide-react';
import { ClientProxyRecord, ProxyDepositRequest, PaymentAccountsConfig, DEFAULT_PAYMENT_ACCOUNTS } from '@/types';

const SUPPORT_WHATSAPP_RAW = '923095055785';
const SUPPORT_WHATSAPP_DISPLAY = '+92 309 5055785';

interface ClientUser {
  id: string;
  name: string;
  email: string;
  whatsapp?: string;
  walletBalance: number;
  status: 'ACTIVE' | 'BLOCKED';
}

const RATES: Record<number, number> = {
  7: 0.50,
  14: 1.00,
  28: 2.00,
};

const COUNTRIES = [
  { code: 'US', name: 'United States', flag: '🇺🇸' },
  { code: 'GB', name: 'United Kingdom', flag: '🇬🇧' },
  { code: 'CA', name: 'Canada', flag: '🇨🇦' },
  { code: 'DE', name: 'Germany', flag: '🇩🇪' },
  { code: 'NL', name: 'Netherlands', flag: '🇳🇱' },
  { code: 'FR', name: 'France', flag: '🇫🇷' },
  { code: 'ES', name: 'Spain', flag: '🇪🇸' },
  { code: 'PL', name: 'Poland', flag: '🇵🇱' },
  { code: 'AU', name: 'Australia', flag: '🇦🇺' },
];

export default function ProxyStorePage() {
  // Auth state
  const [client, setClient] = useState<ClientUser | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '', whatsapp: '' });
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authSuccessMsg, setAuthSuccessMsg] = useState('');
  const [forgotStep, setForgotStep] = useState<'email' | 'otp'>('email');
  const [forgotOtp, setForgotOtp] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const authCardRef = useRef<HTMLDivElement | null>(null);

  // Store state
  const [activeTab, setActiveTab] = useState<'buy' | 'proxies' | 'deposits'>('buy');
  const [selectedCountry, setSelectedCountry] = useState('GB');
  const [selectedPeriod, setSelectedPeriod] = useState<number>(7);
  const [selectedProtocol, setSelectedProtocol] = useState<'http' | 'socks'>('http');
  const [quantity, setQuantity] = useState<number>(1);
  const [buying, setBuying] = useState(false);
  const [buySuccessProxies, setBuySuccessProxies] = useState<ClientProxyRecord[]>([]);
  const [buyError, setBuyError] = useState('');

  // Proxies & Deposits
  const [proxies, setProxies] = useState<ClientProxyRecord[]>([]);
  const [deposits, setDeposits] = useState<ProxyDepositRequest[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  // Renew Modal State
  const [renewTarget, setRenewTarget] = useState<ClientProxyRecord | null>(null);
  const [renewPeriod, setRenewPeriod] = useState<number>(7);
  const [renewing, setRenewing] = useState(false);
  const [renewError, setRenewError] = useState('');

  // Live Check & Issue Report State
  const [checkingProxyId, setCheckingProxyId] = useState<string | null>(null);
  const [checkResults, setCheckResults] = useState<
    Record<string, { online: boolean; pingMs: number | null; error?: string; checkedAt: string }>
  >({});
  const [issueTarget, setIssueTarget] = useState<ClientProxyRecord | null>(null);
  const [issueText, setIssueText] = useState('');
  const [issueError, setIssueError] = useState('');

  // Deposit Modal State
  const [showDepositModal, setShowDepositModal] = useState(false);
  const [depositAmountUsd, setDepositAmountUsd] = useState('5');
  const [depositMethod, setDepositMethod] = useState<'EASYPAISA' | 'JAZZCASH' | 'BANK_TRANSFER' | 'USDT'>('EASYPAISA');
  const [depositTid, setDepositTid] = useState('');
  const [depositNotes, setDepositNotes] = useState('');
  const [depositLoading, setDepositLoading] = useState(false);
  const [depositSuccessMsg, setDepositSuccessMsg] = useState('');
  const [depositErrorMsg, setDepositErrorMsg] = useState('');
  const [lastSubmittedDeposit, setLastSubmittedDeposit] = useState<{
    amountUsd: number;
    amountPkr: number;
    method: string;
    tid: string;
  } | null>(null);

  // Payment Accounts & Stock
  const [paymentAccounts, setPaymentAccounts] = useState<PaymentAccountsConfig>(DEFAULT_PAYMENT_ACCOUNTS);
  const [stockCounts, setStockCounts] = useState<Record<string, number | null>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showPassMap, setShowPassMap] = useState<Record<string, boolean>>({});

  // 1. Initialize from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('empirenexs_proxy_client');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setClient(parsed);
        refreshClient(parsed.id, parsed.email);
      } catch (e) {
        console.error(e);
      }
    }
    fetchStockAndAccounts();
  }, []);

  // 2. Fetch proxies & deposits whenever client changes
  useEffect(() => {
    if (client) {
      fetchClientData();
    }
  }, [client?.id]);

  const fetchStockAndAccounts = async () => {
    try {
      const res = await fetch('/api/client-proxy?action=stock');
      const data = await res.json();
      if (data.success && Array.isArray(data.stock)) {
        const countMap: Record<string, number | null> = {};
        data.stock.forEach((item: any) => {
          countMap[item.code] = typeof item.count === 'number' ? item.count : null;
        });
        setStockCounts(countMap);
        const firstInStock = COUNTRIES.find((c) => {
          const val = countMap[c.code];
          return typeof val === 'number' && val > 0;
        });
        if (firstInStock) {
          setSelectedCountry((prev) => {
            const prevCount = countMap[prev];
            if (typeof prevCount === 'number' && prevCount > 0) return prev;
            return firstInStock.code;
          });
        }
      }
      const accRes = await fetch('/api/client-deposits');
      const accData = await accRes.json();
      if (accData.success && accData.paymentAccounts) {
        setPaymentAccounts(accData.paymentAccounts);
      }
    } catch (e) {
      console.warn('Failed to fetch stock/accounts:', e);
    }
  };

  const refreshClient = async (clientId: string, clientEmail?: string) => {
    try {
      const res = await fetch('/api/client-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'me', clientId, clientEmail }),
      });
      const data = await res.json();
      if (data.success && data.client) {
        setClient(data.client);
        localStorage.setItem('empirenexs_proxy_client', JSON.stringify(data.client));
      }
    } catch (e) {
      console.warn('Refresh client failed:', e);
    }
  };

  const fetchClientData = async () => {
    if (!client) return;
    setLoadingData(true);
    try {
      const [proxyRes, depRes] = await Promise.all([
        fetch(`/api/client-proxy?clientId=${client.id}`),
        fetch(`/api/client-deposits?clientId=${client.id}`),
      ]);
      const proxyData = await proxyRes.json();
      const depData = await depRes.json();

      if (proxyData.success && proxyData.proxies) {
        setProxies(proxyData.proxies);
      }
      if (depData.success && depData.deposits) {
        setDeposits(depData.deposits);
      }
      if (depData.paymentAccounts) {
        setPaymentAccounts(depData.paymentAccounts);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingData(false);
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError('');

    try {
      const res = await fetch('/api/client-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: authMode,
          ...authForm,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setAuthError(data.error || 'Authentication failed');
        return;
      }

      setClient(data.client);
      localStorage.setItem('empirenexs_proxy_client', JSON.stringify(data.client));
      setAuthForm({ name: '', email: '', password: '', whatsapp: '' });
      if (authMode === 'register') {
        setShowDepositModal(true);
      }
    } catch (err: any) {
      setAuthError(err.message || 'Connection error');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    setClient(null);
    localStorage.removeItem('empirenexs_proxy_client');
    setProxies([]);
    setDeposits([]);
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(id);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const toggleShowPass = (id: string) => {
    setShowPassMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const scrollToAuth = (mode: 'login' | 'register') => {
    setAuthMode(mode);
    setAuthError('');
    authCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  // Buy Proxy Flow (supports 1 or bulk quantity)
  const handleBuyProxy = async () => {
    if (!client) return;
    const unitRate = RATES[selectedPeriod] || 0.50;
    const safeQty = Math.max(1, Math.min(50, Math.floor(quantity) || 1));
    const totalCost = Number((unitRate * safeQty).toFixed(2));

    if (client.walletBalance < totalCost) {
      setBuyError(`Insufficient wallet balance. You have $${client.walletBalance.toFixed(2)}, but $${totalCost.toFixed(2)} is required for ${safeQty} ${safeQty === 1 ? 'proxy' : 'proxies'}.`);
      setShowDepositModal(true);
      return;
    }

    setBuying(true);
    setBuyError('');
    setBuySuccessProxies([]);

    try {
      const res = await fetch('/api/client-proxy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'buy',
          clientId: client.id,
          clientEmail: client.email,
          country: selectedCountry,
          periodDays: selectedPeriod,
          type: selectedProtocol,
          count: safeQty,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setBuyError(data.error || 'Failed to purchase proxy');
        return;
      }

      const purchasedList: ClientProxyRecord[] = Array.isArray(data.proxies)
        ? data.proxies
        : data.proxy
        ? [data.proxy]
        : [];
      setBuySuccessProxies(purchasedList);
      setClient((prev) => (prev ? { ...prev, walletBalance: data.newBalance } : null));
      const updatedLocal = { ...client, walletBalance: data.newBalance };
      localStorage.setItem('empirenexs_proxy_client', JSON.stringify(updatedLocal));
      fetchClientData();
      fetchStockAndAccounts();
    } catch (err: any) {
      setBuyError(err.message || 'Network error while purchasing proxy');
    } finally {
      setBuying(false);
    }
  };

  // Renew Proxy Flow
  const handleRenewProxy = async () => {
    if (!client || !renewTarget) return;
    const cost = RATES[renewPeriod] || 0.50;

    if (client.walletBalance < cost) {
      setRenewError(`Insufficient balance ($${client.walletBalance.toFixed(2)}). Please deposit at least $${cost.toFixed(2)}.`);
      return;
    }

    setRenewing(true);
    setRenewError('');

    try {
      const res = await fetch('/api/client-proxy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'renew',
          clientId: client.id,
          clientEmail: client.email,
          proxyId: renewTarget.id,
          periodDays: renewPeriod,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setRenewError(data.error || 'Failed to renew proxy');
        return;
      }

      setClient((prev) => (prev ? { ...prev, walletBalance: data.newBalance } : null));
      const updatedLocal = { ...client, walletBalance: data.newBalance };
      localStorage.setItem('empirenexs_proxy_client', JSON.stringify(updatedLocal));
      setRenewTarget(null);
      fetchClientData();
    } catch (err: any) {
      setRenewError(err.message || 'Network error while renewing proxy');
    } finally {
      setRenewing(false);
    }
  };

  // Live Proxy Health Check Flow
  const handleCheckProxy = async (proxy: ClientProxyRecord) => {
    if (!client) return;
    setCheckingProxyId(proxy.id);
    try {
      const res = await fetch('/api/client-proxy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'check',
          clientId: client.id,
          clientEmail: client.email,
          proxyId: proxy.id,
        }),
      });
      const data = await res.json();
      setCheckResults((prev) => ({
        ...prev,
        [proxy.id]: {
          online: Boolean(data.success && data.online),
          pingMs: typeof data.pingMs === 'number' ? data.pingMs : null,
          error: data.success ? undefined : data.error || 'Check failed',
          checkedAt: data.checkedAt || new Date().toISOString(),
        },
      }));
    } catch (err: any) {
      setCheckResults((prev) => ({
        ...prev,
        [proxy.id]: {
          online: false,
          pingMs: null,
          error: err?.message || 'Network error',
          checkedAt: new Date().toISOString(),
        },
      }));
    } finally {
      setCheckingProxyId(null);
    }
  };

  const buildWhatsAppIssueUrl = (proxy: ClientProxyRecord, description: string) => {
    const check = checkResults[proxy.id];
    const checkSummary = check
      ? check.online
        ? `Online${check.pingMs !== null ? ` (${check.pingMs}ms)` : ''}`
        : `Offline / Not Responding${check.error ? ` (${check.error})` : ''}`
      : 'Not checked yet';

    const lines = [
      'Assalam-o-Alaikum, Proxy Issue Report (proxy.empirenexs.com)',
      client ? `Client: ${client.name} (${client.email})` : null,
      `Proxy6 ID: #${proxy.proxy6Id}`,
      `Proxy: ${proxy.ip}:${proxy.port} (${proxy.country} • ${proxy.type.toUpperCase()})`,
      `Expiry: ${new Date(proxy.expiresAt).toLocaleDateString()}`,
      `Live Status Check: ${checkSummary}`,
      '',
      'Issue Details:',
      description.trim(),
    ].filter((l): l is string => l !== null);
    return `https://wa.me/${SUPPORT_WHATSAPP_RAW}?text=${encodeURIComponent(lines.join('\n'))}`;
  };

  // Submit Deposit Flow
  const handleSubmitDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!client) return;
    const usd = Number(depositAmountUsd);
    if (!usd || usd <= 0) {
      setDepositErrorMsg('Please enter a valid amount.');
      return;
    }
    if (!depositTid.trim()) {
      setDepositErrorMsg('Please enter the Transaction ID / Reference Number.');
      return;
    }

    setDepositLoading(true);
    setDepositErrorMsg('');
    setDepositSuccessMsg('');

    try {
      const pkrAmount = Math.round(usd * (paymentAccounts.usdToPkrRate || 280));
      const res = await fetch('/api/client-deposits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'submitDeposit',
          clientId: client.id,
          amountUsd: usd,
          amountPkr: pkrAmount,
          method: depositMethod,
          transactionId: depositTid.trim(),
          notes: depositNotes.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setDepositErrorMsg(data.error || 'Failed to submit deposit.');
        return;
      }

      setDepositSuccessMsg(data.message || 'Deposit submitted! Please share your payment screenshot on WhatsApp for fast approval.');
      setLastSubmittedDeposit({
        amountUsd: usd,
        amountPkr: pkrAmount,
        method: depositMethod,
        tid: depositTid.trim(),
      });
      setDepositTid('');
      setDepositNotes('');
      fetchClientData();
    } catch (err: any) {
      setDepositErrorMsg(err.message || 'Connection error.');
    } finally {
      setDepositLoading(false);
    }
  };

  const buildWhatsAppReceiptUrl = (opts?: {
    amountUsd?: number;
    amountPkr?: number;
    method?: string;
    tid?: string;
  }) => {
    const lines = [
      'Assalam-o-Alaikum, I want to verify my EmpireNexs Proxy Store wallet deposit.',
      client ? `Name: ${client.name} (${client.email})` : '',
      opts?.amountUsd ? `Amount: $${opts.amountUsd.toFixed(2)} USD (Rs ${(opts.amountPkr || 0).toLocaleString()} PKR)` : '',
      opts?.method ? `Method: ${opts.method}` : '',
      opts?.tid ? `TID / Ref: ${opts.tid}` : '',
      'Sending payment receipt screenshot below:',
    ].filter(Boolean);
    return `https://wa.me/${SUPPORT_WHATSAPP_RAW}?text=${encodeURIComponent(lines.join('\n'))}`;
  };

  const exportProxies = () => {
    if (proxies.length === 0) return;
    const lines = proxies.map((p) => `${p.ip}:${p.port}:${p.user}:${p.pass}`);
    const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `empirenexs_proxies_${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const currentRatePkr = paymentAccounts.usdToPkrRate || 295;
  const calculatedPkr = Math.round((Number(depositAmountUsd) || 0) * currentRatePkr);
  const activeProxiesCount = proxies.filter(
    (p) => p.status !== 'EXPIRED' && new Date(p.expiresAt).getTime() >= Date.now()
  ).length;
  const selectedStockCount = stockCounts[selectedCountry];
  const unitOrderCost = RATES[selectedPeriod] || 0.50;
  const safeQuantity = Math.max(1, Math.min(50, Math.floor(quantity) || 1));
  const totalOrderCost = Number((unitOrderCost * safeQuantity).toFixed(2));
  const exceedsStock = typeof selectedStockCount === 'number' && selectedStockCount > 0 && safeQuantity > selectedStockCount;

  return (
    <div className="min-h-screen bg-[#070a10] text-slate-100 flex flex-col font-sans selection:bg-[#c4f042] selection:text-slate-950 relative overflow-x-hidden">
      {/* Subtle Ambient Background Glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute -top-40 left-1/4 w-[520px] h-[520px] rounded-full bg-[#c4f042]/[0.06] blur-[130px]" />
        <div className="absolute bottom-0 right-1/5 w-[440px] h-[440px] rounded-full bg-emerald-500/[0.05] blur-[130px]" />
      </div>

      {/* Top Status Strip */}
      <div className="relative z-20 bg-slate-950/90 border-b border-slate-800/80 px-4 lg:px-8 py-2 text-[11px] flex items-center justify-between text-slate-400">
        <div className="flex items-center gap-2">
          <span className="flex h-2 w-2 rounded-full bg-[#c4f042] animate-pulse" />
          <span className="font-semibold text-slate-200">EmpireNexs Proxy Cloud</span>
          <span className="hidden sm:inline text-slate-600">•</span>
          <span className="hidden sm:inline text-slate-400">
            Best for <span className="text-[#c4f042] font-medium">YouTube Automation</span> &amp; <span className="text-emerald-400 font-medium">Social Media Accounts</span>
          </span>
        </div>
        <div className="flex items-center gap-3 text-slate-400 font-medium">
          <span>7d <strong className="text-slate-200">$0.50</strong></span>
          <span className="text-slate-700">·</span>
          <span>14d <strong className="text-slate-200">$1.00</strong></span>
          <span className="text-slate-700">·</span>
          <span>28d <strong className="text-[#c4f042]">$2.00</strong></span>
        </div>
      </div>

      {/* Sticky Glass Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/70 bg-[#0b0f17]/80 backdrop-blur-xl px-4 lg:px-8 py-3.5">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#c4f042] to-emerald-400 flex items-center justify-center text-slate-950 font-black text-lg shadow-lg shadow-[#c4f042]/20">
              E
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold tracking-tight text-white text-base sm:text-lg">EmpireNexs</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#c4f042]/10 text-[#c4f042] border border-[#c4f042]/25 font-bold uppercase tracking-wider">
                  IPv4 Vault
                </span>
              </div>
              <p className="text-[11px] text-slate-400 leading-none mt-0.5">proxy.empirenexs.com</p>
            </div>
          </div>

          {client ? (
            <div className="flex items-center gap-2.5 sm:gap-3">
              {/* Wallet Pill */}
              <div className="flex items-center bg-slate-900/90 border border-slate-700/80 rounded-2xl p-1 pl-3 shadow-inner">
                <div className="flex items-center gap-2 mr-2.5 sm:mr-3">
                  <Wallet className="w-4 h-4 text-[#c4f042]" />
                  <div className="text-left leading-tight">
                    <div className="text-[9px] uppercase font-bold text-slate-400 tracking-wider">Balance</div>
                    <div className="text-xs sm:text-sm font-extrabold text-[#c4f042] font-mono">
                      ${client.walletBalance.toFixed(2)}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => setShowDepositModal(true)}
                  className="px-3 py-1.5 bg-[#c4f042] hover:bg-[#d2f763] text-slate-950 text-xs font-extrabold rounded-xl transition-all shadow-sm flex items-center gap-1.5"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Add Funds</span>
                </button>
              </div>

              {/* Client Profile Pill */}
              <div className="hidden md:flex items-center gap-2 bg-slate-900/70 border border-slate-800 rounded-2xl px-3 py-1.5">
                <div className="w-6 h-6 rounded-full bg-[#c4f042]/15 border border-[#c4f042]/30 flex items-center justify-center text-xs font-bold text-[#c4f042]">
                  {client.name.charAt(0).toUpperCase()}
                </div>
                <span className="text-xs font-semibold text-slate-200 max-w-[120px] truncate">{client.name}</span>
              </div>

              <button
                onClick={handleLogout}
                title="Log Out"
                className="p-2.5 text-slate-400 hover:text-red-400 bg-slate-900/70 hover:bg-slate-800 border border-slate-800 rounded-xl transition"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={() => scrollToAuth('login')}
                className="px-3.5 py-2 text-xs font-semibold text-slate-300 hover:text-white transition rounded-xl hover:bg-slate-900"
              >
                Sign In
              </button>
              <button
                onClick={() => scrollToAuth('register')}
                className="px-4 py-2 bg-[#c4f042] hover:bg-[#d2f763] text-slate-950 text-xs font-extrabold rounded-xl transition shadow-md shadow-[#c4f042]/15"
              >
                Get Started
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-4 lg:px-8 py-8 lg:py-10 space-y-10">
        {!client ? (
          /* ================================================================
             GUEST VIEW: HERO + AUTH SPLIT + CLEAN USE-CASE SHOWCASE
             ================================================================ */
          <>
            <section className="grid lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              {/* Left Column: Value Prop & Pricing (7 Cols) */}
              <div className="lg:col-span-7 space-y-6">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#c4f042]/10 border border-[#c4f042]/25 text-[#c4f042] text-xs font-bold">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Best for YouTube Automation &amp; Social Media Management</span>
                </div>

                <div className="space-y-3">
                  <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-black text-white tracking-tight leading-[1.12]">
                    Clean Dedicated IPv4 Proxies for{' '}
                    <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#c4f042] to-emerald-400">
                      YouTube Automation &amp; Scale
                    </span>
                  </h1>
                  <p className="text-slate-300/90 text-sm sm:text-base leading-relaxed max-w-xl">
                    100% private single-hand static IPv4 proxies engineered for managing multiple YouTube automation channels, Instagram, TikTok, and anti-detect browser profiles safely with zero IP sharing.
                  </p>
                </div>

                {/* Tasteful Use-Case Chips */}
                <div className="flex flex-wrap gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/90 border border-slate-800 text-xs font-medium text-slate-200">
                    <Youtube className="w-3.5 h-3.5 text-red-400" />
                    YouTube Automation
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/90 border border-slate-800 text-xs font-medium text-slate-200">
                    <Share2 className="w-3.5 h-3.5 text-sky-400" />
                    Social Media Accounts
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/90 border border-slate-800 text-xs font-medium text-slate-200">
                    <Monitor className="w-3.5 h-3.5 text-emerald-400" />
                    AdsPower / Dolphin
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/90 border border-slate-800 text-xs font-medium text-slate-200">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#c4f042]" />
                    In One Hand Guarantee
                  </span>
                </div>

                {/* Sleek 3-Plan Pricing Row */}
                <div className="grid grid-cols-3 gap-3 pt-1">
                  <div className="bg-slate-900/80 border border-slate-800 hover:border-slate-700 rounded-2xl p-4 transition">
                    <div className="text-xs text-slate-400 font-semibold">7 Days</div>
                    <div className="text-2xl sm:text-3xl font-black text-white mt-1 font-mono">$0.50</div>
                    <div className="text-[11px] text-slate-500 mt-1">Static IPv4</div>
                  </div>
                  <div className="bg-slate-900/80 border border-slate-800 hover:border-slate-700 rounded-2xl p-4 transition">
                    <div className="text-xs text-slate-400 font-semibold">14 Days</div>
                    <div className="text-2xl sm:text-3xl font-black text-white mt-1 font-mono">$1.00</div>
                    <div className="text-[11px] text-slate-500 mt-1">Static IPv4</div>
                  </div>
                  <div className="bg-gradient-to-b from-[#c4f042]/15 via-slate-900/90 to-slate-900 border border-[#c4f042]/45 rounded-2xl p-4 relative overflow-hidden shadow-lg shadow-[#c4f042]/5">
                    <div className="absolute top-2 right-2 text-[9px] uppercase tracking-wider bg-[#c4f042] text-slate-950 font-black px-2 py-0.5 rounded-full">
                      Popular
                    </div>
                    <div className="text-xs text-[#c4f042] font-bold">28 Days</div>
                    <div className="text-2xl sm:text-3xl font-black text-[#c4f042] mt-1 font-mono">$2.00</div>
                    <div className="text-[11px] text-slate-400 mt-1">Monthly Value</div>
                  </div>
                </div>
              </div>

              {/* Right Column: Clean Glass Auth Card (5 Cols) */}
              <div
                ref={authCardRef}
                className="lg:col-span-5 bg-[#0e131e]/95 border border-slate-800/90 rounded-3xl p-6 sm:p-7 shadow-2xl relative overflow-hidden"
              >
                <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-[#c4f042]/50 to-transparent" />

                <div className="flex items-center justify-between border-b border-slate-800/80 pb-4 mb-5">
                  <div>
                    <h2 className="text-lg font-extrabold text-white">
                      {authMode === 'login' ? 'Client Sign In' : authMode === 'register' ? 'Create Account' : 'Reset Password'}
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {authMode === 'login'
                        ? 'Access your prepaid wallet & proxies'
                        : authMode === 'register'
                        ? 'Start with Easypaisa, JazzCash or USDT'
                        : 'Verify your Gmail via OTP to set a new password'}
                    </p>
                  </div>
                  <div className="flex bg-slate-950 border border-slate-800 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => { setAuthMode('login'); setAuthError(''); setAuthSuccessMsg(''); }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                        authMode === 'login' ? 'bg-[#c4f042] text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Login
                    </button>
                    <button
                      type="button"
                      onClick={() => { setAuthMode('register'); setAuthError(''); setAuthSuccessMsg(''); }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                        authMode === 'register' ? 'bg-[#c4f042] text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Sign Up
                    </button>
                  </div>
                </div>

                {authSuccessMsg && (
                  <div className="mb-4 p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-400 text-xs flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{authSuccessMsg}</span>
                  </div>
                )}

                {authError && (
                  <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{authError}</span>
                  </div>
                )}

                {authMode === 'forgot' ? (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setAuthLoading(true);
                      setAuthError('');
                      setAuthSuccessMsg('');
                      try {
                        if (forgotStep === 'email') {
                          const res = await fetch('/api/client-auth', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ action: 'sendForgotOtp', email: authForm.email }),
                          });
                          const data = await res.json();
                          if (!res.ok || !data.success) {
                            setAuthError(data.error || 'Could not send OTP.');
                            return;
                          }
                          setAuthSuccessMsg(
                            data.otp
                              ? `${data.message} (Code: ${data.otp})`
                              : data.message || '6-digit OTP sent to your Gmail!'
                          );
                          setForgotStep('otp');
                        } else {
                          const res = await fetch('/api/client-auth', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              action: 'resetPassword',
                              email: authForm.email,
                              otp: forgotOtp,
                              newPassword: forgotNewPassword,
                            }),
                          });
                          const data = await res.json();
                          if (!res.ok || !data.success) {
                            setAuthError(data.error || 'Failed to reset password.');
                            return;
                          }
                          setAuthSuccessMsg(data.message || 'Password updated! Please sign in.');
                          setAuthMode('login');
                          setForgotStep('email');
                          setForgotOtp('');
                          setForgotNewPassword('');
                        }
                      } catch (err: any) {
                        setAuthError(err.message || 'Connection error');
                      } finally {
                        setAuthLoading(false);
                      }
                    }}
                    className="space-y-3.5"
                  >
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">Registered Email Address</label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                        <input
                          type="email"
                          required
                          disabled={forgotStep === 'otp'}
                          value={authForm.email}
                          onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                          placeholder="you@example.com"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#c4f042] transition disabled:opacity-60"
                        />
                      </div>
                    </div>

                    {forgotStep === 'otp' && (
                      <>
                        <div>
                          <label className="block text-xs font-semibold text-slate-300 mb-1">6-Digit OTP Code</label>
                          <input
                            type="text"
                            required
                            value={forgotOtp}
                            onChange={(e) => setForgotOtp(e.target.value)}
                            placeholder="Enter 6-digit OTP"
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white font-mono focus:outline-none focus:border-[#c4f042] transition"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-300 mb-1">New Password</label>
                          <div className="relative">
                            <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                            <input
                              type="password"
                              required
                              value={forgotNewPassword}
                              onChange={(e) => setForgotNewPassword(e.target.value)}
                              placeholder="Enter new password"
                              className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#c4f042] transition"
                            />
                          </div>
                        </div>
                      </>
                    )}

                    <button
                      type="submit"
                      disabled={authLoading}
                      className="w-full py-3 bg-[#c4f042] hover:bg-[#d2f763] disabled:opacity-50 text-slate-950 font-extrabold text-sm rounded-xl transition shadow-lg shadow-[#c4f042]/15 flex items-center justify-center gap-2"
                    >
                      {authLoading && <RefreshCw className="w-4 h-4 animate-spin" />}
                      <span>{forgotStep === 'email' ? 'Send OTP to Gmail' : 'Verify & Update Password'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('login');
                        setForgotStep('email');
                        setAuthError('');
                        setAuthSuccessMsg('');
                      }}
                      className="w-full text-center text-xs text-slate-400 hover:text-white pt-1"
                    >
                      ← Back to Login
                    </button>
                  </form>
                ) : (
                <form onSubmit={handleAuth} className="space-y-3.5">
                  {authMode === 'register' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">Full Name</label>
                      <div className="relative">
                        <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                        <input
                          type="text"
                          required
                          value={authForm.name}
                          onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                          placeholder="e.g. Ali Khan"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#c4f042] transition"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Email Address</label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                      <input
                        type="email"
                        required
                        value={authForm.email}
                        onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                        placeholder="you@example.com"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#c4f042] transition"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Password</label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                      <input
                        type="password"
                        required
                        value={authForm.password}
                        onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                        placeholder="••••••••"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#c4f042] transition"
                      />
                    </div>
                  </div>

                  {authMode === 'register' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">WhatsApp Number (Optional)</label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                        <input
                          type="text"
                          value={authForm.whatsapp}
                          onChange={(e) => setAuthForm({ ...authForm, whatsapp: e.target.value })}
                          placeholder="03001234567"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#c4f042] transition"
                        />
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full py-3 bg-[#c4f042] hover:bg-[#d2f763] disabled:opacity-50 text-slate-950 font-extrabold text-sm rounded-xl transition shadow-lg shadow-[#c4f042]/15 flex items-center justify-center gap-2 mt-2"
                  >
                    {authLoading && <RefreshCw className="w-4 h-4 animate-spin" />}
                    <span>{authMode === 'login' ? 'Sign In to Dashboard' : 'Create Account & Top Up'}</span>
                  </button>

                  {authMode === 'login' && (
                    <div className="text-right pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode('forgot');
                          setForgotStep('email');
                          setAuthError('');
                          setAuthSuccessMsg('');
                        }}
                        className="text-xs font-semibold text-[#c4f042] hover:underline"
                      >
                        Forgot Password?
                      </button>
                    </div>
                  )}
                </form>
                )}

                <div className="mt-4 pt-3.5 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500">
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    Prepaid Wallet Security
                  </span>
                  <span>Instant API Delivery</span>
                </div>
              </div>
            </section>

            {/* Clean 3-Card Bento Highlight Strip */}
            <section className="grid md:grid-cols-3 gap-4">
              <div className="bg-slate-900/50 border border-slate-800/80 rounded-2xl p-5 space-y-2.5 hover:border-slate-700/80 transition">
                <div className="w-9 h-9 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 flex items-center justify-center">
                  <Youtube className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-white">Best for YouTube Automation</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Clean, dedicated single-user IPv4 addresses built to run multiple YouTube Studio channels, uploads, and monetization workflows smoothly without verification triggers.
                </p>
              </div>

              <div className="bg-slate-900/50 border border-slate-800/80 rounded-2xl p-5 space-y-2.5 hover:border-slate-700/80 transition">
                <div className="w-9 h-9 rounded-xl bg-sky-500/10 border border-sky-500/20 text-sky-400 flex items-center justify-center">
                  <Share2 className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-white">Social Media Accounts Management</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Keep Instagram, TikTok, Facebook, and X client accounts isolated on their own private IP with HTTP/HTTPS &amp; SOCKS5 support for anti-detect browsers.
                </p>
              </div>

              <div className="bg-slate-900/50 border border-slate-800/80 rounded-2xl p-5 space-y-2.5 hover:border-slate-700/80 transition">
                <div className="w-9 h-9 rounded-xl bg-[#c4f042]/10 border border-[#c4f042]/20 text-[#c4f042] flex items-center justify-center">
                  <Building2 className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-white">Easy Local Wallet Top-Up</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Add balance seamlessly via <strong className="text-slate-200">JazzCash</strong>, <strong className="text-slate-200">Easypaisa</strong>, <strong className="text-slate-200">Meezan Bank</strong>, or <strong className="text-slate-200">USDT</strong> — deploy fresh IPs in under 2 seconds.
                </p>
              </div>
            </section>

            {/* Compact Live Locations Strip */}
            <section className="bg-slate-900/40 border border-slate-800/70 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Globe className="w-4 h-4 text-[#c4f042] shrink-0" />
                <div>
                  <div className="text-xs font-bold text-white">Global Tier-1 Server Locations</div>
                  <div className="text-[11px] text-slate-400">Live inventory synced directly with our proxy backbone</div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {COUNTRIES.slice(0, 8).map((c) => {
                  const count = stockCounts[c.code];
                  const out = typeof count === 'number' && count <= 0;
                  return (
                    <span
                      key={c.code}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium ${
                        out
                          ? 'bg-slate-950/60 border-slate-800/60 text-slate-500'
                          : 'bg-slate-950 border-slate-800 text-slate-200'
                      }`}
                    >
                      <span>{c.flag}</span>
                      <span>{c.code}</span>
                      <span className={`w-1.5 h-1.5 rounded-full ${out ? 'bg-red-500/70' : 'bg-emerald-400'}`} />
                    </span>
                  );
                })}
              </div>
            </section>
          </>
        ) : (
          /* ================================================================
             AUTHENTICATED CLIENT DASHBOARD
             ================================================================ */
          <div className="space-y-6">
            {/* Compact Workspace Overview Bar */}
            <div className="rounded-3xl border border-slate-800 bg-gradient-to-r from-slate-900/90 via-[#0f1522] to-slate-900/90 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xl">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-[#c4f042]/10 border border-[#c4f042]/25 text-[#c4f042] text-[10px] font-bold uppercase tracking-wider">
                  <Youtube className="w-3 h-3" />
                  <span>YouTube Automation &amp; Social Media Ready</span>
                </div>
                <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                  Welcome back, {client.name.split(' ')[0]}
                </h1>
                <p className="text-xs text-slate-400">
                  Deploy private static IPv4 proxies for your channels &amp; social accounts in 1 click.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="px-4 py-2.5 rounded-2xl bg-slate-950/80 border border-slate-800 text-center">
                  <div className="text-[10px] text-slate-400 font-semibold uppercase">Active IPs</div>
                  <div className="text-lg font-black text-white font-mono">{activeProxiesCount}</div>
                </div>
                <div className="px-4 py-2.5 rounded-2xl bg-slate-950/80 border border-slate-800 text-center">
                  <div className="text-[10px] text-slate-400 font-semibold uppercase">Wallet</div>
                  <div className="text-lg font-black text-[#c4f042] font-mono">${client.walletBalance.toFixed(2)}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    refreshClient(client.id);
                    fetchClientData();
                    fetchStockAndAccounts();
                  }}
                  title="Refresh Wallet & Stock"
                  className="p-3 rounded-2xl bg-slate-950/80 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-white transition"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin text-[#c4f042]' : ''}`} />
                </button>
              </div>
            </div>

            {/* Segmented Tab Switcher */}
            <div className="flex flex-wrap items-center gap-2 p-1.5 rounded-2xl bg-slate-900/90 border border-slate-800 w-fit">
              <button
                onClick={() => setActiveTab('buy')}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold transition ${
                  activeTab === 'buy'
                    ? 'bg-[#c4f042] text-slate-950 shadow-md shadow-[#c4f042]/20'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Buy Dedicated IPv4</span>
              </button>

              <button
                onClick={() => setActiveTab('proxies')}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold transition ${
                  activeTab === 'proxies'
                    ? 'bg-[#c4f042] text-slate-950 shadow-md shadow-[#c4f042]/20'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Server className="w-3.5 h-3.5" />
                <span>My Active Proxies ({proxies.length})</span>
              </button>

              <button
                onClick={() => setActiveTab('deposits')}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold transition ${
                  activeTab === 'deposits'
                    ? 'bg-[#c4f042] text-slate-950 shadow-md shadow-[#c4f042]/20'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Wallet className="w-3.5 h-3.5" />
                <span>Wallet &amp; Deposits ({deposits.length})</span>
              </button>
            </div>

            {/* TAB 1: BUY PROXY */}
            {activeTab === 'buy' && (
              <div className="grid lg:grid-cols-3 gap-6 items-start">
                <div className="lg:col-span-2 space-y-5">
                  {/* Step 1: Select Country */}
                  <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-5 sm:p-6">
                    <div className="flex items-center justify-between mb-3.5">
                      <label className="text-sm font-bold text-white">
                        1. Select Location (Clean Static IPv4)
                      </label>
                      <span className="text-[11px] text-slate-400">Live Provider Stock</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {COUNTRIES.map((c) => {
                        const stock = stockCounts[c.code];
                        const isOutOfStock = typeof stock === 'number' && stock <= 0;
                        const isSelected = selectedCountry === c.code;

                        return (
                          <button
                            key={c.code}
                            type="button"
                            disabled={isOutOfStock}
                            onClick={() => setSelectedCountry(c.code)}
                            className={`p-3.5 rounded-2xl border text-left transition relative flex flex-col justify-between ${
                              isSelected
                                ? 'bg-[#c4f042]/10 border-[#c4f042] text-white shadow-md shadow-[#c4f042]/10'
                                : isOutOfStock
                                ? 'bg-slate-950/40 border-slate-800/40 opacity-40 cursor-not-allowed text-slate-500'
                                : 'bg-slate-950/90 border-slate-800 hover:border-slate-700 text-slate-300'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-xl">{c.flag}</span>
                                <span className="text-xs sm:text-sm font-bold truncate">{c.name}</span>
                              </div>
                              {isSelected && <CheckCircle2 className="w-4 h-4 text-[#c4f042] shrink-0" />}
                            </div>
                            <div className="mt-2.5 text-[11px] font-semibold flex items-center justify-between">
                              <span className="text-slate-500 font-mono">{c.code}</span>
                              {isOutOfStock ? (
                                <span className="text-red-400">Out of Stock</span>
                              ) : typeof stock === 'number' ? (
                                <span className="text-emerald-400">{stock} in stock</span>
                              ) : (
                                <span className="text-emerald-400">In Stock</span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Step 2: Select Period */}
                  <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-5 sm:p-6">
                    <label className="block text-sm font-bold text-white mb-3.5">
                      2. Select Rental Period
                    </label>
                    <div className="grid grid-cols-3 gap-3">
                      {[7, 14, 28].map((days) => {
                        const rate = RATES[days];
                        const isSelected = selectedPeriod === days;
                        return (
                          <button
                            key={days}
                            type="button"
                            onClick={() => setSelectedPeriod(days)}
                            className={`p-4 rounded-2xl border text-center transition relative ${
                              isSelected
                                ? 'bg-[#c4f042]/10 border-[#c4f042] text-white shadow-md shadow-[#c4f042]/10'
                                : 'bg-slate-950/90 border-slate-800 hover:border-slate-700 text-slate-300'
                            }`}
                          >
                            {days === 28 && (
                              <span className="absolute -top-2 right-3 text-[9px] uppercase font-black bg-[#c4f042] text-slate-950 px-2 py-0.5 rounded-full">
                                Best Value
                              </span>
                            )}
                            <div className="text-xs text-slate-400 font-semibold">{days} Days</div>
                            <div className="text-2xl font-black text-[#c4f042] mt-1 font-mono">${rate.toFixed(2)}</div>
                            <div className="text-[10px] text-slate-500 mt-1">100% Dedicated</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Step 3: Protocol */}
                  <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-5 sm:p-6">
                    <label className="block text-sm font-bold text-white mb-3.5">
                      3. Select Protocol
                    </label>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setSelectedProtocol('http')}
                        className={`p-4 rounded-2xl border text-left transition ${
                          selectedProtocol === 'http'
                            ? 'bg-[#c4f042]/10 border-[#c4f042] text-white'
                            : 'bg-slate-950/90 border-slate-800 hover:border-slate-700 text-slate-400'
                        }`}
                      >
                        <div className="font-bold text-sm text-white">HTTP / HTTPS</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">Best for YouTube Studio, AdsPower, Dolphin &amp; Chrome</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedProtocol('socks')}
                        className={`p-4 rounded-2xl border text-left transition ${
                          selectedProtocol === 'socks'
                            ? 'bg-[#c4f042]/10 border-[#c4f042] text-white'
                            : 'bg-slate-950/90 border-slate-800 hover:border-slate-700 text-slate-400'
                        }`}
                      >
                        <div className="font-bold text-sm text-white">SOCKS5</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">Ideal for social automation tools, bots &amp; apps</div>
                      </button>
                    </div>
                  </div>

                  {/* Step 4: Quantity */}
                  <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-5 sm:p-6">
                    <div className="flex items-center justify-between mb-3.5">
                      <label className="text-sm font-bold text-white">
                        4. Select Quantity (Bulk Purchase)
                      </label>
                      {typeof selectedStockCount === 'number' && (
                        <span className="text-[11px] text-slate-400">
                          Available in {selectedCountry}: <strong className="text-emerald-400">{selectedStockCount}</strong>
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {[1, 2, 3, 5, 10].map((num) => (
                          <button
                            key={num}
                            type="button"
                            onClick={() => setQuantity(num)}
                            className={`px-4 py-2 rounded-xl border text-xs font-extrabold transition font-mono ${
                              safeQuantity === num
                                ? 'bg-[#c4f042] text-slate-950 border-[#c4f042] shadow-sm'
                                : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                            }`}
                          >
                            {num} {num === 1 ? 'Proxy' : 'Proxies'}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center bg-slate-950 border border-slate-800 rounded-xl p-1">
                        <button
                          type="button"
                          onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                          className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition"
                          title="Decrease quantity"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <input
                          type="number"
                          min={1}
                          max={50}
                          value={quantity}
                          onChange={(e) => setQuantity(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                          className="w-14 bg-transparent text-center text-sm font-extrabold text-white font-mono focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setQuantity((q) => Math.min(50, q + 1))}
                          className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition"
                          title="Increase quantity"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {exceedsStock && (
                      <p className="mt-3 text-xs text-amber-400">
                        Only {selectedStockCount} proxies are currently in stock for {selectedCountry}. Please lower quantity to {selectedStockCount} or pick another country.
                      </p>
                    )}
                  </div>
                </div>

                {/* Purchase Summary Sidebar */}
                <div className="bg-[#0e131e] border border-slate-800 rounded-3xl p-6 sticky top-24 space-y-5 shadow-2xl">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                      <ShieldCheck className="w-5 h-5 text-[#c4f042]" />
                      <span>Order Summary</span>
                    </h3>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold">
                      In One Hand
                    </span>
                  </div>

                  <div className="space-y-3 text-xs border-y border-slate-800/80 py-4">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Proxy Tier</span>
                      <span className="font-bold text-white">IPv4 Dedicated Private</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Location</span>
                      <span className="font-bold text-[#c4f042]">
                        {COUNTRIES.find((c) => c.code === selectedCountry)?.flag} {selectedCountry}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Duration</span>
                      <span className="font-bold text-white">{selectedPeriod} Days (${unitOrderCost.toFixed(2)} each)</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Protocol</span>
                      <span className="font-bold uppercase text-white">{selectedProtocol}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Quantity</span>
                      <span className="font-bold text-white font-mono">× {safeQuantity} {safeQuantity === 1 ? 'Proxy' : 'Proxies'}</span>
                    </div>
                    <div className="flex justify-between pt-2.5 border-t border-slate-800/80 items-baseline">
                      <span className="text-sm font-bold text-white">Total Price</span>
                      <span className="text-xl font-black text-[#c4f042] font-mono">
                        ${totalOrderCost.toFixed(2)} USD
                      </span>
                    </div>
                  </div>

                  {/* Wallet Check */}
                  <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between text-xs">
                    <div>
                      <div className="text-[11px] text-slate-400">Prepaid Wallet</div>
                      <div className="font-extrabold text-sm text-[#c4f042] font-mono">${client.walletBalance.toFixed(2)}</div>
                    </div>
                    {client.walletBalance < totalOrderCost ? (
                      <span className="px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[10px] font-bold">
                        Top-Up Needed
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-bold">
                        Ready to Deploy
                      </span>
                    )}
                  </div>

                  {buyError && (
                    <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-xs">
                      {buyError}
                    </div>
                  )}

                  {client.walletBalance >= totalOrderCost ? (
                    <button
                      type="button"
                      disabled={buying || exceedsStock}
                      onClick={handleBuyProxy}
                      className="w-full py-3.5 bg-[#c4f042] hover:bg-[#d2f763] disabled:opacity-50 text-slate-950 font-black text-sm rounded-2xl transition shadow-lg shadow-[#c4f042]/20 flex items-center justify-center gap-2"
                    >
                      {buying ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>Activating {safeQuantity} {safeQuantity === 1 ? 'Proxy' : 'Proxies'}...</span>
                        </>
                      ) : (
                        <>
                          <Zap className="w-4 h-4" />
                          <span>Deploy {safeQuantity} {safeQuantity === 1 ? 'Proxy' : 'Proxies'} (${totalOrderCost.toFixed(2)})</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowDepositModal(true)}
                      className="w-full py-3.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black text-sm rounded-2xl transition shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2"
                    >
                      <PlusCircle className="w-4 h-4" />
                      <span>Add Balance (${totalOrderCost.toFixed(2)} Needed)</span>
                    </button>
                  )}

                  {/* Instant Purchased Success List */}
                  {buySuccessProxies.length > 0 && (
                    <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl space-y-3">
                      <div className="flex items-center justify-between gap-2 text-emerald-400 text-xs font-bold">
                        <span className="flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>{buySuccessProxies.length} {buySuccessProxies.length === 1 ? 'Proxy' : 'Proxies'} Activated!</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveTab('proxies')}
                          className="text-[11px] underline text-[#c4f042] hover:text-white"
                        >
                          Open List →
                        </button>
                      </div>

                      <div className="bg-slate-950 rounded-xl border border-slate-800 divide-y divide-slate-800/80 max-h-64 overflow-y-auto">
                        {buySuccessProxies.map((px, idx) => {
                          const line = `${px.ip}:${px.port}:${px.user}:${px.pass}`;
                          return (
                            <div key={px.id} className="px-3 py-2 text-[11px] font-mono flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <span className="text-slate-500 mr-1.5">#{idx + 1}</span>
                                <span className="text-slate-200 break-all">{line}</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleCopy(line, `jb_${px.id}`)}
                                className="p-1 text-slate-400 hover:text-white shrink-0"
                                title="Copy"
                              >
                                {copiedKey === `jb_${px.id}` ? <Check className="w-3.5 h-3.5 text-[#c4f042]" /> : <Copy className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(
                            buySuccessProxies.map((px) => `${px.ip}:${px.port}:${px.user}:${px.pass}`).join('\n'),
                            'just_bought_all'
                          )
                        }
                        className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold rounded-xl transition flex items-center justify-center gap-1.5"
                      >
                        {copiedKey === 'just_bought_all' ? <Check className="w-3.5 h-3.5 text-[#c4f042]" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>
                          {copiedKey === 'just_bought_all'
                            ? 'Copied All Credentials!'
                            : `Copy All (${buySuccessProxies.length} Lines)`}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: MY ACTIVE PROXIES (CLEAN LIST VIEW) */}
            {activeTab === 'proxies' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-white">Your Dedicated IPv4 Proxies ({proxies.length})</h3>
                    <p className="text-xs text-slate-400">List view with 1-click copy for single or bulk credentials</p>
                  </div>
                  {proxies.length > 0 && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(
                            proxies.map((p) => `${p.ip}:${p.port}:${p.user}:${p.pass}`).join('\n'),
                            'copy_all_list'
                          )
                        }
                        className="px-3.5 py-1.5 bg-slate-900 border border-slate-700 hover:border-slate-500 text-xs font-semibold text-slate-200 rounded-xl transition flex items-center gap-1.5"
                      >
                        {copiedKey === 'copy_all_list' ? <Check className="w-3.5 h-3.5 text-[#c4f042]" /> : <Copy className="w-3.5 h-3.5 text-[#c4f042]" />}
                        <span>{copiedKey === 'copy_all_list' ? 'Copied All!' : 'Copy All List'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={exportProxies}
                        className="px-3.5 py-1.5 bg-slate-900 border border-slate-700 hover:border-slate-500 text-xs font-semibold text-slate-200 rounded-xl transition flex items-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5 text-[#c4f042]" />
                        <span>Export .txt</span>
                      </button>
                    </div>
                  )}
                </div>

                {proxies.length === 0 ? (
                  <div className="p-12 text-center bg-slate-900/40 border border-slate-800 rounded-3xl space-y-3">
                    <Server className="w-10 h-10 text-slate-600 mx-auto" />
                    <h4 className="text-sm font-bold text-slate-300">No Proxies Purchased Yet</h4>
                    <p className="text-xs text-slate-500 max-w-sm mx-auto">
                      Deploy dedicated IPv4 proxies for your YouTube channels or social media accounts in seconds.
                    </p>
                    <button
                      onClick={() => setActiveTab('buy')}
                      className="px-4 py-2 bg-[#c4f042] hover:bg-[#d2f763] text-slate-950 font-bold text-xs rounded-xl transition shadow-md"
                    >
                      Deploy First Proxy
                    </button>
                  </div>
                ) : (
                  <div className="bg-slate-900/70 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-800 bg-slate-950/70 text-[11px] uppercase tracking-wider text-slate-400">
                            <th className="py-3 px-4">#</th>
                            <th className="py-3 px-4">Location / Type</th>
                            <th className="py-3 px-4">IP : Port</th>
                            <th className="py-3 px-4">Username</th>
                            <th className="py-3 px-4">Password</th>
                            <th className="py-3 px-4">Status / Expiry</th>
                            <th className="py-3 px-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/70">
                          {proxies.map((p, index) => {
                            const isExpired = p.status === 'EXPIRED' || new Date(p.expiresAt).getTime() < Date.now();
                            const daysLeft = Math.max(0, Math.ceil((new Date(p.expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)));
                            const fullCredentials = `${p.ip}:${p.port}:${p.user}:${p.pass}`;
                            const uriFormat = `${p.type}://${p.user}:${p.pass}@${p.ip}:${p.port}`;

                            return (
                              <tr key={p.id} className="hover:bg-slate-800/35 transition">
                                <td className="py-3 px-4 font-mono text-slate-500 font-semibold">
                                  {index + 1}
                                </td>
                                <td className="py-3 px-4 whitespace-nowrap">
                                  <div className="flex items-center gap-2">
                                    <span className="text-base">{COUNTRIES.find((c) => c.code === p.country)?.flag || '🌐'}</span>
                                    <span className="font-bold text-white">{p.country}</span>
                                    <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                                      {p.type}
                                    </span>
                                  </div>
                                </td>
                                <td className="py-3 px-4 font-mono font-bold text-[#c4f042] whitespace-nowrap">
                                  {p.ip}:{p.port}
                                </td>
                                <td className="py-3 px-4 font-mono text-slate-200 whitespace-nowrap">
                                  {p.user}
                                </td>
                                <td className="py-3 px-4 font-mono text-slate-200 whitespace-nowrap">
                                  <div className="inline-flex items-center gap-2">
                                    <span>{showPassMap[p.id] ? p.pass : '••••••••'}</span>
                                    <button
                                      type="button"
                                      onClick={() => toggleShowPass(p.id)}
                                      className="text-slate-500 hover:text-slate-200"
                                      title="Toggle Password"
                                    >
                                      {showPassMap[p.id] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                    </button>
                                  </div>
                                </td>
                                <td className="py-3 px-4 whitespace-nowrap">
                                  <div className="space-y-1">
                                    {isExpired ? (
                                      <span className="px-2 py-0.5 rounded-full bg-red-500/10 text-red-400 border border-red-500/20 text-[11px] font-bold inline-block">
                                        Expired
                                      </span>
                                    ) : (
                                      <div className="flex flex-col">
                                        <span className="text-emerald-400 font-bold text-[11px]">{daysLeft}d remaining</span>
                                        <span className="text-[10px] text-slate-500 font-mono">
                                          {new Date(p.expiresAt).toLocaleDateString()}
                                        </span>
                                      </div>
                                    )}
                                    {checkResults[p.id] && (
                                      <div
                                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                          checkResults[p.id].online
                                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25'
                                            : 'bg-red-500/10 text-red-400 border-red-500/25'
                                        }`}
                                      >
                                        <span
                                          className={`w-1.5 h-1.5 rounded-full ${
                                            checkResults[p.id].online ? 'bg-emerald-400' : 'bg-red-400'
                                          }`}
                                        />
                                        <span>
                                          {checkResults[p.id].online
                                            ? `Online${checkResults[p.id].pingMs !== null ? ` • ${checkResults[p.id].pingMs}ms` : ''}`
                                            : 'Offline / Dead'}
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                </td>
                                <td className="py-3 px-4 whitespace-nowrap text-right">
                                  <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                                    <button
                                      type="button"
                                      onClick={() => handleCopy(fullCredentials, p.id)}
                                      className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-white text-[11px] font-bold rounded-lg transition inline-flex items-center gap-1"
                                      title="Copy IP:Port:User:Pass"
                                    >
                                      {copiedKey === p.id ? <Check className="w-3 h-3 text-[#c4f042]" /> : <Copy className="w-3 h-3" />}
                                      <span>{copiedKey === p.id ? 'Copied' : 'Copy'}</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleCopy(uriFormat, `${p.id}_uri`)}
                                      className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold rounded-lg transition inline-flex items-center gap-1"
                                      title="Copy Proxy URL"
                                    >
                                      {copiedKey === `${p.id}_uri` ? <Check className="w-3 h-3 text-[#c4f042]" /> : <Copy className="w-3 h-3" />}
                                      <span>{copiedKey === `${p.id}_uri` ? 'URL' : 'URL'}</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={checkingProxyId === p.id}
                                      onClick={() => handleCheckProxy(p)}
                                      className="px-2.5 py-1.5 bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-50 text-sky-300 border border-sky-500/30 text-[11px] font-bold rounded-lg transition inline-flex items-center gap-1"
                                      title="Check live proxy status on server"
                                    >
                                      {checkingProxyId === p.id ? (
                                        <RefreshCw className="w-3 h-3 animate-spin" />
                                      ) : (
                                        <Activity className="w-3 h-3" />
                                      )}
                                      <span>{checkingProxyId === p.id ? 'Checking...' : 'Check Status'}</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setIssueTarget(p);
                                        setIssueText('');
                                        setIssueError('');
                                      }}
                                      className="px-2.5 py-1.5 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-[11px] font-bold rounded-lg transition inline-flex items-center gap-1"
                                      title="Report a problem with this proxy to WhatsApp support"
                                    >
                                      <AlertTriangle className="w-3 h-3" />
                                      <span>Report Issue</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setRenewTarget(p);
                                        setRenewPeriod(7);
                                        setRenewError('');
                                      }}
                                      className="px-2.5 py-1.5 bg-[#c4f042]/15 hover:bg-[#c4f042]/25 text-[#c4f042] border border-[#c4f042]/30 text-[11px] font-bold rounded-lg transition inline-flex items-center gap-1"
                                    >
                                      <CalendarClock className="w-3 h-3" />
                                      <span>Renew</span>
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: WALLET & DEPOSITS */}
            {activeTab === 'deposits' && (
              <div className="space-y-6">
                <div className="grid sm:grid-cols-3 gap-4">
                  <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 space-y-2">
                    <div className="text-xs text-slate-400 font-semibold">Current Wallet Balance</div>
                    <div className="text-3xl font-black text-[#c4f042] font-mono">${client.walletBalance.toFixed(2)} USD</div>
                    <p className="text-[11px] text-slate-500">Instant proxy deduction ready</p>
                  </div>

                  <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 space-y-2">
                    <div className="text-xs text-slate-400 font-semibold">Total Deposits Submitted</div>
                    <div className="text-3xl font-black text-white font-mono">{deposits.length}</div>
                    <p className="text-[11px] text-slate-500">Across all payment methods</p>
                  </div>

                  <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 flex flex-col justify-between">
                    <div>
                      <div className="text-xs text-slate-400 font-semibold">Add Funds</div>
                      <div className="text-xs text-slate-300 mt-1">Easypaisa, JazzCash, Meezan Bank, USDT</div>
                    </div>
                    <div className="mt-3 flex flex-col gap-2">
                      <button
                        onClick={() => {
                          setDepositSuccessMsg('');
                          setLastSubmittedDeposit(null);
                          setShowDepositModal(true);
                        }}
                        className="py-2.5 bg-[#c4f042] hover:bg-[#d2f763] text-slate-950 font-extrabold text-xs rounded-xl transition shadow-md shadow-[#c4f042]/10 flex items-center justify-center gap-2"
                      >
                        <PlusCircle className="w-4 h-4" />
                        <span>Deposit Funds Now</span>
                      </button>
                      <a
                        href={buildWhatsAppReceiptUrl()}
                        target="_blank"
                        rel="noreferrer"
                        className="py-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/25 font-bold text-[11px] rounded-xl transition flex items-center justify-center gap-1.5"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Send Receipt ({SUPPORT_WHATSAPP_DISPLAY})</span>
                      </a>
                    </div>
                  </div>
                </div>

                {/* Deposits History Table */}
                <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-white">Deposit Requests History</h3>
                    <a
                      href={buildWhatsAppReceiptUrl()}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp Receipt Support: {SUPPORT_WHATSAPP_DISPLAY}</span>
                    </a>
                  </div>
                  {deposits.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500">
                      No deposit requests submitted yet.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-800 text-slate-400 font-semibold">
                            <th className="pb-3">Date</th>
                            <th className="pb-3">Amount (USD)</th>
                            <th className="pb-3">Amount (PKR)</th>
                            <th className="pb-3">Method</th>
                            <th className="pb-3">Transaction ID (TID)</th>
                            <th className="pb-3">Status</th>
                            <th className="pb-3 text-right">Receipt</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60">
                          {deposits.map((d) => (
                            <tr key={d.id} className="hover:bg-slate-900/40">
                              <td className="py-3 text-slate-300 font-mono">
                                {new Date(d.createdAt).toLocaleDateString()}
                              </td>
                              <td className="py-3 font-bold text-[#c4f042] font-mono">${d.amountUsd.toFixed(2)}</td>
                              <td className="py-3 text-slate-300">Rs {d.amountPkr.toLocaleString()}</td>
                              <td className="py-3 uppercase font-medium text-slate-300">{d.method}</td>
                              <td className="py-3 font-mono text-slate-400">{d.transactionId}</td>
                              <td className="py-3">
                                {d.status === 'APPROVED' && (
                                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold text-[10px]">
                                    Approved
                                  </span>
                                )}
                                {d.status === 'PENDING' && (
                                  <span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 font-bold text-[10px]">
                                    Pending Review
                                  </span>
                                )}
                                {d.status === 'REJECTED' && (
                                  <span className="px-2 py-0.5 rounded-full bg-red-500/10 text-red-400 border border-red-500/20 font-bold text-[10px]">
                                    Rejected
                                  </span>
                                )}
                              </td>
                              <td className="py-3 text-right">
                                {d.status === 'PENDING' ? (
                                  <a
                                    href={buildWhatsAppReceiptUrl({
                                      amountUsd: d.amountUsd,
                                      amountPkr: d.amountPkr,
                                      method: d.method,
                                      tid: d.transactionId,
                                    })}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 text-[10px] font-bold transition"
                                  >
                                    <MessageCircle className="w-3 h-3" />
                                    <span>Send on WA</span>
                                  </a>
                                ) : (
                                  <span className="text-[11px] text-slate-600">—</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* RENEW PROXY MODAL */}
      {renewTarget && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-5 h-5 text-[#c4f042]" />
                <h3 className="text-base font-bold text-white">Extend / Renew Proxy</h3>
              </div>
              <button
                type="button"
                onClick={() => setRenewTarget(null)}
                className="p-1 text-slate-400 hover:text-white rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800 text-xs space-y-1">
              <div className="text-slate-400">Proxy IP: <strong className="text-white font-mono">{renewTarget.ip}:{renewTarget.port}</strong></div>
              <div className="text-slate-400">Country: <strong className="text-[#c4f042]">{renewTarget.country}</strong></div>
              <div className="text-slate-400">Current Expiry: <strong className="text-slate-200">{new Date(renewTarget.expiresAt).toLocaleDateString()}</strong></div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">Select Extension Period</label>
              <div className="grid grid-cols-3 gap-2.5">
                {[7, 14, 28].map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setRenewPeriod(days)}
                    className={`p-3 rounded-xl border text-center transition ${
                      renewPeriod === days
                        ? 'bg-[#c4f042]/10 border-[#c4f042] text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div className="text-[11px]">{days} Days</div>
                    <div className="text-sm font-black text-[#c4f042] font-mono mt-0.5">${RATES[days].toFixed(2)}</div>
                  </button>
                ))}
              </div>
            </div>

            {renewError && (
              <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-xs">
                {renewError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setRenewTarget(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={renewing}
                onClick={handleRenewProxy}
                className="px-5 py-2.5 rounded-xl bg-[#c4f042] hover:bg-[#d2f763] disabled:opacity-50 text-slate-950 text-xs font-black flex items-center gap-1.5"
              >
                {renewing && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>Renew Now (${(RATES[renewPeriod] || 0.50).toFixed(2)})</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REPORT PROXY ISSUE MODAL (WHATSAPP SUPPORT) */}
      {issueTarget && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-400" />
                <h3 className="text-base font-bold text-white">Report Proxy Issue</h3>
              </div>
              <button
                type="button"
                onClick={() => setIssueTarget(null)}
                className="p-1 text-slate-400 hover:text-white rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800 text-xs space-y-1.5">
              <div className="text-slate-400">
                Proxy ID: <strong className="text-white font-mono">#{issueTarget.proxy6Id}</strong>
              </div>
              <div className="text-slate-400">
                IP &amp; Port: <strong className="text-[#c4f042] font-mono">{issueTarget.ip}:{issueTarget.port}</strong>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-slate-400">
                  Live Check:{' '}
                  {checkResults[issueTarget.id] ? (
                    <strong className={checkResults[issueTarget.id].online ? 'text-emerald-400' : 'text-red-400'}>
                      {checkResults[issueTarget.id].online
                        ? `Online${checkResults[issueTarget.id].pingMs !== null ? ` (${checkResults[issueTarget.id].pingMs}ms)` : ''}`
                        : 'Offline / Dead'}
                    </strong>
                  ) : (
                    <span className="text-slate-500">Not checked yet</span>
                  )}
                </span>
                <button
                  type="button"
                  disabled={checkingProxyId === issueTarget.id}
                  onClick={() => handleCheckProxy(issueTarget)}
                  className="px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/30 text-[10px] font-bold inline-flex items-center gap-1"
                >
                  {checkingProxyId === issueTarget.id ? (
                    <RefreshCw className="w-3 h-3 animate-spin" />
                  ) : (
                    <Activity className="w-3 h-3" />
                  )}
                  <span>{checkingProxyId === issueTarget.id ? 'Checking...' : 'Check Now'}</span>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-300">
                Describe the issue you are facing (WhatsApp par send hoga)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Proxy is not connecting / dead',
                  'Very slow speed / high ping',
                  'Blocked on YouTube / Google',
                  'Auth / password error',
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setIssueText((prev) => (prev.trim() ? `${prev.trim()} — ${preset}` : preset));
                      setIssueError('');
                    }}
                    className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition"
                  >
                    + {preset}
                  </button>
                ))}
              </div>
              <textarea
                rows={4}
                value={issueText}
                onChange={(e) => {
                  setIssueText(e.target.value);
                  setIssueError('');
                }}
                placeholder="Write the exact problem with this proxy (e.g. proxy offline since morning, not working on Chrome/Antidetect, etc.)..."
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-amber-400/60"
              />
            </div>

            {issueError && (
              <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-xs">
                {issueError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIssueTarget(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!issueText.trim()) {
                    setIssueError('Please describe the issue before sending to WhatsApp support.');
                    return;
                  }
                  const url = buildWhatsAppIssueUrl(issueTarget, issueText);
                  window.open(url, '_blank', 'noopener,noreferrer');
                  setIssueTarget(null);
                }}
                className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-md shadow-emerald-500/20"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Send to WhatsApp ({SUPPORT_WHATSAPP_DISPLAY})</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DEPOSIT MODAL */}
      {showDepositModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-xl w-full p-6 lg:p-8 space-y-6 shadow-2xl relative my-8">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Wallet className="w-5 h-5 text-[#c4f042]" />
                  <span>Deposit Funds to Prepaid Wallet</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Deposit via Pakistani Accounts or USDT TRC-20
                </p>
              </div>
              <button
                onClick={() => setShowDepositModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {depositSuccessMsg && (
              <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl text-emerald-300 text-xs space-y-3">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{depositSuccessMsg}</span>
                </div>
                <a
                  href={buildWhatsAppReceiptUrl(lastSubmittedDeposit || undefined)}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-xl transition flex items-center justify-center gap-2 shadow-md shadow-emerald-500/20"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Send Payment Screenshot on WhatsApp ({SUPPORT_WHATSAPP_DISPLAY})</span>
                </a>
              </div>
            )}

            {depositErrorMsg && (
              <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{depositErrorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmitDeposit} className="space-y-4">
              {/* Amount selection */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-2">
                  1. Select Deposit Amount (USD)
                </label>
                <div className="grid grid-cols-4 gap-2 mb-2">
                  {['2', '5', '10', '20'].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setDepositAmountUsd(amt)}
                      className={`py-2 rounded-xl border text-xs font-bold transition ${
                        depositAmountUsd === amt
                          ? 'bg-[#c4f042] text-slate-950 border-[#c4f042]'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      ${amt}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-3 bg-slate-950 p-3 rounded-xl border border-slate-800">
                  <span className="text-xs text-slate-400 font-bold">$ USD:</span>
                  <input
                    type="number"
                    min="1"
                    step="0.5"
                    value={depositAmountUsd}
                    onChange={(e) => setDepositAmountUsd(e.target.value)}
                    className="w-24 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-sm font-bold text-white focus:outline-none focus:border-[#c4f042]"
                  />
                  <span className="text-xs text-slate-400">=</span>
                  <span className="text-sm font-extrabold text-[#c4f042] font-mono">
                    Rs {calculatedPkr.toLocaleString()} PKR
                  </span>
                  <span className="text-[10px] text-slate-500">(Rate: {currentRatePkr} PKR)</span>
                </div>
              </div>

              {/* Payment Method Selection */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-2">
                  2. Choose Payment Method
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'EASYPAISA', name: 'Easypaisa' },
                    { id: 'JAZZCASH', name: 'JazzCash' },
                    { id: 'BANK_TRANSFER', name: 'Meezan Bank' },
                    { id: 'USDT', name: 'USDT (TRC-20)' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setDepositMethod(m.id as any)}
                      className={`p-2.5 rounded-xl border text-center transition ${
                        depositMethod === m.id
                          ? 'bg-[#c4f042]/10 border-[#c4f042] text-white font-bold'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <div className="text-xs">{m.name}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* CEO Account Details to Pay */}
              <div className="bg-slate-950 border border-[#c4f042]/20 rounded-2xl p-4 space-y-2">
                <div className="text-[11px] uppercase tracking-wider text-[#c4f042] font-bold">
                  Send Rs {calculatedPkr.toLocaleString()} to this Account:
                </div>

                {depositMethod === 'EASYPAISA' && (
                  <div className="text-xs space-y-1">
                    <div className="text-slate-400">Account Title: <strong className="text-white">{paymentAccounts.easypaisaTitle}</strong></div>
                    <div className="flex items-center justify-between text-slate-300">
                      <span>Easypaisa Number: <strong className="text-[#c4f042] font-mono text-sm">{paymentAccounts.easypaisaNumber}</strong></span>
                      <button
                        type="button"
                        onClick={() => handleCopy(paymentAccounts.easypaisaNumber, 'easypaisa')}
                        className="p-1 text-slate-400 hover:text-white"
                      >
                        {copiedKey === 'easypaisa' ? <Check className="w-3.5 h-3.5 text-[#c4f042]" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                )}

                {depositMethod === 'JAZZCASH' && (
                  <div className="text-xs space-y-1">
                    <div className="text-slate-400">Account Title: <strong className="text-white">{paymentAccounts.jazzcashTitle}</strong></div>
                    <div className="flex items-center justify-between text-slate-300">
                      <span>JazzCash Number: <strong className="text-[#c4f042] font-mono text-sm">{paymentAccounts.jazzcashNumber}</strong></span>
                      <button
                        type="button"
                        onClick={() => handleCopy(paymentAccounts.jazzcashNumber, 'jazzcash')}
                        className="p-1 text-slate-400 hover:text-white"
                      >
                        {copiedKey === 'jazzcash' ? <Check className="w-3.5 h-3.5 text-[#c4f042]" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                )}

                {depositMethod === 'BANK_TRANSFER' && (
                  <div className="text-xs space-y-1">
                    <div className="text-slate-400">Bank: <strong className="text-white">{paymentAccounts.bankName}</strong></div>
                    <div className="text-slate-400">Title: <strong className="text-white">{paymentAccounts.bankTitle}</strong></div>
                    <div className="flex items-center justify-between text-slate-300">
                      <span>IBAN: <strong className="text-[#c4f042] font-mono">{paymentAccounts.bankIban}</strong></span>
                      <button
                        type="button"
                        onClick={() => handleCopy(paymentAccounts.bankIban, 'bank')}
                        className="p-1 text-slate-400 hover:text-white"
                      >
                        {copiedKey === 'bank' ? <Check className="w-3.5 h-3.5 text-[#c4f042]" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                )}

                {depositMethod === 'USDT' && (
                  <div className="text-xs space-y-1">
                    <div className="text-slate-400">Network: <strong className="text-[#c4f042]">{paymentAccounts.usdtNetwork}</strong></div>
                    <div className="flex items-center justify-between text-slate-300 break-all">
                      <span>Address: <strong className="font-mono text-[#c4f042] text-[11px]">{paymentAccounts.usdtAddress}</strong></span>
                      <button
                        type="button"
                        onClick={() => handleCopy(paymentAccounts.usdtAddress, 'usdt')}
                        className="p-1 text-slate-400 hover:text-white shrink-0 ml-2"
                      >
                        {copiedKey === 'usdt' ? <Check className="w-3.5 h-3.5 text-[#c4f042]" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Proof Submission */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Transaction ID (TID) / Sender Reference *
                  </label>
                  <input
                    type="text"
                    required
                    value={depositTid}
                    onChange={(e) => setDepositTid(e.target.value)}
                    placeholder="e.g. 23891048201 or JazzCash Ref"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#c4f042] font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Sender Notes (Sender Phone or Bank Name)
                  </label>
                  <input
                    type="text"
                    value={depositNotes}
                    onChange={(e) => setDepositNotes(e.target.value)}
                    placeholder="Sent from 0300... or Meezan App"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#c4f042]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={depositLoading}
                className="w-full py-3 bg-[#c4f042] hover:bg-[#d2f763] disabled:opacity-50 text-slate-950 font-extrabold text-xs rounded-xl transition shadow-lg shadow-[#c4f042]/20 flex items-center justify-center gap-2"
              >
                {depositLoading && <RefreshCw className="w-4 h-4 animate-spin" />}
                <span>Submit Deposit Request (Rs {calculatedPkr.toLocaleString()} PKR)</span>
              </button>

              <div className="pt-2 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-400">
                <span>Need fast balance approval? Send your receipt on WhatsApp:</span>
                <a
                  href={buildWhatsAppReceiptUrl({
                    amountUsd: Number(depositAmountUsd) || 0,
                    amountPkr: calculatedPkr,
                    method: depositMethod,
                    tid: depositTid.trim(),
                  })}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 font-bold transition shrink-0"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>{SUPPORT_WHATSAPP_DISPLAY}</span>
                </a>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Floating WhatsApp Support Pill */}
      <a
        href={buildWhatsAppReceiptUrl()}
        target="_blank"
        rel="noreferrer"
        title="Contact & Send Payment Receipt on WhatsApp"
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs shadow-xl shadow-emerald-500/25 transition transform hover:-translate-y-0.5"
      >
        <MessageCircle className="w-4 h-4" />
        <span className="hidden sm:inline">WhatsApp Receipt / Support</span>
        <span className="font-mono">{SUPPORT_WHATSAPP_DISPLAY}</span>
      </a>

      {/* Footer */}
      <footer className="relative z-10 border-t border-slate-900 bg-slate-950/90 py-6 px-4 text-center text-xs text-slate-500">
        <p className="text-slate-400 font-medium">
          © {new Date().getFullYear()} EmpireNexs Proxy Cloud · Best for YouTube Automation &amp; Social Media Accounts Management
        </p>
        <p className="text-[11px] text-slate-600 mt-1 flex flex-wrap items-center justify-center gap-2">
          <span>100% Dedicated IPv4 Private Proxies · Instant Prepaid Wallet Activation</span>
          <span>·</span>
          <a
            href={buildWhatsAppReceiptUrl()}
            target="_blank"
            rel="noreferrer"
            className="text-emerald-400 hover:text-emerald-300 font-semibold inline-flex items-center gap-1"
          >
            <MessageCircle className="w-3 h-3" />
            <span>WhatsApp: {SUPPORT_WHATSAPP_DISPLAY}</span>
          </a>
        </p>
      </footer>
    </div>
  );
}
