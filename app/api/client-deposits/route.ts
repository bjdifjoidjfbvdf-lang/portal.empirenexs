import { NextRequest, NextResponse } from 'next/server';
import { getCloudDatabase, saveCloudDatabase } from '@/lib/cloudDb';
import { ProxyDepositRequest, DEFAULT_PAYMENT_ACCOUNTS, PaymentAccountsConfig } from '@/types';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const clientId = searchParams.get('clientId');
    const all = searchParams.get('all') === 'true';

    const db = await getCloudDatabase(true);
    const deposits = db.depositRequests || [];
    
    // Ensure clean payment accounts with user's updated phone and title
    const rawAccounts: Partial<PaymentAccountsConfig> = db.settings?.paymentAccounts || {};
    // Delete any old SadaPay entries
    delete (rawAccounts as any).sadapayTitle;
    delete (rawAccounts as any).sadapayNumber;

    const paymentAccounts: PaymentAccountsConfig = {
      ...DEFAULT_PAYMENT_ACCOUNTS,
      ...rawAccounts,
      // Priority to user's updated 03095055785 and Muhammad Waqas
      easypaisaTitle: 'Muhammad Waqas',
      easypaisaNumber: '03095055785',
      jazzcashTitle: 'Muhammad Waqas',
      jazzcashNumber: '03095055785',
      usdToPkrRate: rawAccounts.usdToPkrRate && rawAccounts.usdToPkrRate !== 280 ? rawAccounts.usdToPkrRate : 295,
    };

    if (all) {
      return NextResponse.json({
        success: true,
        deposits: deposits.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
        paymentAccounts,
        clients: db.proxyClients || [],
      });
    }

    if (clientId) {
      const clientDeposits = deposits
        .filter((d) => d.clientId === clientId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      return NextResponse.json({
        success: true,
        deposits: clientDeposits,
        paymentAccounts,
      });
    }

    return NextResponse.json({
      success: true,
      paymentAccounts,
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
    const deposits = db.depositRequests || [];
    const clients = db.proxyClients || [];

    // 1. CLIENT SUBMIT DEPOSIT REQUEST
    if (action === 'submitDeposit') {
      const { clientId, amountUsd, amountPkr, method, transactionId, screenshotUrl, notes } = body;

      if (!clientId || !amountUsd || amountUsd <= 0 || !transactionId || !method) {
        return NextResponse.json(
          { success: false, error: 'Please enter a valid deposit amount, payment method and Transaction ID (TID).' },
          { status: 400 }
        );
      }

      const client = clients.find((c) => c.id === clientId);
      if (!client) {
        return NextResponse.json({ success: false, error: 'Client not found' }, { status: 404 });
      }

      // Check if this TID was already submitted to prevent duplicates
      const duplicate = deposits.find(
        (d) => d.transactionId.trim().toLowerCase() === transactionId.trim().toLowerCase() && d.status !== 'REJECTED'
      );
      if (duplicate) {
        return NextResponse.json(
          { success: false, error: 'A deposit with this Transaction ID has already been submitted.' },
          { status: 400 }
        );
      }

      const newDeposit: ProxyDepositRequest = {
        id: `dep_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        clientId: client.id,
        clientName: client.name,
        clientEmail: client.email,
        clientWhatsapp: client.whatsapp,
        amountUsd: Number(Number(amountUsd).toFixed(2)),
        amountPkr: Number(amountPkr) || Math.round(Number(amountUsd) * (db.settings?.paymentAccounts?.usdToPkrRate || DEFAULT_PAYMENT_ACCOUNTS.usdToPkrRate)),
        method,
        transactionId: transactionId.trim(),
        screenshotUrl: screenshotUrl || '',
        notes: notes || '',
        status: 'PENDING',
        createdAt: new Date().toISOString(),
      };

      const updatedDeposits = [newDeposit, ...deposits];
      await saveCloudDatabase({ depositRequests: updatedDeposits });

      return NextResponse.json({
        success: true,
        deposit: newDeposit,
        message: 'Deposit request submitted successfully! It will be credited once verified by CEO.',
      });
    }

    // 2. CEO / ADMIN APPROVE OR REJECT DEPOSIT
    if (action === 'reviewDeposit') {
      const { depositId, status, reviewedBy = 'Muhammad Waqas Gill (CEO)' } = body;

      if (!depositId || !['APPROVED', 'REJECTED'].includes(status)) {
        return NextResponse.json({ success: false, error: 'Invalid deposit review data' }, { status: 400 });
      }

      const depIndex = deposits.findIndex((d) => d.id === depositId);
      if (depIndex === -1) {
        return NextResponse.json({ success: false, error: 'Deposit request not found' }, { status: 404 });
      }

      const deposit = deposits[depIndex];
      if (deposit.status !== 'PENDING') {
        return NextResponse.json({ success: false, error: `This deposit is already ${deposit.status.toLowerCase()}.` }, { status: 400 });
      }

      deposit.status = status;
      deposit.reviewedAt = new Date().toISOString();
      deposit.reviewedBy = reviewedBy;

      let updatedClients = [...clients];

      // If approved, credit client's wallet
      if (status === 'APPROVED') {
        const clientIndex = updatedClients.findIndex((c) => c.id === deposit.clientId);
        if (clientIndex !== -1) {
          const currentBal = Number(updatedClients[clientIndex].walletBalance) || 0;
          updatedClients[clientIndex] = {
            ...updatedClients[clientIndex],
            walletBalance: Number((currentBal + Number(deposit.amountUsd)).toFixed(2)),
          };
        }
      }

      deposits[depIndex] = deposit;
      await saveCloudDatabase({
        depositRequests: deposits,
        proxyClients: updatedClients,
      });

      return NextResponse.json({
        success: true,
        deposit,
        message: status === 'APPROVED' ? `Deposit of $${deposit.amountUsd} approved and credited to wallet!` : 'Deposit request rejected.',
      });
    }

    // 3. CEO UPDATE PAYMENT ACCOUNTS & USD-PKR RATE
    if (action === 'updatePaymentAccounts') {
      const { paymentAccounts } = body;
      if (!paymentAccounts) {
        return NextResponse.json({ success: false, error: 'Payment accounts data required' }, { status: 400 });
      }

      const currentSettings = db.settings || {};
      const updatedSettings = {
        ...currentSettings,
        paymentAccounts: {
          ...DEFAULT_PAYMENT_ACCOUNTS,
          ...currentSettings.paymentAccounts,
          ...paymentAccounts,
        },
      };

      await saveCloudDatabase({ settings: updatedSettings });
      return NextResponse.json({
        success: true,
        paymentAccounts: updatedSettings.paymentAccounts,
        message: 'Payment accounts updated successfully.',
      });
    }

    // 4. CEO ADJUST CLIENT BALANCE MANUALLY
    if (action === 'adjustBalance') {
      const { clientId, newBalance } = body;
      const clientIndex = clients.findIndex((c) => c.id === clientId);
      if (clientIndex === -1) {
        return NextResponse.json({ success: false, error: 'Client not found' }, { status: 404 });
      }

      clients[clientIndex].walletBalance = Number(Number(newBalance).toFixed(2));
      await saveCloudDatabase({ proxyClients: clients });

      return NextResponse.json({
        success: true,
        client: clients[clientIndex],
        message: `Wallet balance adjusted to $${clients[clientIndex].walletBalance}`,
      });
    }

    return NextResponse.json({ success: false, error: 'Unknown action' }, { status: 400 });
  } catch (error: any) {
    console.error('[ClientDeposits] Error:', error);
    return NextResponse.json({ success: false, error: error.message || 'Internal server error' }, { status: 500 });
  }
}
