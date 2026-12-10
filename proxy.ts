import { jwtVerify } from 'jose';
import { NextRequest, NextResponse } from 'next/server';
import { currentLockdownRole, isSiteLocked } from './lib/server/siteLockdown';

const cookieName = 'atiers_session';
const adminRoles = new Set(['Tiertester', 'Manager', 'Senior Manager', 'Admin', 'Tech Admin', 'Owner']);
const lockdownRoles = new Set(['Owner', 'Tech Admin']);
const lockdownMessage = 'Ведутся технические работы. Обнаружена уязвимость!';
const secret = new TextEncoder().encode(process.env.JWT_SECRET || 'local-dev-secret-change-before-deploy-atiers');

const publicDuringLockdown = new Set([
  '/api/auth/login',
  '/api/auth/logout',
  '/api/auth/me',
]);

type SessionInfo = { id: number | null; role: string | null };

async function sessionInfo(request: NextRequest): Promise<SessionInfo> {
  try {
    const token = request.cookies.get(cookieName)?.value;
    if (!token) return { id: null, role: null };
    const { payload } = await jwtVerify(token, secret);
    const id = Number(payload.sub);
    return {
      id: Number.isFinite(id) ? id : null,
      role: typeof payload.role === 'string' ? payload.role : null,
    };
  } catch {
    return { id: null, role: null };
  }
}

async function canBypassLockdown(session: SessionInfo) {
  if (!session.id) return false;
  const freshRole = await currentLockdownRole(session.id);
  return lockdownRoles.has(freshRole ?? '');
}

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isMaintenancePage = pathname === '/maintenance' || pathname.startsWith('/maintenance/');
  const isApi = pathname.startsWith('/api/');
  const session = await sessionInfo(request);

  if (!isMaintenancePage) {
    const locked = await isSiteLocked();
    if (locked && !publicDuringLockdown.has(pathname) && !(await canBypassLockdown(session))) {
      if (isApi) {
        return NextResponse.json(
          { error: lockdownMessage, locked: true },
          { status: 503, headers: { 'Cache-Control': 'no-store' } },
        );
      }
      return NextResponse.rewrite(new URL('/maintenance', request.url), {
        status: 503,
        headers: { 'Cache-Control': 'no-store' },
      });
    }
  }

  // The admin area keeps its normal role guard whenever the site is open (and
  // for the Owner / Tech Admin who can still browse while it is locked).
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    if (!session.role || !adminRoles.has(session.role)) {
      return new NextResponse('Forbidden', { status: 403 });
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/|favicon.ico|images/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|txt|xml|woff2?)$).*)',
  ],
};
