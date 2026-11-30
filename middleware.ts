import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const host = (request.headers.get('host') || '').toLowerCase();
  const { pathname } = request.nextUrl;

  // Don't interfere with static assets, images, or API endpoints
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  // Detect proxy subdomain (e.g. proxy.empirenexs.com or proxy.localhost)
  const isProxySubdomain = host.startsWith('proxy.') || host.includes('proxy.empirenexs.com');

  if (isProxySubdomain) {
    // If they land on root or anything inside proxy subdomain, rewrite to /proxy-store
    if (pathname === '/' || pathname === '') {
      const url = request.nextUrl.clone();
      url.pathname = '/proxy-store';
      return NextResponse.rewrite(url);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
