// app/api/user/route.ts
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export async function GET(request: NextRequest) {
  // const remoteUser = request.headers.get('remote-user');
  const user =
  request.headers.get('remote-user') ??
  request.headers.get('x-remote-user') ??
  request.headers.get('x-authenticated-user');
  return NextResponse.json({ user });
}
