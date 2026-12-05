import { jwtVerify } from 'jose';
import { NextRequest, NextResponse } from 'next/server';

const cookieName = 'atiers_session';
const allowedRoles = new Set(['Tiertester', 'Manager', 'Senior Manager', 'Admin', 'Tech Admin', 'Owner']);
const secret = new TextEncoder().encode(process.env.JWT_SECRET || 'local-dev-secret-change-before-deploy-atiers');

export async function proxy(request: NextRequest) {
  try {
    const token = request.cookies.get(cookieName)?.value;
    if (!token) return new NextResponse('Forbidden', { status: 403 });
    const { payload } = await jwtVerify(token, secret);
    if (typeof payload.role !== 'string' || !allowedRoles.has(payload.role)) return new NextResponse('Forbidden', { status: 403 });
    return NextResponse.next();
  } catch { return new NextResponse('Forbidden', { status: 403 }); }
}

export const config = { matcher: ['/admin/:path*'] };
