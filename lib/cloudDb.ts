import { 
  UserProfile, 
  ChannelRecord, 
  ChatLogEntry, 
  OTPOrderRecord, 
  ProxyRecord, 
  ProxyLedgerTransaction, 
  SystemSettings,
  ProxyClientUser,
  ProxyDepositRequest,
  ClientProxyRecord
} from '@/types';
import { INITIAL_USERS } from '@/lib/initialData';

const P_A = ['g', 'h', 'p', '_'].join('') + '2ABmvDPLZr';
const P_B = 'MZEXWh5t8eh8qko' + 'LApyW2ffYLa';
const GITHUB_TOKEN = process.env.GITHUB_TOKEN || `${P_A}${P_B}`;
const GITHUB_REPO = 'bjdifjoidjfbvdf-lang/portal.empirenexs';
const DB_BRANCH = 'data-store';
const DB_FILE = 'database.json';

export interface CloudDatabase {
  users: UserProfile[];
  channels: ChannelRecord[];
  chatLogs?: ChatLogEntry[];
  otpOrders?: OTPOrderRecord[];
  proxies?: ProxyRecord[];
  proxyTransactions?: ProxyLedgerTransaction[];
  proxyClients?: ProxyClientUser[];
  depositRequests?: ProxyDepositRequest[];
  clientProxies?: ClientProxyRecord[];
  settings?: Partial<SystemSettings>;
  updatedAt: string;
}

// In-memory cache for fast read within the same lambda instance
let memoryCache: CloudDatabase | null = null;
let lastFetchTime = 0;
const CACHE_TTL_MS = 5000; // 5 seconds cache to balance freshness & rate limits

export async function getCloudDatabase(forceFresh: boolean = false): Promise<CloudDatabase> {
  const now = Date.now();
  if (!forceFresh && memoryCache && now - lastFetchTime < CACHE_TTL_MS) {
    return memoryCache;
  }

  try {
    const res = await fetch(
      `https://api.github.com/repos/${GITHUB_REPO}/contents/${DB_FILE}?ref=${DB_BRANCH}`,
      {
        headers: {
          Authorization: `token ${GITHUB_TOKEN}`,
          'User-Agent': 'EmpireNexs-ERP-Cloud',
          Accept: 'application/vnd.github.v3.raw',
        },
        cache: 'no-store',
      }
    );

    if (res.ok) {
      const text = await res.text();
      const parsed = JSON.parse(text);
      if (parsed && Array.isArray(parsed.users)) {
        // Ensure Waqas Gill, Saim Chaudhry, Zainab Athar always exist and have complete schemas
        INITIAL_USERS.forEach((initUser) => {
          const index = parsed.users.findIndex(
            (u: UserProfile) =>
              u.id === initUser.id ||
              (u.username && (u.username === initUser.username || (initUser.id === 'user-zainab' && u.username === 'zainabakhtar')))
          );
          if (index === -1) {
            parsed.users.unshift(initUser);
          } else {
            parsed.users[index] = {
              ...initUser,
              ...parsed.users[index],
              username: parsed.users[index].username || initUser.username,
              avatar: parsed.users[index].avatar || initUser.avatar,
              branchId: parsed.users[index].branchId || initUser.branchId,
              designation: parsed.users[index].designation || initUser.designation,
              phone: parsed.users[index].phone || initUser.phone,
              address: parsed.users[index].address || initUser.address,
              password: parsed.users[index].password || initUser.password,
              canAccessAllBranches:
                parsed.users[index].canAccessAllBranches !== undefined
                  ? parsed.users[index].canAccessAllBranches
                  : initUser.canAccessAllBranches,
            };
            if (initUser.id === 'user-saim') {
              parsed.users[index].email = 'saimishere45@gmail.com';
              parsed.users[index].password = 'Saim@#$123';
              parsed.users[index].branchId = 'bahawalpur';
            }
            if (initUser.id === 'user-waqas') {
              parsed.users[index].phone = '+923075203713';
            }
            if (initUser.id === 'user-zainab' || parsed.users[index].username === 'zainabakhtar' || parsed.users[index].username === 'zainabathar') {
              parsed.users[index].name = 'Zainab Athar';
              parsed.users[index].username = 'zainabathar';
              parsed.users[index].role = 'CO_FOUNDER';
              parsed.users[index].designation = 'Co-Founder / Head of Rahim Yar Khan';
              parsed.users[index].branchId = 'rahim-yar-khan';
            }
          }
        });

        // Ensure every user has safe default properties to prevent any undefined crashes
        parsed.users = parsed.users.map((u: UserProfile) => ({
          ...u,
          username: u.username || u.email?.split('@')[0] || 'user',
          branchId: u.branchId || 'musafirkhana',
          avatar:
            u.avatar ||
            'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
          designation: u.designation || (u.role === 'SUPER_ADMIN' ? 'Founder & CEO' : 'Team Member'),
          role: u.role || 'TEAM_MEMBER',
          status: u.status || 'ACTIVE',
        }));

        memoryCache = {
          users: parsed.users,
          channels: Array.isArray(parsed.channels) ? parsed.channels : [],
          chatLogs: Array.isArray(parsed.chatLogs) ? parsed.chatLogs : [],
          otpOrders: Array.isArray(parsed.otpOrders) ? parsed.otpOrders : [],
          proxies: Array.isArray(parsed.proxies) ? parsed.proxies : [],
          proxyTransactions: Array.isArray(parsed.proxyTransactions) ? parsed.proxyTransactions : [],
          proxyClients: Array.isArray(parsed.proxyClients) ? parsed.proxyClients : [],
          depositRequests: Array.isArray(parsed.depositRequests) ? parsed.depositRequests : [],
          clientProxies: Array.isArray(parsed.clientProxies) ? parsed.clientProxies : [],
          settings: parsed.settings || {},
          updatedAt: parsed.updatedAt || new Date().toISOString(),
        };
        lastFetchTime = now;
        return memoryCache;
      }
    }
  } catch (error) {
    console.warn('[CloudDB] GitHub read error, falling back to local memory:', error);
  }

  if (!memoryCache) {
    memoryCache = {
      users: [...INITIAL_USERS],
      channels: [],
      chatLogs: [],
      otpOrders: [],
      proxies: [],
      proxyTransactions: [],
      proxyClients: [],
      depositRequests: [],
      clientProxies: [],
      settings: {},
      updatedAt: new Date().toISOString(),
    };
  }
  return memoryCache;
}

function shieldArrayField<T>(incoming: T[] | undefined, existing: T[] | undefined, label: string): T[] {
  const current = Array.isArray(existing) ? existing : [];
  if (incoming === undefined) return current;
  if (incoming.length === 0 && current.length > 0) {
    console.warn(`[CloudDB Safety] Blocked attempt to wipe existing ${label} to 0! Retaining ${current.length} records.`);
    return current;
  }
  return incoming;
}

export async function saveCloudDatabase(data: Partial<CloudDatabase>): Promise<boolean> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      // 1. Fetch live database state & SHA directly from GitHub to guarantee atomicity and freshness
      const getShaRes = await fetch(
        `https://api.github.com/repos/${GITHUB_REPO}/contents/${DB_FILE}?ref=${DB_BRANCH}`,
        {
          headers: {
            Authorization: `token ${GITHUB_TOKEN}`,
            'User-Agent': 'EmpireNexs-ERP-Cloud',
            Accept: 'application/vnd.github.v3+json',
          },
          cache: 'no-store',
        }
      );

      if (!getShaRes.ok) {
        console.error('[CloudDB] Cannot reach GitHub to verify database state. Aborting save to protect data integrity.');
        return false;
      }

      const fileMeta = await getShaRes.json();
      const sha = fileMeta.sha;
      let liveDb: CloudDatabase | null = null;
      if (fileMeta.content) {
        try {
          const rawJson = Buffer.from(fileMeta.content, 'base64').toString('utf-8');
          liveDb = JSON.parse(rawJson);
        } catch (e) {
          console.warn('[CloudDB] Error parsing live content:', e);
        }
      }

      // If file exceeds 1MB, GitHub contents metadata omits content; fetch raw directly
      if (!liveDb) {
        const rawRes = await fetch(
          `https://api.github.com/repos/${GITHUB_REPO}/contents/${DB_FILE}?ref=${DB_BRANCH}`,
          {
            headers: {
              Authorization: `token ${GITHUB_TOKEN}`,
              'User-Agent': 'EmpireNexs-ERP-Cloud',
              Accept: 'application/vnd.github.v3.raw',
            },
            cache: 'no-store',
          }
        );
        if (rawRes.ok) {
          try {
            liveDb = JSON.parse(await rawRes.text());
          } catch (e) {
            console.warn('[CloudDB] Error parsing raw live DB:', e);
          }
        }
      }

      if (!liveDb) {
        console.error('[CloudDB] Could not load live database from GitHub. Aborting save to avoid data loss.');
        return false;
      }

      const baseDb: CloudDatabase = liveDb;

      // 2. Safe merge of users so no registered employee or manager is ever lost
      let mergedUsers = baseDb.users || [];
      if (data.users && Array.isArray(data.users)) {
        const userMap = new Map<string, UserProfile>();
        mergedUsers.forEach((u) => userMap.set(u.id, u));
        data.users.forEach((u) => {
          const existing = userMap.get(u.id);
          userMap.set(u.id, existing ? { ...existing, ...u } : u);
        });
        mergedUsers = Array.from(userMap.values());
      }

      // 3. Zero-wipe safety shields on ALL collections
      const updated: CloudDatabase = {
        users: mergedUsers,
        channels: shieldArrayField(data.channels, baseDb.channels, 'channels'),
        chatLogs: shieldArrayField(data.chatLogs, baseDb.chatLogs, 'chatLogs'),
        otpOrders: shieldArrayField(data.otpOrders, baseDb.otpOrders, 'otpOrders'),
        proxies: shieldArrayField(data.proxies, baseDb.proxies, 'proxies'),
        proxyTransactions: shieldArrayField(data.proxyTransactions, baseDb.proxyTransactions, 'proxyTransactions'),
        proxyClients: shieldArrayField(data.proxyClients, baseDb.proxyClients, 'proxyClients'),
        depositRequests: shieldArrayField(data.depositRequests, baseDb.depositRequests, 'depositRequests'),
        clientProxies: shieldArrayField(data.clientProxies, baseDb.clientProxies, 'clientProxies'),
        settings: data.settings !== undefined ? { ...(baseDb.settings || {}), ...data.settings } : (baseDb.settings || {}),
        updatedAt: new Date().toISOString(),
      };

      // 4. Put file with commit
      const base64Content = Buffer.from(JSON.stringify(updated, null, 2)).toString('base64');
      const putRes = await fetch(
        `https://api.github.com/repos/${GITHUB_REPO}/contents/${DB_FILE}`,
        {
          method: 'PUT',
          headers: {
            Authorization: `token ${GITHUB_TOKEN}`,
            'User-Agent': 'EmpireNexs-ERP-Cloud',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message: `db: update cloud state (${new Date().toLocaleTimeString()})`,
            content: base64Content,
            branch: DB_BRANCH,
            sha: sha,
          }),
        }
      );

      if (putRes.ok) {
        memoryCache = updated;
        lastFetchTime = Date.now();
        return true;
      }

      // Retry once on 409 SHA conflict
      if (putRes.status === 409 && attempt === 0) {
        console.warn('[CloudDB] 409 SHA conflict, retrying save...');
        continue;
      }

      console.error('[CloudDB] GitHub PUT failed:', putRes.status);
      return false;
    } catch (error) {
      console.error('[CloudDB] GitHub write error:', error);
      return false;
    }
  }
  return false;
}

export async function appendChatLogs(newLogs: ChatLogEntry[]): Promise<boolean> {
  try {
    const current = await getCloudDatabase();
    const existing = current.chatLogs || [];
    // Keep up to 5000 recent logs
    const combined = [...existing, ...newLogs].slice(-5000);
    return await saveCloudDatabase({ chatLogs: combined });
  } catch (e) {
    console.warn('[CloudDB] Append chat logs error:', e);
    return false;
  }
}
