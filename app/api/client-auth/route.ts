import { NextRequest, NextResponse } from 'next/server';
import { getCloudDatabase, saveCloudDatabase } from '@/lib/cloudDb';
import { ProxyClientUser } from '@/types';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, name, email, password, whatsapp, clientId } = body;

    const db = await getCloudDatabase();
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
      if (!clientId) {
        return NextResponse.json({ success: false, error: 'Client ID is required' }, { status: 400 });
      }

      const client = clients.find((c) => c.id === clientId);
      if (!client) {
        return NextResponse.json({ success: false, error: 'Client account not found' }, { status: 404 });
      }

      const { password: _, ...clientData } = client;
      return NextResponse.json({
        success: true,
        client: clientData,
      });
    }

    return NextResponse.json({ success: false, error: 'Unknown action' }, { status: 400 });
  } catch (error: any) {
    console.error('[ClientAuth] Error:', error);
    return NextResponse.json({ success: false, error: error.message || 'Internal server error' }, { status: 500 });
  }
}
