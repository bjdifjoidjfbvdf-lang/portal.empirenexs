import { ClientProxyRecord, ProxyLedgerTransaction, ProxyRecord } from '@/types';
import { CloudDatabase } from '@/lib/cloudDb';

export const DEFAULT_PROXY6_API_KEY = '31e70f0958-42f8755ad4-890c13f45a';

interface LiveProxy6Payload {
  balance: number;
  items: Record<string, any>[];
}

const SYNC_CACHE_TTL_MS = 20_000;
const syncCache = new Map<string, { payload: LiveProxy6Payload; fetchedAt: number }>();

/**
 * Parse Proxy6 expiry timestamps safely (prefers unixtime_end -> date_end_iso -> date_end as UTC+3).
 */
export function parseProxy6Expiry(item: any, fallbackDays: number = 28): string {
  if (item?.unixtime_end) {
    const ms = Number(item.unixtime_end) * 1000;
    if (!Number.isNaN(ms) && ms > 0) return new Date(ms).toISOString();
  }
  if (item?.date_end_iso) {
    const ms = new Date(item.date_end_iso).getTime();
    if (!Number.isNaN(ms)) return new Date(ms).toISOString();
  }
  if (item?.date_end && typeof item.date_end === 'string') {
    const normalized = item.date_end.includes('T')
      ? item.date_end
      : `${item.date_end.replace(' ', 'T')}+03:00`;
    const ms = new Date(normalized).getTime();
    if (!Number.isNaN(ms)) return new Date(ms).toISOString();
  }
  return new Date(Date.now() + fallbackDays * 86_400_000).toISOString();
}

export function parseProxy6Created(item: any): string {
  if (item?.unixtime) {
    const ms = Number(item.unixtime) * 1000;
    if (!Number.isNaN(ms) && ms > 0) return new Date(ms).toISOString();
  }
  if (item?.date_iso) {
    const ms = new Date(item.date_iso).getTime();
    if (!Number.isNaN(ms)) return new Date(ms).toISOString();
  }
  if (item?.date && typeof item.date === 'string') {
    const normalized = item.date.includes('T')
      ? item.date
      : `${item.date.replace(' ', 'T')}+03:00`;
    const ms = new Date(normalized).getTime();
    if (!Number.isNaN(ms)) return new Date(ms).toISOString();
  }
  return new Date().toISOString();
}

export function computeProxyStatus(item: any, expiresAtIso: string): 'ACTIVE' | 'EXPIRED' {
  const isProviderActive = String(item?.active) === '1';
  const isFutureExpiry = new Date(expiresAtIso).getTime() > Date.now();
  return isProviderActive && isFutureExpiry ? 'ACTIVE' : 'EXPIRED';
}

/**
 * Fetch the full proxy list (both active and 24-48h grace-period expired proxies) from Proxy6.
 * Returns null if the provider API errors or is unreachable so local records are never lost.
 */
export async function fetchLiveProxy6State(
  apiKey: string,
  forceFresh: boolean = false
): Promise<LiveProxy6Payload | null> {
  const cleanKey = (apiKey || DEFAULT_PROXY6_API_KEY).trim();
  if (!cleanKey) return null;

  const now = Date.now();
  const cached = syncCache.get(cleanKey);
  if (!forceFresh && cached && now - cached.fetchedAt < SYNC_CACHE_TTL_MS) {
    return cached.payload;
  }

  try {
    const res = await fetch(`https://px6.link/api/${cleanKey}/getproxy/`, { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.status !== 'yes' || data.list === undefined) {
      return null;
    }

    const items: Record<string, any>[] = Array.isArray(data.list)
      ? data.list
      : typeof data.list === 'object' && data.list !== null
      ? Object.values(data.list)
      : [];

    const payload: LiveProxy6Payload = {
      balance: parseFloat(data.balance || '0') || 0,
      items,
    };
    syncCache.set(cleanKey, { payload, fetchedAt: now });
    return payload;
  } catch (err) {
    console.warn('[Proxy6Sync] Provider fetch failed, preserving existing DB state:', err);
    return null;
  }
}

export function invalidateProxy6SyncCache(apiKey?: string): void {
  if (apiKey) {
    syncCache.delete(apiKey.trim());
  } else {
    syncCache.clear();
  }
}

/**
 * Reconcile portal team proxies (`db.proxies`) against live Proxy6:
 * - Preserves expired proxies (`active === '0'`) under the SAME owner as long as Proxy6 still lists them (24-48h grace period for renewal).
 * - Removes a proxy ONLY after Proxy6 itself completely deletes it.
 * - Never pulls `db.clientProxies` into team `db.proxies`.
 */
export function reconcileTeamProxies(
  db: CloudDatabase,
  live: LiveProxy6Payload
): { proxies: ProxyRecord[]; changed: boolean; balance: number } {
  const existing = db.proxies || [];
  const clientProxies = db.clientProxies || [];
  const transactions = db.proxyTransactions || [];

  const liveById = new Map<string, any>();
  const liveByIp = new Map<string, any>();
  live.items.forEach((item) => {
    if (item?.id !== undefined) liveById.set(String(item.id), item);
    if (item?.ip) liveByIp.set(String(item.ip), item);
  });

  const clientIdSet = new Set(clientProxies.map((c) => String(c.proxy6Id)));
  const clientIpSet = new Set(clientProxies.map((c) => String(c.ip)));

  // Latest purchase/renewal transaction per IP or proxyId for fallback owner attribution
  const txByIp = new Map<string, ProxyLedgerTransaction>();
  const txByProxyId = new Map<string, ProxyLedgerTransaction>();
  transactions.forEach((tx) => {
    if (tx.type !== 'PROXY_PURCHASE' && tx.type !== 'PROXY_RENEWAL') return;
    if (tx.proxyIp && !txByIp.has(tx.proxyIp)) txByIp.set(tx.proxyIp, tx);
    if (tx.proxyId && !txByProxyId.has(tx.proxyId)) txByProxyId.set(tx.proxyId, tx);
  });

  const next: ProxyRecord[] = [];
  const seenProxy6Ids = new Set<string>();
  let changed = false;

  for (const p of existing) {
    const pid = String(p.proxy6Id || '');
    // Keep simulated proxies untouched
    if (pid.startsWith('sim-px-') || String(p.id).startsWith('sim-px-')) {
      next.push(p);
      continue;
    }

    // If a client-store proxy was accidentally mixed into db.proxies, drop it from team proxies
    if ((pid && clientIdSet.has(pid)) || (p.ip && clientIpSet.has(p.ip))) {
      changed = true;
      continue;
    }

    const liveItem = (pid && liveById.get(pid)) || (p.ip && liveByIp.get(p.ip));
    if (!liveItem) {
      // Completely removed from Proxy6 (past 24-48h grace window) -> purge from portal too
      changed = true;
      continue;
    }

    const resolvedId = String(liveItem.id);
    seenProxy6Ids.add(resolvedId);

    const expiresAt = parseProxy6Expiry(liveItem, p.periodDays || 28);
    const status = computeProxyStatus(liveItem, expiresAt);
    const nextPort = parseInt(liveItem.port, 10) || p.port;
    const nextUser = liveItem.user || p.user;
    const nextPass = liveItem.pass || p.pass;

    if (
      p.proxy6Id !== resolvedId ||
      p.ip !== liveItem.ip ||
      p.port !== nextPort ||
      p.user !== nextUser ||
      p.pass !== nextPass ||
      p.status !== status ||
      p.expiresAt !== expiresAt
    ) {
      changed = true;
    }

    next.push({
      ...p,
      proxy6Id: resolvedId,
      ip: liveItem.ip,
      port: nextPort,
      user: nextUser,
      pass: nextPass,
      status,
      expiresAt,
    });
  }

  // Import any live Proxy6 proxy that is neither already tracked in db.proxies nor in db.clientProxies
  for (const item of live.items) {
    const pid = String(item.id);
    if (seenProxy6Ids.has(pid)) continue;
    if (clientIdSet.has(pid) || (item.ip && clientIpSet.has(String(item.ip)))) continue;

    changed = true;
    const expiresAt = parseProxy6Expiry(item, 28);
    const status = computeProxyStatus(item, expiresAt);
    const matchedTx = txByIp.get(String(item.ip)) || txByProxyId.get(`px-${pid}`);

    next.push({
      id: matchedTx?.proxyId || `px-${pid}`,
      proxy6Id: pid,
      userId: matchedTx?.userId || 'user-waqas',
      userName: matchedTx?.userName || 'Waqas Gill',
      userEmail: matchedTx?.userEmail || 'muhammadwaqasmwg@gmail.com',
      branchId: matchedTx?.branchId || 'musafirkhana',
      ip: item.ip,
      port: parseInt(item.port, 10) || 8000,
      user: item.user,
      pass: item.pass,
      type: ((item.type || 'http').toLowerCase() === 'socks' ? 'socks' : 'auto') as any,
      country: (item.country || 'US').toUpperCase(),
      version: 'ipv4',
      assignedChannelName: matchedTx?.channelName || 'HQ Reserved',
      assignedChannelUrl: '',
      costUsd: matchedTx?.chargeAmount || 2.0,
      periodDays: matchedTx?.periodDays || 28,
      status,
      createdAt: parseProxy6Created(item),
      expiresAt,
    });
  }

  next.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  if (existing.length !== next.length) {
    changed = true;
  }

  return { proxies: next, changed, balance: live.balance };
}

/**
 * Reconcile external client proxies (`db.clientProxies`) against live Proxy6:
 * - Preserves expired proxies (`active === '0'`) for the SAME client as long as Proxy6 still lists them (24-48h grace period).
 * - Removes them only when Proxy6 completely removes them.
 */
export function reconcileClientProxies(
  db: CloudDatabase,
  live: LiveProxy6Payload
): { clientProxies: ClientProxyRecord[]; changed: boolean } {
  const existing = db.clientProxies || [];
  const liveById = new Map<string, any>();
  const liveByIp = new Map<string, any>();
  live.items.forEach((item) => {
    if (item?.id !== undefined) liveById.set(String(item.id), item);
    if (item?.ip) liveByIp.set(String(item.ip), item);
  });

  const next: ClientProxyRecord[] = [];
  let changed = false;

  for (const cp of existing) {
    const pid = String(cp.proxy6Id || '');
    if (pid.startsWith('sim-') || String(cp.id).startsWith('sim-')) {
      next.push(cp);
      continue;
    }

    const liveItem = (pid && liveById.get(pid)) || (cp.ip && liveByIp.get(cp.ip));
    if (!liveItem) {
      // Completely deleted from Proxy6 -> remove from client list
      changed = true;
      continue;
    }

    const resolvedId = String(liveItem.id);
    const expiresAt = parseProxy6Expiry(liveItem, cp.periodDays || 7);
    const status = computeProxyStatus(liveItem, expiresAt);
    const nextPort = Number(liveItem.port) || cp.port;
    const nextUser = liveItem.user || cp.user;
    const nextPass = liveItem.pass || cp.pass;

    if (
      cp.proxy6Id !== resolvedId ||
      cp.ip !== liveItem.ip ||
      cp.port !== nextPort ||
      cp.user !== nextUser ||
      cp.pass !== nextPass ||
      cp.status !== status ||
      cp.expiresAt !== expiresAt
    ) {
      changed = true;
    }

    next.push({
      ...cp,
      proxy6Id: resolvedId,
      ip: liveItem.ip,
      port: nextPort,
      user: nextUser,
      pass: nextPass,
      status,
      expiresAt,
    });
  }

  if (existing.length !== next.length) {
    changed = true;
  }

  return { clientProxies: next, changed };
}
