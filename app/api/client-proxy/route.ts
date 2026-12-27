import { NextRequest, NextResponse } from 'next/server';
import { getCloudDatabase, saveCloudDatabase } from '@/lib/cloudDb';
import { ClientProxyRecord } from '@/types';
import {
  DEFAULT_PROXY6_API_KEY,
  fetchLiveProxy6State,
  invalidateProxy6SyncCache,
  parseProxy6Expiry,
  reconcileClientProxies,
} from '@/lib/proxy6Sync';

export const dynamic = 'force-dynamic';

// Agreed user pricing for prepaid wallet customers
const PROXY_PRICING: Record<number, number> = {
  7: 0.50,
  14: 1.00,
  28: 2.00,
};

interface StockEntry {
  code: string;
  name: string;
  count: number | null;
}

let stockCache: { data: StockEntry[]; fetchedAt: number } | null = null;
const STOCK_CACHE_TTL_MS = 60_000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchCountryStock(apiKey: string, code: string): Promise<number | null> {
  const url = `https://px6.link/api/${apiKey}/getcount/?country=${code.toLowerCase()}&version=4`;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      const data = await res.json();
      if (data.status === 'yes' && typeof data.count === 'number') {
        return data.count;
      }
      // Proxy6 enforces ~3 req/sec; wait before retrying if throttled
      if (attempt === 0) await sleep(650);
    } catch {
      if (attempt === 0) await sleep(500);
    }
  }
  return null;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const clientId = searchParams.get('clientId');
    const action = searchParams.get('action');

    const db = await getCloudDatabase();
    const apiKey = (db.settings?.proxy6ApiKey || process.env.PROXY6_API_KEY || DEFAULT_PROXY6_API_KEY).trim();

    // 1. GET STOCK & AVAILABLE COUNTRIES
    if (action === 'stock') {
      const now = Date.now();
      if (stockCache && now - stockCache.fetchedAt < STOCK_CACHE_TTL_MS) {
        return NextResponse.json({
          success: true,
          stock: stockCache.data,
          rates: PROXY_PRICING,
          cached: true,
        });
      }

      const countries = [
        { code: 'US', name: 'United States' },
        { code: 'GB', name: 'United Kingdom' },
        { code: 'CA', name: 'Canada' },
        { code: 'DE', name: 'Germany' },
        { code: 'NL', name: 'Netherlands' },
        { code: 'FR', name: 'France' },
        { code: 'ES', name: 'Spain' },
        { code: 'PL', name: 'Poland' },
        { code: 'AU', name: 'Australia' },
      ];

      // Fetch in spaced batches of 2 (~2.6 req/s) to stay safely under Proxy6's 3 req/s limit
      const stockList: StockEntry[] = [];
      for (let i = 0; i < countries.length; i += 2) {
        const batch = countries.slice(i, i + 2);
        const batchResults = await Promise.all(
          batch.map(async (c) => ({
            ...c,
            count: await fetchCountryStock(apiKey, c.code),
          }))
        );
        stockList.push(...batchResults);
        if (i + 2 < countries.length) {
          await sleep(750);
        }
      }

      stockCache = { data: stockList, fetchedAt: Date.now() };

      return NextResponse.json({
        success: true,
        stock: stockList,
        rates: PROXY_PRICING,
      });
    }

    // 2. GET CLIENT PROXIES (reconciled with Proxy6: keep expired proxies during 24-48h grace window;
    // remove only after Proxy6 itself removes them)
    if (clientId) {
      let allProxies = db.clientProxies || [];
      if (apiKey) {
        const live = await fetchLiveProxy6State(apiKey);
        if (live) {
          const reconciled = reconcileClientProxies(db, live);
          if (reconciled.changed) {
            allProxies = reconciled.clientProxies;
            await saveCloudDatabase({ clientProxies: allProxies });
          }
        }
      }

      const clientProxies = allProxies
        .filter((p) => p.clientId === clientId)
        .map((p) => {
          const isExpired = p.status === 'EXPIRED' || new Date(p.expiresAt).getTime() <= Date.now();
          return {
            ...p,
            status: isExpired ? ('EXPIRED' as const) : ('ACTIVE' as const),
          };
        })
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      return NextResponse.json({
        success: true,
        proxies: clientProxies,
        rates: PROXY_PRICING,
      });
    }

    return NextResponse.json({
      success: true,
      rates: PROXY_PRICING,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action } = body;
    const db = await getCloudDatabase(true);
    const clients = db.proxyClients || [];
    const proxies = db.clientProxies || [];
    const apiKey = (db.settings?.proxy6ApiKey || process.env.PROXY6_API_KEY || DEFAULT_PROXY6_API_KEY).trim();

    // 1. BUY DEDICATED IPV4 PROXY (SINGLE OR BULK QUANTITY)
    if (action === 'buy') {
      const { clientId, clientEmail, country = 'gb', periodDays = 7, type = 'http', count = 1 } = body;

      const numPeriod = Number(periodDays);
      const unitCost = PROXY_PRICING[numPeriod];
      if (!unitCost) {
        return NextResponse.json(
          { success: false, error: 'Invalid rental period. Allowed periods: 7, 14, or 28 days.' },
          { status: 400 }
        );
      }

      const qty = Math.max(1, Math.min(50, Math.floor(Number(count) || 1)));
      const totalCost = Number((unitCost * qty).toFixed(2));

      const cleanEmailLookup = (clientEmail || '').trim().toLowerCase();
      const clientIndex = clients.findIndex(
        (c) => c.id === clientId || (cleanEmailLookup && c.email.toLowerCase() === cleanEmailLookup)
      );
      if (clientIndex === -1) {
        return NextResponse.json({ success: false, error: 'Client account not found.' }, { status: 404 });
      }

      const client = clients[clientIndex];
      const currentBalance = Number(client.walletBalance) || 0;

      // STRICT PREPAID CHECK: Must have sufficient balance for full quantity
      if (currentBalance < totalCost) {
        return NextResponse.json(
          {
            success: false,
            error: `Insufficient wallet balance. You have $${currentBalance.toFixed(2)}, but $${totalCost.toFixed(2)} is required for ${qty} proxy (${numPeriod} days). Please add funds to your wallet.`,
            requiredAmount: totalCost,
            currentBalance: currentBalance,
          },
          { status: 400 }
        );
      }

      const cleanCountry = country.toLowerCase().trim();

      // Check stock on Proxy6
      try {
        const countUrl = `https://px6.link/api/${apiKey}/getcount/?country=${cleanCountry}&version=4`;
        const countRes = await fetch(countUrl, { cache: 'no-store' });
        const countData = await countRes.json();
        if (countData.status === 'yes' && typeof countData.count === 'number') {
          if (countData.count <= 0) {
            return NextResponse.json(
              {
                success: false,
                error: `Stock Alert: Currently 0 proxies are in stock for "${cleanCountry.toUpperCase()}" on Proxy6. Please select an in-stock country.`,
              },
              { status: 400 }
            );
          }
          if (countData.count < qty) {
            return NextResponse.json(
              {
                success: false,
                error: `Only ${countData.count} proxies are currently in stock for "${cleanCountry.toUpperCase()}". Please reduce quantity to ${countData.count} or select another country.`,
              },
              { status: 400 }
            );
          }
        }
      } catch (countErr) {
        console.warn('Proxy6 stock pre-check failed, continuing to buy attempt:', countErr);
      }

      // Execute bulk or single buy on Proxy6
      const buyUrl = `https://px6.link/api/${apiKey}/buy/?count=${qty}&period=${numPeriod}&country=${cleanCountry}&version=4&type=${type}`;
      const res = await fetch(buyUrl, { cache: 'no-store' });
      const data = await res.json();

      if (data.status !== 'yes' || !data.list || Object.keys(data.list).length === 0) {
        let friendlyError = data.error || 'Proxy provider declined request.';
        if (data.error_id === 300 || friendlyError.toLowerCase().includes('active proxy allow')) {
          friendlyError = `Stock Alert: Insufficient stock available for "${cleanCountry.toUpperCase()}". Please reduce quantity or select another country.`;
        } else if (data.error_id === 110) {
          friendlyError = `Provider maintenance: Main proxy server balance is low. Admin has been notified.`;
        }
        return NextResponse.json({ success: false, error: friendlyError }, { status: 400 });
      }

      const nowIso = new Date().toISOString();
      const newRecords: ClientProxyRecord[] = Object.entries(data.list).map(([key, item]: [string, any], idx) => ({
        id: `cp_${Date.now()}_${idx}_${Math.random().toString(36).substring(2, 6)}`,
        clientId: client.id,
        clientName: client.name,
        clientEmail: client.email,
        proxy6Id: String(item.id || key),
        ip: item.ip,
        port: Number(item.port),
        user: item.user,
        pass: item.pass,
        type: (item.type || type || 'http') as 'http' | 'socks',
        country: (item.country || cleanCountry).toUpperCase(),
        periodDays: numPeriod,
        costUsd: unitCost,
        status: 'ACTIVE',
        createdAt: nowIso,
        expiresAt: parseProxy6Expiry(item, numPeriod),
      }));

      const actualCost = Number((unitCost * newRecords.length).toFixed(2));
      const newBalance = Number(Math.max(0, currentBalance - actualCost).toFixed(2));
      clients[clientIndex] = {
        ...client,
        walletBalance: newBalance,
      };

      const updatedProxies = [...newRecords, ...proxies];
      await saveCloudDatabase({
        proxyClients: clients,
        clientProxies: updatedProxies,
      });
      invalidateProxy6SyncCache(apiKey);

      // Clear stock cache so updated counts reflect on next load
      stockCache = null;

      return NextResponse.json({
        success: true,
        proxy: newRecords[0],
        proxies: newRecords,
        count: newRecords.length,
        newBalance: newBalance,
        message: `${newRecords.length} Dedicated IPv4 ${newRecords.length === 1 ? 'proxy' : 'proxies'} for ${cleanCountry.toUpperCase()} activated for ${numPeriod} days!`,
      });
    }

    // 2. RENEW / PROLONG PROXY
    if (action === 'renew') {
      const { clientId, clientEmail, proxyId, periodDays = 7 } = body;

      const numPeriod = Number(periodDays);
      const cost = PROXY_PRICING[numPeriod];
      if (!cost) {
        return NextResponse.json({ success: false, error: 'Invalid renewal period.' }, { status: 400 });
      }

      const cleanEmailLookup = (clientEmail || '').trim().toLowerCase();
      const clientIndex = clients.findIndex(
        (c) => c.id === clientId || (cleanEmailLookup && c.email.toLowerCase() === cleanEmailLookup)
      );
      if (clientIndex === -1) {
        return NextResponse.json({ success: false, error: 'Client not found.' }, { status: 404 });
      }

      const client = clients[clientIndex];
      const currentBalance = Number(client.walletBalance) || 0;

      if (currentBalance < cost) {
        return NextResponse.json(
          {
            success: false,
            error: `Insufficient wallet balance to renew. Available: $${currentBalance.toFixed(2)}, Required: $${cost.toFixed(2)}.`,
          },
          { status: 400 }
        );
      }

      const proxyIndex = proxies.findIndex((p) => p.id === proxyId && p.clientId === clientId);
      if (proxyIndex === -1) {
        return NextResponse.json({ success: false, error: 'Proxy record not found.' }, { status: 404 });
      }

      const proxyRecord = proxies[proxyIndex];

      // Call Proxy6 prolong API
      const prolongUrl = `https://px6.link/api/${apiKey}/prolong/?period=${numPeriod}&ids=${proxyRecord.proxy6Id}`;
      const res = await fetch(prolongUrl, { cache: 'no-store' });
      const data = await res.json();

      if (data.status !== 'yes') {
        return NextResponse.json({ success: false, error: data.error || 'Failed to prolong proxy on provider.' }, { status: 400 });
      }

      // Deduct balance
      const newBalance = Number((currentBalance - cost).toFixed(2));
      clients[clientIndex] = {
        ...client,
        walletBalance: newBalance,
      };

      // Extend expiration using provider response when available
      const prolongedItem = data.list && typeof data.list === 'object'
        ? data.list[proxyRecord.proxy6Id] || Object.values(data.list)[0]
        : null;
      const currentExpiry = new Date(proxyRecord.expiresAt).getTime();
      const baseTime = currentExpiry > Date.now() ? currentExpiry : Date.now();
      const newExpiry = prolongedItem
        ? parseProxy6Expiry(prolongedItem, numPeriod)
        : new Date(baseTime + numPeriod * 86400000).toISOString();

      proxies[proxyIndex] = {
        ...proxyRecord,
        status: 'ACTIVE',
        expiresAt: newExpiry,
        lastRenewedAt: new Date().toISOString(),
      };

      await saveCloudDatabase({
        proxyClients: clients,
        clientProxies: proxies,
      });
      invalidateProxy6SyncCache(apiKey);

      return NextResponse.json({
        success: true,
        proxy: proxies[proxyIndex],
        newBalance: newBalance,
        message: `Proxy renewed for ${numPeriod} days!`,
      });
    }

    // 3. LIVE CHECK PROXY STATUS ON PROXY6
    if (action === 'check') {
      const { clientId, clientEmail, proxyId } = body;

      const cleanEmailLookup = (clientEmail || '').trim().toLowerCase();
      const client = clients.find(
        (c) => c.id === clientId || (cleanEmailLookup && c.email.toLowerCase() === cleanEmailLookup)
      );
      if (!client) {
        return NextResponse.json({ success: false, error: 'Client not found.' }, { status: 404 });
      }

      const proxyRecord = proxies.find((p) => p.id === proxyId && p.clientId === client.id);
      if (!proxyRecord) {
        return NextResponse.json({ success: false, error: 'Proxy record not found.' }, { status: 404 });
      }

      if (String(proxyRecord.proxy6Id).startsWith('sim-')) {
        return NextResponse.json({
          success: true,
          online: true,
          pingMs: 42,
          proxyId: proxyRecord.id,
          proxy6Id: proxyRecord.proxy6Id,
          checkedAt: new Date().toISOString(),
        });
      }

      const checkUrl = `https://px6.link/api/${apiKey}/check/?ids=${encodeURIComponent(proxyRecord.proxy6Id)}`;
      const res = await fetch(checkUrl, { cache: 'no-store' });
      const data = await res.json();

      if (data.status === 'yes') {
        const online =
          data.proxy_status === true || data.proxy_status === 'true' || data.proxy_status === 1;
        const pingMs = typeof data.proxy_ping_ms === 'number' ? data.proxy_ping_ms : null;
        return NextResponse.json({
          success: true,
          online,
          pingMs,
          proxyId: proxyRecord.id,
          proxy6Id: proxyRecord.proxy6Id,
          checkedAt: new Date().toISOString(),
        });
      }

      return NextResponse.json(
        {
          success: false,
          online: false,
          error: data.error || 'Could not verify proxy status on provider.',
        },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: false, error: 'Unknown action' }, { status: 400 });
  } catch (error: any) {
    console.error('[ClientProxy] Error:', error);
    return NextResponse.json({ success: false, error: error.message || 'Internal server error' }, { status: 500 });
  }
}
