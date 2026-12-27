export type BranchId = 'bahawalpur' | 'rahim-yar-khan' | 'musafirkhana' | 'all';

export interface Branch {
  id: BranchId;
  name: string;
  code: string;
  head: string;
  role: string;
  city: string;
  color: string;
  stats: {
    totalChannels: number;
    activeVideos: number;
    teamCount: number;
    monthlyOutput: number;
  };
}

export type UserRole = 'SUPER_ADMIN' | 'CO_FOUNDER' | 'BRANCH_HEAD' | 'TEAM_MEMBER';

export interface UserProfile {
  id: string;
  name: string;
  username: string; // Unique username (e.g. waqasgill, mubashir_editor)
  email: string;
  password?: string;
  phone?: string; // WhatsApp / Contact
  address?: string; // Physical address / City
  role: UserRole;
  designation: string;
  branchId: BranchId;
  avatar: string;
  canAccessAllBranches: boolean;
  status: 'ACTIVE' | 'PENDING' | 'REJECTED' | 'RESTRICTED' | 'SUSPENDED';
  joiningType?: 'PERCENTAGE' | 'SALARY';
  joinedAt?: string;
  emailVerified?: boolean;
  personalGoogleSheetUrl?: string;
  personalGoogleSheetWebhookUrl?: string;
  personalGoogleSheetApiKey?: string;
  lastSheetSync?: string;
  syncedChannelsCount?: number;
  canBuyProxies?: boolean;
  unlimitedOtp?: boolean;
}

export function hasUnlimitedOtpAccess(
  user?: Pick<UserProfile, 'role' | 'email' | 'unlimitedOtp'> | null
): boolean {
  if (!user) return false;
  if (user.role === 'SUPER_ADMIN' || user.role === 'CO_FOUNDER' || user.role === 'BRANCH_HEAD') {
    return true;
  }
  if (user.unlimitedOtp) return true;
  return (user.email || '').trim().toLowerCase() === 'abidakmal891@gmail.com';
}

export interface ChannelRecord {
  id: string;
  nameAndLink: string;
  channelName: string;
  channelUrl: string;
  status: 'Active' | 'Monetized' | 'In Review' | 'Suspended' | 'Warmup' | 'Sold' | 'Demonetized' | 'WT Done' | 'For Sale';
  email: string;
  password: string;
  twoFactor: string;
  managedBy: string;
  managerMail: string;
  backupCodes: string;
  createdNumber: string;
  pubId: string;
  owner: string;
  branchId: BranchId;
  ip: string;
  niche: string;
  subscribers?: string;
  notes?: string;
  updatedAt: string;
  userId?: string;
  monetizedAt?: string;
  soldAt?: string;
  salePrice?: number;
  saleCurrency?: 'PKR' | 'USD';
  soldTo?: string;
  demonetizedAt?: string;
  issueReason?: string;
  personalSheetUrl?: string;
}

export interface NicheVideoItem {
  id: string;
  videoNo: number;
  topicTitle: string;
  scriptWriter: string;
  scriptDocLink: string;
  voiceoverArtist: string;
  voiceoverAudioLink: string;
  videoEditor: string;
  videoDriveLink: string;
  thumbnailDesigner: string;
  thumbnailLink: string;
  status: 'Idea' | 'Scripting' | 'Voiceover' | 'Video Editing' | 'Thumbnail' | 'Review' | 'Scheduled' | 'Published';
  uploadDate: string;
  finalVideoLink: string;
  branchId: BranchId;
  nicheName: string;
  notes?: string;
  claimedBy?: string;
  claimedDate?: string;
}

export interface NicheTab {
  id: string;
  name: string;
  slug: string;
  iconName?: string;
  description: string;
  branchId: BranchId;
  videos: NicheVideoItem[];
}

export interface NicheClaimRecord {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  nicheTabId: string;
  nicheName: string;
  videoNo: number;
  topicTitle: string;
  scriptDocLink: string;
  claimedAt: string; // ISO date string
}

export interface AIChatMessage {
  id: string;
  sender: 'user' | 'assistant' | 'system';
  senderName: string;
  text: string;
  timestamp: string;
  userId?: string;
  userEmail?: string;
  createdAt?: string;
  actionTaken?: string;
  showOtpForm?: boolean;
  otpFormDefaults?: {
    channelUrl?: string;
    channelGmail?: string;
  };
  fetchedItems?: {
    type: 'channel' | 'niche' | 'doc' | 'credential';
    title: string;
    details?: string;
    link?: string;
  }[];
}

export interface ChatLogEntry {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userRole?: string;
  branchId?: string;
  sender: 'user' | 'assistant' | 'system';
  text: string;
  timestamp: string;
  createdAt: string;
  month: string; // e.g. "2026-10"
}

export interface OTPOrderRecord {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  branchId: BranchId;
  channelName: string;
  channelUrl: string; // Mandatory channel link
  channelGmail?: string;
  phoneNumber: string;
  provider: 'Hero-SMS' | 'SMS-Activate' | '5SIM' | 'SMSPool';
  country: string;
  otpCode: string | null;
  status: 'PENDING_OTP' | 'COMPLETED' | 'EXPIRED' | 'CANCELLED';
  cost: string;
  createdAt: string;
  expiresAt: number;
}

export interface ProxyRecord {
  id: string;
  proxy6Id?: string;
  userId: string;
  userName: string;
  userEmail: string;
  branchId: BranchId;
  ip: string;
  port: string | number;
  user: string;
  pass: string;
  type: 'http' | 'socks';
  country: string;
  version: 'ipv4' | 'ipv6' | 'shared';
  assignedChannelName: string;
  assignedChannelUrl?: string;
  costUsd: number;
  periodDays?: number;
  renewCount?: number;
  lastRenewedAt?: string;
  status: 'ACTIVE' | 'EXPIRED' | 'RENEWED';
  createdAt: string;
  expiresAt: string;
}

export interface ProxyPeriodOption {
  days: number;
  label: string;
  priceUsd: number;
  baseCostUsd: number;
}

export const PROXY_PERIOD_OPTIONS: ProxyPeriodOption[] = [
  { days: 3, label: '3 Days', priceUsd: 0.25, baseCostUsd: 0.15 },
  { days: 7, label: '7 Days', priceUsd: 0.50, baseCostUsd: 0.35 },
  { days: 14, label: '14 Days', priceUsd: 1.00, baseCostUsd: 0.70 },
  { days: 28, label: '28 Days', priceUsd: 2.00, baseCostUsd: 1.40 },
];

export type ProxyTransactionType =
  | 'PROXY_PURCHASE'
  | 'PROXY_RENEWAL'
  | 'PAYMENT_RECEIVED'
  | 'MANUAL_ADJUSTMENT';

export interface ProxyLedgerTransaction {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  branchId: BranchId;
  type: ProxyTransactionType;
  chargeAmount: number; // Amount billed to member (e.g. 0.50, 1.00, 2.00)
  paidAmount: number;   // Amount paid by member to Waqas (reduces dues)
  netChange: number;    // chargeAmount - paidAmount (+ increases due, - decreases due)
  balanceAfter?: number;
  description: string;
  channelName?: string;
  proxyId?: string;
  proxyIp?: string;
  periodDays?: number;
  paymentMethod?: 'CASH' | 'EASYPAISA' | 'JAZZCASH' | 'BANK_TRANSFER' | 'OTHER';
  notes?: string;
  recordedBy: string;   // 'Waqas Gill (CEO)' or 'System (Auto)'
  createdAt: string;
}

export interface UserProxyKhata {
  userId: string;
  userName: string;
  userEmail: string;
  branchId: BranchId;
  totalCharged: number;
  totalPaid: number;
  balanceDue: number; // totalCharged - totalPaid. >0 = Unpaid Dues, <0 = Advance, 0 = Settled
  totalProxiesBought: number;
  activeProxiesCount: number;
  lastPaymentDate?: string;
  lastTransactionDate?: string;
}

export interface SystemSettings {
  geminiApiKey: string;
  googleSheetChannelsUrl: string;
  googleSheetNichesUrl: string;
  autoSyncIntervalMinutes: number;
  aiSystemPrompt: string;
  smsProvider: 'Hero-SMS' | 'SMS-Activate' | '5SIM' | 'SMSPool';
  smsApiKey: string;
  smsBalance: number;
  dailyNumberLimitPerUser: number;
  dailyNicheLimitPerUser: number;
  heroSmsApiKey: string;
  googleSheetsDispatcherWebhookUrl?: string;
  proxy6ApiKey?: string;
  proxyBalance?: number;
  paymentAccounts?: PaymentAccountsConfig;
}

// =============================================================================
// PUBLIC PROXY STORE & PREPAID WALLET SCHEMAS (proxy.empirenexs.com)
// =============================================================================

export interface ProxyClientUser {
  id: string;
  name: string;
  email: string;
  password: string;
  whatsapp: string;
  walletBalance: number; // in USD
  status: 'ACTIVE' | 'BLOCKED';
  createdAt: string;
}

export interface ProxyDepositRequest {
  id: string;
  clientId: string;
  clientName: string;
  clientEmail: string;
  clientWhatsapp?: string;
  amountUsd: number;
  amountPkr: number;
  method: 'EASYPAISA' | 'JAZZCASH' | 'SADAPAY' | 'BANK_TRANSFER' | 'USDT';
  transactionId: string;
  screenshotUrl?: string;
  notes?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  createdAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
}

export interface ClientProxyRecord {
  id: string;
  clientId: string;
  clientName: string;
  clientEmail: string;
  proxy6Id: string;
  ip: string;
  port: number;
  user: string;
  pass: string;
  type: 'http' | 'socks';
  country: string;
  periodDays: number;
  costUsd: number;
  status: 'ACTIVE' | 'EXPIRED';
  createdAt: string;
  expiresAt: string;
  lastRenewedAt?: string;
}

export interface PaymentAccountsConfig {
  easypaisaTitle: string;
  easypaisaNumber: string;
  jazzcashTitle: string;
  jazzcashNumber: string;
  sadapayTitle?: string;
  sadapayNumber?: string;
  bankName: string;
  bankTitle: string;
  bankIban: string;
  usdtAddress: string;
  usdtNetwork: string;
  usdToPkrRate: number;
}

export const DEFAULT_PAYMENT_ACCOUNTS: PaymentAccountsConfig = {
  easypaisaTitle: 'Muhammad Waqas',
  easypaisaNumber: '03095055785',
  jazzcashTitle: 'Muhammad Waqas',
  jazzcashNumber: '03095055785',
  bankName: 'Meezan Bank Limited',
  bankTitle: 'Muhammad Waqas',
  bankIban: 'PK60MEZN0000000000000000',
  usdtAddress: 'TXxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
  usdtNetwork: 'TRC-20 (Tron)',
  usdToPkrRate: 295,
};

export interface NicheSheetItem {
  id: string;
  rowNumber: number;
  url: string;
  title: string;
  channelName: string;
  category: string;
  tabName?: string;
  tabGid?: string;
  type: 'channel' | 'video';
  tags: string[];
  description: string;
  directTabUrl?: string;
}
