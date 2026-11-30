'use client';

import React, { useState, useEffect } from 'react';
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
  ArrowRight,
  Clock,
  Key,
  Server,
  PlusCircle,
  Building2,
  ExternalLink,
  Lock,
  User,
  Mail,
  Phone,
  Eye,
  EyeOff,
  Download,
} from 'lucide-react';
import { ClientProxyRecord, ProxyDepositRequest, PaymentAccountsConfig, DEFAULT_PAYMENT_ACCOUNTS } from '@/types';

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
  { code: 'DE', name: 'Germany', flag: '🇩🇪' },
  { code: 'NL', name: 'Netherlands', flag: '🇳🇱' },
  { code: 'FR', name: 'France', flag: '🇫🇷' },
  { code: 'CA', name: 'Canada', flag: '🇨🇦' },
  { code: 'ES', name: 'Spain', flag: '🇪🇸' },
  { code: 'PL', name: 'Poland', flag: '🇵🇱' },
  { code: 'AU', name: 'Australia', flag: '🇦🇺' },
  { code: 'GB', name: 'United Kingdom', flag: '🇬🇧' },
  { code: 'US', name: 'United States', flag: '🇺🇸' },
];

export default function ProxyStorePage() {
  // Auth state
  const [client, setClient] = useState<ClientUser | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '', whatsapp: '' });
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  // Store state
  const [activeTab, setActiveTab] = useState<'buy' | 'proxies' | 'deposits'>('buy');
  const [selectedCountry, setSelectedCountry] = useState('DE');
  const [selectedPeriod, setSelectedPeriod] = useState<number>(7);
  const [selectedProtocol, setSelectedProtocol] = useState<'http' | 'socks'>('http');
  const [buying, setBuying] = useState(false);
  const [buySuccessProxy, setBuySuccessProxy] = useState<ClientProxyRecord | null>(null);
  const [buyError, setBuyError] = useState('');

  // Proxies & Deposits
  const [proxies, setProxies] = useState<ClientProxyRecord[]>([]);
  const [deposits, setDeposits] = useState<ProxyDepositRequest[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  // Deposit Modal State
  const [showDepositModal, setShowDepositModal] = useState(false);
  const [depositAmountUsd, setDepositAmountUsd] = useState('5');
  const [depositMethod, setDepositMethod] = useState<'EASYPAISA' | 'JAZZCASH' | 'SADAPAY' | 'BANK_TRANSFER' | 'USDT'>('EASYPAISA');
  const [depositTid, setDepositTid] = useState('');
  const [depositNotes, setDepositNotes] = useState('');
  const [depositLoading, setDepositLoading] = useState(false);
  const [depositSuccessMsg, setDepositSuccessMsg] = useState('');
  const [depositErrorMsg, setDepositErrorMsg] = useState('');

  // Payment Accounts & Stock
  const [paymentAccounts, setPaymentAccounts] = useState<PaymentAccountsConfig>(DEFAULT_PAYMENT_ACCOUNTS);
  const [stockCounts, setStockCounts] = useState<Record<string, number>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showPassMap, setShowPassMap] = useState<Record<string, boolean>>({});

  // 1. Initialize from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('empirenexs_proxy_client');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setClient(parsed);
        refreshClient(parsed.id);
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
        const countMap: Record<string, number> = {};
        data.stock.forEach((item: any) => {
          countMap[item.code] = item.count;
        });
        setStockCounts(countMap);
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

  const refreshClient = async (clientId: string) => {
    try {
      const res = await fetch('/api/client-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'me', clientId }),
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

  // Buy Proxy Flow
  const handleBuyProxy = async () => {
    if (!client) return;
    const cost = RATES[selectedPeriod] || 0.50;

    if (client.walletBalance < cost) {
      setBuyError(`Insufficient wallet balance. You have $${client.walletBalance.toFixed(2)}, but $${cost.toFixed(2)} is required.`);
      setShowDepositModal(true);
      return;
    }

    setBuying(true);
    setBuyError('');
    setBuySuccessProxy(null);

    try {
      const res = await fetch('/api/client-proxy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'buy',
          clientId: client.id,
          country: selectedCountry,
          periodDays: selectedPeriod,
          type: selectedProtocol,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setBuyError(data.error || 'Failed to purchase proxy');
        return;
      }

      setBuySuccessProxy(data.proxy);
      setClient((prev) => (prev ? { ...prev, walletBalance: data.newBalance } : null));
      const updatedLocal = { ...client, walletBalance: data.newBalance };
      localStorage.setItem('empirenexs_proxy_client', JSON.stringify(updatedLocal));
      fetchClientData();
    } catch (err: any) {
      setBuyError(err.message || 'Network error while purchasing proxy');
    } finally {
      setBuying(false);
    }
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

      setDepositSuccessMsg(data.message || 'Deposit submitted! Awaiting CEO verification.');
      setDepositTid('');
      setDepositNotes('');
      fetchClientData();
      setTimeout(() => {
        setShowDepositModal(false);
        setDepositSuccessMsg('');
      }, 3000);
    } catch (err: any) {
      setDepositErrorMsg(err.message || 'Connection error.');
    } finally {
      setDepositLoading(false);
    }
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

  const currentRatePkr = paymentAccounts.usdToPkrRate || 280;
  const calculatedPkr = Math.round((Number(depositAmountUsd) || 0) * currentRatePkr);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-lime-400 selection:text-slate-950">
      {/* Top Notification Banner */}
      <div className="bg-gradient-to-r from-emerald-950 via-slate-900 to-lime-950/60 border-b border-lime-500/20 px-4 py-2 text-xs flex items-center justify-between text-slate-300">
        <div className="flex items-center gap-2">
          <span className="flex h-2 w-2 rounded-full bg-lime-400 animate-pulse" />
          <span className="font-semibold text-lime-400">EmpireNexs Proxy Cloud:</span>
          <span>100% Dedicated IPv4 Private Proxies. Individual Use Guaranteed.</span>
        </div>
        <div className="hidden sm:flex items-center gap-4 text-slate-400">
          <span>7 Days: <strong className="text-lime-300">$0.50</strong></span>
          <span>14 Days: <strong className="text-lime-300">$1.00</strong></span>
          <span>28 Days: <strong className="text-lime-300">$2.00</strong></span>
        </div>
      </div>

      {/* Main Header / Navigation */}
      <header className="border-b border-slate-800/80 bg-slate-900/60 backdrop-blur-md sticky top-0 z-30 px-4 lg:px-8 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-lime-400 to-emerald-500 flex items-center justify-center text-slate-950 font-black text-lg shadow-lg shadow-lime-500/20">
            P
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold tracking-tight text-white text-base">EmpireNexs</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-lime-500/10 text-lime-400 border border-lime-500/30 font-medium">
                IPv4 Store
              </span>
            </div>
            <p className="text-[11px] text-slate-400 leading-none">proxy.empirenexs.com</p>
          </div>
        </div>

        {client ? (
          <div className="flex items-center gap-3">
            {/* Wallet Balance Card */}
            <div className="flex items-center bg-slate-800/90 border border-slate-700/80 rounded-xl p-1 pl-3 shadow-inner">
              <div className="flex items-center gap-2 mr-3">
                <Wallet className="w-4 h-4 text-lime-400" />
                <div className="text-left">
                  <div className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">Balance</div>
                  <div className="text-sm font-bold text-lime-300">${client.walletBalance.toFixed(2)}</div>
                </div>
              </div>
              <button
                onClick={() => setShowDepositModal(true)}
                className="px-3 py-1.5 bg-lime-400 hover:bg-lime-300 text-slate-950 text-xs font-bold rounded-lg transition-all shadow-sm flex items-center gap-1.5"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Add Funds</span>
              </button>
            </div>

            {/* User Dropdown / Logout */}
            <div className="hidden sm:flex items-center gap-2 bg-slate-900/80 border border-slate-800 rounded-xl px-3 py-1.5">
              <div className="w-6 h-6 rounded-full bg-slate-700 flex items-center justify-center text-xs font-semibold text-lime-300">
                {client.name.charAt(0).toUpperCase()}
              </div>
              <span className="text-xs font-medium text-slate-300 max-w-[120px] truncate">{client.name}</span>
            </div>

            <button
              onClick={handleLogout}
              title="Log Out"
              className="p-2 text-slate-400 hover:text-red-400 hover:bg-slate-800/80 rounded-xl transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setAuthMode('login');
                window.scrollTo({ top: 300, behavior: 'smooth' });
              }}
              className="px-3.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white transition"
            >
              Sign In
            </button>
            <button
              onClick={() => {
                setAuthMode('register');
                window.scrollTo({ top: 300, behavior: 'smooth' });
              }}
              className="px-4 py-1.5 bg-lime-400 hover:bg-lime-300 text-slate-950 text-xs font-bold rounded-xl transition shadow-md shadow-lime-500/10"
            >
              Create Account
            </button>
          </div>
        )}
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 lg:px-8 py-8 space-y-8">
        {/* Hero Section */}
        <section className="relative overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900/90 to-slate-950 p-6 lg:p-10 shadow-2xl">
          <div className="absolute top-0 right-0 w-96 h-96 bg-lime-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-lime-400/10 border border-lime-400/20 text-lime-400 text-xs font-semibold mb-4">
              <Zap className="w-3.5 h-3.5" /> High-Speed Private Dedicated IPv4
            </div>
            <h1 className="text-3xl lg:text-4xl font-extrabold text-white tracking-tight leading-tight mb-3">
              Elite Dedicated IPv4 Proxies for Fast, Secure Operations
            </h1>
            <p className="text-slate-300 text-sm leading-relaxed mb-6">
              100% individual use proxies in one hand. Fully dedicated with unlimited bandwidth, suitable for all sites, automation, social media, scrapers, and bot workloads.
            </p>

            {/* Pricing highlights */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-slate-800/60 border border-slate-700/60 rounded-2xl p-3.5 text-center">
                <div className="text-xs text-slate-400 font-medium">7 Days</div>
                <div className="text-2xl font-black text-lime-400 mt-0.5">$0.50</div>
                <div className="text-[10px] text-slate-400 mt-1">Dedicated IPv4</div>
              </div>
              <div className="bg-slate-800/60 border border-slate-700/60 rounded-2xl p-3.5 text-center">
                <div className="text-xs text-slate-400 font-medium">14 Days</div>
                <div className="text-2xl font-black text-lime-400 mt-0.5">$1.00</div>
                <div className="text-[10px] text-slate-400 mt-1">Dedicated IPv4</div>
              </div>
              <div className="bg-gradient-to-b from-lime-500/20 to-slate-800/80 border border-lime-500/40 rounded-2xl p-3.5 text-center relative overflow-hidden">
                <div className="absolute top-1 right-2 text-[9px] uppercase tracking-wider bg-lime-400 text-slate-950 font-black px-1.5 py-0.2 rounded-full">
                  Best
                </div>
                <div className="text-xs text-lime-300 font-medium">28 Days</div>
                <div className="text-2xl font-black text-lime-400 mt-0.5">$2.00</div>
                <div className="text-[10px] text-slate-400 mt-1">Dedicated IPv4</div>
              </div>
            </div>
          </div>
        </section>

        {/* If Guest: Show Auth Card */}
        {!client ? (
          <section className="grid lg:grid-cols-2 gap-8 items-start">
            {/* Features Info */}
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-white">Why EmpireNexs Proxies?</h2>
              <div className="space-y-3">
                <div className="flex items-start gap-3.5 p-4 rounded-2xl bg-slate-900/60 border border-slate-800">
                  <div className="p-2 rounded-xl bg-lime-400/10 text-lime-400 mt-0.5">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white">Dedicated "In One Hand" Guarantee</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Never shared with anyone else. Individual ownership for the entire rental duration.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 p-4 rounded-2xl bg-slate-900/60 border border-slate-800">
                  <div className="p-2 rounded-xl bg-emerald-400/10 text-emerald-400 mt-0.5">
                    <Zap className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white">Instant Automated Activation</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Once balance is deposited, proxies are provisioned via high-speed API within 2 seconds.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 p-4 rounded-2xl bg-slate-900/60 border border-slate-800">
                  <div className="p-2 rounded-xl bg-cyan-400/10 text-cyan-400 mt-0.5">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white">Pakistani Easy Payments Supported</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Deposit via Easypaisa, JazzCash, SadaPay, Pakistani Bank Transfer, or USDT Crypto.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Auth Form Card */}
            <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 lg:p-8 shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-6">
                <div>
                  <h3 className="text-lg font-bold text-white">
                    {authMode === 'login' ? 'Welcome Back' : 'Create Client Account'}
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {authMode === 'login' ? 'Sign in to access your wallet & proxies' : 'Sign up to start purchasing dedicated proxies'}
                  </p>
                </div>
                <div className="flex bg-slate-800 p-1 rounded-xl">
                  <button
                    onClick={() => { setAuthMode('login'); setAuthError(''); }}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${authMode === 'login' ? 'bg-lime-400 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white'}`}
                  >
                    Login
                  </button>
                  <button
                    onClick={() => { setAuthMode('register'); setAuthError(''); }}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${authMode === 'register' ? 'bg-lime-400 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white'}`}
                  >
                    Register
                  </button>
                </div>
              </div>

              {authError && (
                <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{authError}</span>
                </div>
              )}

              <form onSubmit={handleAuth} className="space-y-4">
                {authMode === 'register' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Full Name</label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                      <input
                        type="text"
                        required
                        value={authForm.name}
                        onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                        placeholder="e.g. Ali Khan"
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-lime-400"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Email Address</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                    <input
                      type="email"
                      required
                      value={authForm.email}
                      onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                      placeholder="client@example.com"
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-lime-400"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Password</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                    <input
                      type="password"
                      required
                      value={authForm.password}
                      onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                      placeholder="••••••••"
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-lime-400"
                    />
                  </div>
                </div>

                {authMode === 'register' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">WhatsApp / Phone (Optional)</label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                      <input
                        type="text"
                        value={authForm.whatsapp}
                        onChange={(e) => setAuthForm({ ...authForm, whatsapp: e.target.value })}
                        placeholder="03001234567"
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-lime-400"
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-3 bg-lime-400 hover:bg-lime-300 disabled:opacity-50 text-slate-950 font-bold text-sm rounded-xl transition shadow-lg shadow-lime-500/20 flex items-center justify-center gap-2 mt-2"
                >
                  {authLoading && <RefreshCw className="w-4 h-4 animate-spin" />}
                  <span>{authMode === 'login' ? 'Sign In to Portal' : 'Register & Get Started'}</span>
                </button>
              </form>
            </div>
          </section>
        ) : (
          /* Client Portal View */
          <div className="space-y-6">
            {/* Tab navigation */}
            <div className="flex border-b border-slate-800 gap-2">
              <button
                onClick={() => setActiveTab('buy')}
                className={`flex items-center gap-2 px-5 py-3 text-sm font-bold border-b-2 transition ${
                  activeTab === 'buy'
                    ? 'border-lime-400 text-lime-400'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Zap className="w-4 h-4" />
                <span>Buy Dedicated IPv4</span>
              </button>

              <button
                onClick={() => setActiveTab('proxies')}
                className={`flex items-center gap-2 px-5 py-3 text-sm font-bold border-b-2 transition ${
                  activeTab === 'proxies'
                    ? 'border-lime-400 text-lime-400'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Server className="w-4 h-4" />
                <span>My Active Proxies ({proxies.length})</span>
              </button>

              <button
                onClick={() => setActiveTab('deposits')}
                className={`flex items-center gap-2 px-5 py-3 text-sm font-bold border-b-2 transition ${
                  activeTab === 'deposits'
                    ? 'border-lime-400 text-lime-400'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Wallet className="w-4 h-4" />
                <span>Wallet & Deposits ({deposits.length})</span>
              </button>
            </div>

            {/* TAB 1: BUY PROXY */}
            {activeTab === 'buy' && (
              <div className="grid lg:grid-cols-3 gap-6 items-start">
                <div className="lg:col-span-2 space-y-6">
                  {/* Step 1: Select Country */}
                  <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6">
                    <label className="block text-sm font-bold text-white mb-3">
                      1. Select Country (Dedicated IPv4)
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {COUNTRIES.map((c) => {
                        const stock = stockCounts[c.code];
                        const isOutOfStock = stock !== undefined && stock <= 0;
                        const isSelected = selectedCountry === c.code;

                        return (
                          <button
                            key={c.code}
                            type="button"
                            disabled={isOutOfStock}
                            onClick={() => setSelectedCountry(c.code)}
                            className={`p-3 rounded-2xl border text-left transition relative flex flex-col justify-between ${
                              isSelected
                                ? 'bg-lime-400/10 border-lime-400 text-white shadow-md shadow-lime-500/10'
                                : isOutOfStock
                                ? 'bg-slate-900/30 border-slate-800/40 opacity-40 cursor-not-allowed text-slate-500'
                                : 'bg-slate-950 border-slate-800 hover:border-slate-700 text-slate-300'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <span className="text-xl">{c.flag}</span>
                              <span className="text-sm font-bold">{c.name}</span>
                            </div>
                            <div className="mt-2 text-[11px] font-semibold flex items-center justify-between">
                              <span className="text-slate-400">{c.code}</span>
                              {isOutOfStock ? (
                                <span className="text-red-400">Out of Stock</span>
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
                  <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6">
                    <label className="block text-sm font-bold text-white mb-3">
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
                            className={`p-4 rounded-2xl border text-center transition ${
                              isSelected
                                ? 'bg-lime-400/10 border-lime-400 text-white shadow-md shadow-lime-500/10'
                                : 'bg-slate-950 border-slate-800 hover:border-slate-700 text-slate-300'
                            }`}
                          >
                            <div className="text-xs text-slate-400 font-medium">{days} Days</div>
                            <div className="text-2xl font-black text-lime-400 mt-1">${rate.toFixed(2)}</div>
                            <div className="text-[10px] text-slate-500 mt-1">100% Dedicated</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Step 3: Protocol */}
                  <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6">
                    <label className="block text-sm font-bold text-white mb-3">
                      3. Select Protocol
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setSelectedProtocol('http')}
                        className={`p-3.5 rounded-2xl border text-left transition ${
                          selectedProtocol === 'http'
                            ? 'bg-lime-400/10 border-lime-400 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-400'
                        }`}
                      >
                        <div className="font-bold text-sm">HTTP / HTTPS</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">Standard browser & scraping proxy</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedProtocol('socks')}
                        className={`p-3.5 rounded-2xl border text-left transition ${
                          selectedProtocol === 'socks'
                            ? 'bg-lime-400/10 border-lime-400 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-400'
                        }`}
                      >
                        <div className="font-bold text-sm">SOCKS5</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">Best for advanced tools, bots & games</div>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Purchase Summary Sidebar */}
                <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 lg:p-7 sticky top-24 space-y-6">
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-lime-400" />
                    <span>Order Summary</span>
                  </h3>

                  <div className="space-y-3 text-xs border-y border-slate-800 py-4">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Type</span>
                      <span className="font-bold text-white">IPv4 Dedicated (In One Hand)</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Country</span>
                      <span className="font-bold text-lime-300">{selectedCountry}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Duration</span>
                      <span className="font-bold text-white">{selectedPeriod} Days</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Protocol</span>
                      <span className="font-bold uppercase text-white">{selectedProtocol}</span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-slate-800/80">
                      <span className="text-sm font-bold text-white">Total Price</span>
                      <span className="text-lg font-black text-lime-400">
                        ${(RATES[selectedPeriod] || 0.50).toFixed(2)} USD
                      </span>
                    </div>
                  </div>

                  {/* Wallet Check */}
                  <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between text-xs">
                    <div>
                      <div className="text-slate-400">Your Wallet Balance</div>
                      <div className="font-bold text-sm text-lime-300">${client.walletBalance.toFixed(2)}</div>
                    </div>
                    {client.walletBalance < (RATES[selectedPeriod] || 0.50) ? (
                      <span className="px-2 py-1 rounded-md bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[10px] font-bold">
                        Add Funds Required
                      </span>
                    ) : (
                      <span className="px-2 py-1 rounded-md bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-bold">
                        Funds Available
                      </span>
                    )}
                  </div>

                  {buyError && (
                    <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-xs">
                      {buyError}
                    </div>
                  )}

                  {client.walletBalance >= (RATES[selectedPeriod] || 0.50) ? (
                    <button
                      type="button"
                      disabled={buying}
                      onClick={handleBuyProxy}
                      className="w-full py-3.5 bg-lime-400 hover:bg-lime-300 disabled:opacity-50 text-slate-950 font-black text-sm rounded-2xl transition shadow-lg shadow-lime-500/20 flex items-center justify-center gap-2"
                    >
                      {buying ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>Activating Dedicated IPv4...</span>
                        </>
                      ) : (
                        <>
                          <Zap className="w-4 h-4" />
                          <span>Buy Proxy (${(RATES[selectedPeriod] || 0.50).toFixed(2)})</span>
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
                      <span>Deposit Funds First</span>
                    </button>
                  )}

                  {/* Instant Purchased Success Card */}
                  {buySuccessProxy && (
                    <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl space-y-3">
                      <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Proxy Successfully Activated!</span>
                      </div>
                      <div className="bg-slate-950 p-2.5 rounded-xl text-xs font-mono space-y-1.5 text-slate-300">
                        <div><strong>IP:Port:</strong> {buySuccessProxy.ip}:{buySuccessProxy.port}</div>
                        <div><strong>User:</strong> {buySuccessProxy.user}</div>
                        <div><strong>Pass:</strong> {buySuccessProxy.pass}</div>
                        <div><strong>Expires:</strong> {new Date(buySuccessProxy.expiresAt).toLocaleDateString()}</div>
                      </div>
                      <button
                        onClick={() =>
                          handleCopy(
                            `${buySuccessProxy.ip}:${buySuccessProxy.port}:${buySuccessProxy.user}:${buySuccessProxy.pass}`,
                            'just_bought'
                          )
                        }
                        className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold rounded-xl transition flex items-center justify-center gap-1.5"
                      >
                        {copiedKey === 'just_bought' ? <Check className="w-3.5 h-3.5 text-lime-400" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedKey === 'just_bought' ? 'Copied IP:Port:User:Pass' : 'Copy Credentials'}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: MY ACTIVE PROXIES */}
            {activeTab === 'proxies' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-white">Your Dedicated IPv4 Proxies</h3>
                  {proxies.length > 0 && (
                    <button
                      onClick={exportProxies}
                      className="px-3.5 py-1.5 bg-slate-900 border border-slate-700 hover:border-slate-500 text-xs font-semibold text-slate-300 rounded-xl transition flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5 text-lime-400" />
                      <span>Export txt</span>
                    </button>
                  )}
                </div>

                {proxies.length === 0 ? (
                  <div className="p-12 text-center bg-slate-900/40 border border-slate-800 rounded-3xl space-y-3">
                    <Server className="w-10 h-10 text-slate-600 mx-auto" />
                    <h4 className="text-sm font-bold text-slate-300">No Proxies Purchased Yet</h4>
                    <p className="text-xs text-slate-500 max-w-sm mx-auto">
                      You haven't purchased any dedicated IPv4 proxies yet. Add funds to your wallet and deploy in seconds!
                    </p>
                    <button
                      onClick={() => setActiveTab('buy')}
                      className="px-4 py-2 bg-lime-400 hover:bg-lime-300 text-slate-950 font-bold text-xs rounded-xl transition shadow-md"
                    >
                      Deploy First Proxy
                    </button>
                  </div>
                ) : (
                  <div className="grid gap-4">
                    {proxies.map((p) => {
                      const isExpired = p.status === 'EXPIRED' || new Date(p.expiresAt).getTime() < Date.now();
                      const daysLeft = Math.ceil((new Date(p.expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
                      const fullCredentials = `${p.ip}:${p.port}:${p.user}:${p.pass}`;

                      return (
                        <div
                          key={p.id}
                          className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 hover:border-slate-700 transition space-y-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
                            <div className="flex items-center gap-2">
                              <span className="text-xl">
                                {COUNTRIES.find((c) => c.code === p.country)?.flag || '🌐'}
                              </span>
                              <div>
                                <span className="text-sm font-bold text-white">{p.country} Dedicated IPv4</span>
                                <span className="ml-2 text-[10px] uppercase font-bold px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 border border-slate-700">
                                  {p.type}
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {isExpired ? (
                                <span className="px-2.5 py-1 rounded-full bg-red-500/10 text-red-400 border border-red-500/20 text-xs font-bold">
                                  Expired
                                </span>
                              ) : (
                                <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-bold flex items-center gap-1.5">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                  <span>{daysLeft} days remaining</span>
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Credentials Grid */}
                          <div className="grid sm:grid-cols-4 gap-3 bg-slate-950 p-3.5 rounded-xl text-xs font-mono">
                            <div>
                              <div className="text-[10px] uppercase font-sans text-slate-500 font-semibold">IP Address</div>
                              <div className="text-slate-200 font-bold truncate">{p.ip}</div>
                            </div>
                            <div>
                              <div className="text-[10px] uppercase font-sans text-slate-500 font-semibold">Port</div>
                              <div className="text-slate-200 font-bold">{p.port}</div>
                            </div>
                            <div>
                              <div className="text-[10px] uppercase font-sans text-slate-500 font-semibold">Username</div>
                              <div className="text-slate-200 font-bold truncate">{p.user}</div>
                            </div>
                            <div>
                              <div className="text-[10px] uppercase font-sans text-slate-500 font-semibold">Password</div>
                              <div className="text-slate-200 font-bold flex items-center justify-between">
                                <span>{showPassMap[p.id] ? p.pass : '••••••••'}</span>
                                <button
                                  type="button"
                                  onClick={() => toggleShowPass(p.id)}
                                  className="text-slate-500 hover:text-slate-300"
                                >
                                  {showPassMap[p.id] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* Action Bar */}
                          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                            <div className="text-xs text-slate-400 flex items-center gap-2">
                              <Clock className="w-3.5 h-3.5 text-slate-500" />
                              <span>Expires: {new Date(p.expiresAt).toLocaleString()}</span>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => handleCopy(fullCredentials, p.id)}
                                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold rounded-xl transition flex items-center gap-1.5"
                              >
                                {copiedKey === p.id ? <Check className="w-3.5 h-3.5 text-lime-400" /> : <Copy className="w-3.5 h-3.5" />}
                                <span>{copiedKey === p.id ? 'Copied!' : 'Copy Formatted'}</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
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
                    <div className="text-3xl font-black text-lime-400">${client.walletBalance.toFixed(2)} USD</div>
                    <p className="text-[11px] text-slate-500">Instant proxy deduction ready</p>
                  </div>

                  <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 space-y-2">
                    <div className="text-xs text-slate-400 font-semibold">Total Deposits Submitted</div>
                    <div className="text-3xl font-black text-white">{deposits.length}</div>
                    <p className="text-[11px] text-slate-500">Across all payment methods</p>
                  </div>

                  <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 flex flex-col justify-between">
                    <div>
                      <div className="text-xs text-slate-400 font-semibold">Add Funds</div>
                      <div className="text-xs text-slate-300 mt-1">Easypaisa, JazzCash, SadaPay, Bank, USDT</div>
                    </div>
                    <button
                      onClick={() => setShowDepositModal(true)}
                      className="mt-3 py-2.5 bg-lime-400 hover:bg-lime-300 text-slate-950 font-bold text-xs rounded-xl transition shadow-md shadow-lime-500/10 flex items-center justify-center gap-2"
                    >
                      <PlusCircle className="w-4 h-4" />
                      <span>Deposit Funds Now</span>
                    </button>
                  </div>
                </div>

                {/* Deposits History Table */}
                <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-6 space-y-4">
                  <h3 className="text-base font-bold text-white">Deposit Requests History</h3>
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
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60">
                          {deposits.map((d) => (
                            <tr key={d.id} className="hover:bg-slate-900/40">
                              <td className="py-3 text-slate-300 font-mono">
                                {new Date(d.createdAt).toLocaleDateString()}
                              </td>
                              <td className="py-3 font-bold text-lime-300">${d.amountUsd.toFixed(2)}</td>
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

      {/* DEPOSIT MODAL */}
      {showDepositModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-xl w-full p-6 lg:p-8 space-y-6 shadow-2xl relative my-8">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Wallet className="w-5 h-5 text-lime-400" />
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
                ✕
              </button>
            </div>

            {depositSuccessMsg && (
              <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl text-emerald-400 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>{depositSuccessMsg}</span>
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
                          ? 'bg-lime-400 text-slate-950 border-lime-400'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      ${amt}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-3 bg-slate-950 p-3 rounded-xl border border-slate-800">
                  <span className="text-xs text-slate-400 font-bold">$ USD:</span>
                  <input
                    type="number"
                    min="1"
                    step="0.5"
                    value={depositAmountUsd}
                    onChange={(e) => setDepositAmountUsd(e.target.value)}
                    className="w-24 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-sm font-bold text-white focus:outline-none focus:border-lime-400"
                  />
                  <span className="text-xs text-slate-400">=</span>
                  <span className="text-sm font-extrabold text-lime-400 font-mono">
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
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'EASYPAISA', name: 'Easypaisa' },
                    { id: 'JAZZCASH', name: 'JazzCash' },
                    { id: 'SADAPAY', name: 'SadaPay' },
                    { id: 'BANK_TRANSFER', name: 'Meezan Bank' },
                    { id: 'USDT', name: 'USDT (TRC-20)' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setDepositMethod(m.id as any)}
                      className={`p-2.5 rounded-xl border text-center transition ${
                        depositMethod === m.id
                          ? 'bg-lime-400/10 border-lime-400 text-white font-bold'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <div className="text-xs">{m.name}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* CEO Account Details to Pay */}
              <div className="bg-slate-950 border border-lime-500/20 rounded-2xl p-4 space-y-2">
                <div className="text-[11px] uppercase tracking-wider text-lime-400 font-bold">
                  Send Rs {calculatedPkr.toLocaleString()} to this Account:
                </div>

                {depositMethod === 'EASYPAISA' && (
                  <div className="text-xs space-y-1">
                    <div className="text-slate-400">Account Title: <strong className="text-white">{paymentAccounts.easypaisaTitle}</strong></div>
                    <div className="flex items-center justify-between text-slate-300">
                      <span>Easypaisa Number: <strong className="text-lime-300 font-mono text-sm">{paymentAccounts.easypaisaNumber}</strong></span>
                      <button
                        type="button"
                        onClick={() => handleCopy(paymentAccounts.easypaisaNumber, 'easypaisa')}
                        className="p-1 text-slate-400 hover:text-white"
                      >
                        {copiedKey === 'easypaisa' ? <Check className="w-3.5 h-3.5 text-lime-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                )}

                {depositMethod === 'JAZZCASH' && (
                  <div className="text-xs space-y-1">
                    <div className="text-slate-400">Account Title: <strong className="text-white">{paymentAccounts.jazzcashTitle}</strong></div>
                    <div className="flex items-center justify-between text-slate-300">
                      <span>JazzCash Number: <strong className="text-lime-300 font-mono text-sm">{paymentAccounts.jazzcashNumber}</strong></span>
                      <button
                        type="button"
                        onClick={() => handleCopy(paymentAccounts.jazzcashNumber, 'jazzcash')}
                        className="p-1 text-slate-400 hover:text-white"
                      >
                        {copiedKey === 'jazzcash' ? <Check className="w-3.5 h-3.5 text-lime-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                )}

                {depositMethod === 'SADAPAY' && (
                  <div className="text-xs space-y-1">
                    <div className="text-slate-400">Account Title: <strong className="text-white">{paymentAccounts.sadapayTitle}</strong></div>
                    <div className="flex items-center justify-between text-slate-300">
                      <span>SadaPay Number: <strong className="text-lime-300 font-mono text-sm">{paymentAccounts.sadapayNumber}</strong></span>
                      <button
                        type="button"
                        onClick={() => handleCopy(paymentAccounts.sadapayNumber, 'sadapay')}
                        className="p-1 text-slate-400 hover:text-white"
                      >
                        {copiedKey === 'sadapay' ? <Check className="w-3.5 h-3.5 text-lime-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                )}

                {depositMethod === 'BANK_TRANSFER' && (
                  <div className="text-xs space-y-1">
                    <div className="text-slate-400">Bank: <strong className="text-white">{paymentAccounts.bankName}</strong></div>
                    <div className="text-slate-400">Title: <strong className="text-white">{paymentAccounts.bankTitle}</strong></div>
                    <div className="flex items-center justify-between text-slate-300">
                      <span>IBAN: <strong className="text-lime-300 font-mono">{paymentAccounts.bankIban}</strong></span>
                      <button
                        type="button"
                        onClick={() => handleCopy(paymentAccounts.bankIban, 'bank')}
                        className="p-1 text-slate-400 hover:text-white"
                      >
                        {copiedKey === 'bank' ? <Check className="w-3.5 h-3.5 text-lime-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                )}

                {depositMethod === 'USDT' && (
                  <div className="text-xs space-y-1">
                    <div className="text-slate-400">Network: <strong className="text-lime-400">{paymentAccounts.usdtNetwork}</strong></div>
                    <div className="flex items-center justify-between text-slate-300 break-all">
                      <span>Address: <strong className="font-mono text-lime-300 text-[11px]">{paymentAccounts.usdtAddress}</strong></span>
                      <button
                        type="button"
                        onClick={() => handleCopy(paymentAccounts.usdtAddress, 'usdt')}
                        className="p-1 text-slate-400 hover:text-white shrink-0 ml-2"
                      >
                        {copiedKey === 'usdt' ? <Check className="w-3.5 h-3.5 text-lime-400" /> : <Copy className="w-3.5 h-3.5" />}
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
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-lime-400 font-mono"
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
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-lime-400"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={depositLoading}
                className="w-full py-3 bg-lime-400 hover:bg-lime-300 disabled:opacity-50 text-slate-950 font-bold text-xs rounded-xl transition shadow-lg shadow-lime-500/20 flex items-center justify-center gap-2"
              >
                {depositLoading && <RefreshCw className="w-4 h-4 animate-spin" />}
                <span>Submit Deposit Request (Rs {calculatedPkr.toLocaleString()} PKR)</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950 py-6 px-4 text-center text-xs text-slate-600">
        <p>© {new Date().getFullYear()} EmpireNexs Management Cloud. All rights reserved.</p>
        <p className="text-[11px] text-slate-700 mt-1">Dedicated IPv4 Proxy Infrastructure for Automation & High-Security Operations.</p>
      </footer>
    </div>
  );
}
