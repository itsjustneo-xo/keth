// app/api/notifications/route.ts
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export async function GET() {
  // Replace with DB call; here’s mock:
  const data = [
    {
      id: '1',
      title: 'Solution1',
      desc: 'Solution1',
      time: '2m',
      unread: true,
      type: 'info',
    },
    {
      id: '2',
      title: 'Solution2',
      desc: 'Solution2',
      time: '15m',
      unread: true,
      type: 'warning',
    },
    {
      id: '3',
      title: 'Solution3',
      desc: 'Solution3',
      time: '1h',
      unread: false,
      type: 'success',
    },
  ];
  return NextResponse.json(data);
}
