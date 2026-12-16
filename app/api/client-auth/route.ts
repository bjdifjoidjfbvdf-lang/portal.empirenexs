import { NextRequest, NextResponse } from 'next/server';
import { getCloudDatabase, saveCloudDatabase } from '@/lib/cloudDb';
import { ProxyClientUser } from '@/types';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, name, email, password, whatsapp, clientId, clientEmail } = body;

    const db = await getCloudDatabase(true);
    const clients = db.proxyClients || [];

    // 1. REGISTER
    if (action === 'register') {
      if (!name || !email || !password) {
        return NextResponse.json({ success: false, error: 'Name, email and password are required' }, { status: 400 });
      }

      const cleanEmail = email.trim().toLowerCase();
      const existing = clients.find((c) => c.email.toLowerCase() === cleanEmail);
      if (existing) {
        return NextResponse.json({ success: false, error: 'An account with this email already exists. Please log in.' }, { status: 400 });
      }

      const newClient: ProxyClientUser = {
        id: `client_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        name: name.trim(),
        email: cleanEmail,
        password: password.trim(),
        whatsapp: (whatsapp || '').trim(),
        walletBalance: 0,
        status: 'ACTIVE',
        createdAt: new Date().toISOString(),
      };

      const updatedClients = [...clients, newClient];
      await saveCloudDatabase({ proxyClients: updatedClients });

      const { password: _, ...clientData } = newClient;
      return NextResponse.json({
        success: true,
        client: clientData,
        message: 'Account created successfully! Please add funds to your wallet to start purchasing proxies.',
      });
    }

    // 2. LOGIN
    if (action === 'login') {
      if (!email || !password) {
        return NextResponse.json({ success: false, error: 'Email and password are required' }, { status: 400 });
      }

      const cleanEmail = email.trim().toLowerCase();
      const client = clients.find((c) => c.email.toLowerCase() === cleanEmail);

      if (!client || client.password !== password.trim()) {
        return NextResponse.json({ success: false, error: 'Invalid email or password. Please try again.' }, { status: 401 });
      }

      if (client.status === 'BLOCKED') {
        return NextResponse.json({ success: false, error: 'Your account has been suspended. Please contact support.' }, { status: 403 });
      }

      const { password: _, ...clientData } = client;
      return NextResponse.json({
        success: true,
        client: clientData,
      });
    }

    // 3. GET / REFRESH ME
    if (action === 'me') {
      if (!clientId && !clientEmail) {
        return NextResponse.json({ success: false, error: 'Client ID is required' }, { status: 400 });
      }

      const cleanEmailLookup = (clientEmail || '').trim().toLowerCase();
      const client = clients.find(
        (c) => c.id === clientId || (cleanEmailLookup && c.email.toLowerCase() === cleanEmailLookup)
      );
      if (!client) {
        return NextResponse.json({ success: false, error: 'Client account not found' }, { status: 404 });
      }

      const { password: _, ...clientData } = client;
      return NextResponse.json({
        success: true,
        client: clientData,
      });
    }

    // 4. FORGOT PASSWORD - SEND OTP
    if (action === 'sendForgotOtp') {
      if (!email) {
        return NextResponse.json({ success: false, error: 'Email address is required.' }, { status: 400 });
      }
      const cleanEmail = email.trim().toLowerCase();
      const client = clients.find((c) => c.email.toLowerCase() === cleanEmail);
      if (!client) {
        return NextResponse.json({ success: false, error: 'No account found with this email address.' }, { status: 404 });
      }

      // Forward to /api/auth/send-otp on the same origin
      const origin = req.nextUrl.origin;
      const otpRes = await fetch(`${origin}/api/auth/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'send', email: cleanEmail, purpose: 'proxy_store_reset' }),
      });
      const otpData = await otpRes.json();
      return NextResponse.json({
        success: otpData.success !== false,
        message: otpData.message || `A 6-digit OTP has been sent to ${cleanEmail}.`,
        otp: otpData.otp,
      });
    }

    // 5. FORGOT PASSWORD - VERIFY OTP & RESET PASSWORD
    if (action === 'resetPassword') {
      const { otp, newPassword } = body;
      if (!email || !otp || !newPassword) {
        return NextResponse.json({ success: false, error: 'Email, OTP code, and new password are required.' }, { status: 400 });
      }
      if (newPassword.trim().length < 4) {
        return NextResponse.json({ success: false, error: 'Password must be at least 4 characters.' }, { status: 400 });
      }

      const cleanEmail = email.trim().toLowerCase();
      const clientIndex = clients.findIndex((c) => c.email.toLowerCase() === cleanEmail);
      if (clientIndex === -1) {
        return NextResponse.json({ success: false, error: 'No account found with this email.' }, { status: 404 });
      }

      const origin = req.nextUrl.origin;
      const verifyRes = await fetch(`${origin}/api/auth/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify', email: cleanEmail, otp: otp.trim(), purpose: 'proxy_store_reset' }),
      });
      const verifyData = await verifyRes.json();
      if (!verifyRes.ok || !verifyData.success) {
        return NextResponse.json({ success: false, error: verifyData.message || 'Invalid or expired OTP code.' }, { status: 400 });
      }

      clients[clientIndex] = {
        ...clients[clientIndex],
        password: newPassword.trim(),
      };
      await saveCloudDatabase({ proxyClients: clients });

      return NextResponse.json({
        success: true,
        message: 'Password updated successfully! You can now sign in with your new password.',
      });
    }

    return NextResponse.json({ success: false, error: 'Unknown action' }, { status: 400 });
  } catch (error: any) {
    console.error('[ClientAuth] Error:', error);
    return NextResponse.json({ success: false, error: error.message || 'Internal server error' }, { status: 500 });
  }
}
