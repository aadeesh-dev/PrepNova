import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { webVitals, users } from '@/lib/db/schema';
import { authLimiter, checkDistributedRateLimit } from '@/lib/rate-limit';
import { eq, desc } from 'drizzle-orm';
import { auth } from '@/auth';

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown';
    const { success } = await checkDistributedRateLimit(ip, authLimiter);
    if (!success) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
    }

    const body = await req.json();
    const { name, value, rating, delta, id, navigationType, url, userAgent } = body;

    if (!name || value === undefined || !rating || delta === undefined || !id || !navigationType || !url || !userAgent) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const validMetrics = ['CLS', 'FID', 'LCP', 'TTFB', 'INP'];
    if (!validMetrics.includes(name)) {
      return NextResponse.json({ error: 'Invalid metric name' }, { status: 400 });
    }

    const validRatings = ['good', 'needs-improvement', 'poor'];
    if (!validRatings.includes(rating)) {
      return NextResponse.json({ error: 'Invalid rating' }, { status: 400 });
    }

    await db.insert(webVitals).values({
      name,
      value: value.toString(),
      rating,
      delta: delta.toString(),
      metricId: id,
      navigationType,
      url,
      userAgent,
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('Error storing Web Vitals:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const caller = await db.query.users.findFirst({
      where: eq(users.email, session.user.email),
      columns: { role: true },
    });
    if (!caller || caller.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const limit = parseInt(req.nextUrl.searchParams.get('limit') || '100');
    const metric = req.nextUrl.searchParams.get('metric');

    const metrics = metric
      ? await db.select().from(webVitals).where(eq(webVitals.name, metric)).orderBy(desc(webVitals.createdAt)).limit(limit)
      : await db.select().from(webVitals).orderBy(desc(webVitals.createdAt)).limit(limit);

    return NextResponse.json({ metrics }, { status: 200 });
  } catch (error) {
    console.error('Error fetching Web Vitals:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
