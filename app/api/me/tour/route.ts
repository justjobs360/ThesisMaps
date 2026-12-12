import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/admin-guard';
import { ensureUser } from '@/lib/repository/users';
import { supabaseAdmin } from '@/lib/supabase-server';
import { handleRouteError } from '@/lib/route-helpers';

// The tour columns arrive with migration 005. Until it's applied, report "don't
// know" rather than failing, and the client keeps using its browser-only flag.
function isMissingColumn(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return err.code === '42703' || err.code === 'PGRST204' || /tour_(seen_at|outcome)/.test(err.message ?? '');
}

// GET /api/me/tour — whether this account has finished or skipped the product tour
export async function GET(request: Request) {
  try {
    const decoded = await requireUser(request);
    await ensureUser(decoded);

    const { data, error } = await supabaseAdmin
      .from('users')
      .select('tour_seen_at, tour_outcome')
      .eq('id', decoded.uid)
      .maybeSingle();

    if (isMissingColumn(error)) return NextResponse.json({ seen: null });
    if (error) throw new Error(`tour read failed: ${error.message}`);

    const row = data as { tour_seen_at: string | null; tour_outcome: string | null } | null;
    return NextResponse.json({ seen: Boolean(row?.tour_seen_at), outcome: row?.tour_outcome ?? null });
  } catch (err) {
    return handleRouteError(err, 'me/tour/GET');
  }
}

const putSchema = z.object({ outcome: z.enum(['done', 'skipped']) });

// PUT /api/me/tour — record that the tour was finished or skipped
export async function PUT(request: Request) {
  try {
    const decoded = await requireUser(request);
    await ensureUser(decoded);
    const body = putSchema.parse(await request.json());

    const { error } = await supabaseAdmin
      .from('users')
      .update({ tour_seen_at: new Date().toISOString(), tour_outcome: body.outcome })
      .eq('id', decoded.uid);

    if (isMissingColumn(error)) return NextResponse.json({ stored: false });
    if (error) throw new Error(`tour write failed: ${error.message}`);
    return NextResponse.json({ stored: true });
  } catch (err) {
    return handleRouteError(err, 'me/tour/PUT');
  }
}
