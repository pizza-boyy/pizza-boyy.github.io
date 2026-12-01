import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';

const allowedOrigins = new Set([
  'https://pizza-boyy.github.io',
  'http://127.0.0.1:5500',
  'http://localhost:5500',
  'http://127.0.0.1:5501',
  'http://localhost:5501',
  'http://127.0.0.1:5502',
  'http://localhost:5502',
  'http://127.0.0.1:5503',
  'http://localhost:5503'
]);

function corsHeaders(origin: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Headers':
      'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
    'Content-Type': 'application/json'
  };

  if (origin && allowedOrigins.has(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }

  return headers;
}

function reply(
  status: number,
  body: Record<string, unknown>,
  origin: string | null
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: corsHeaders(origin)
  });
}

serve(async (req: Request) => {
  const origin = req.headers.get('origin');

  // Le richieste OPTIONS devono ricevere CORS solo da origini autorizzate.
  if (!origin || !allowedOrigins.has(origin)) {
    return reply(403, { error: 'Origine non autorizzata' }, origin);
  }

  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      status: 200,
      headers: corsHeaders(origin)
    });
  }

  if (req.method !== 'POST') {
    return reply(405, { error: 'Metodo non consentito' }, origin);
  }

  try {
    const body = await req.json();

    if (
      !body ||
      !['accepted', 'rejected'].includes(body.choice)
    ) {
      return reply(400, { error: 'Scelta non valida' }, origin);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !serviceRoleKey) {
      throw new Error('Configurazione Supabase mancante');
    }

    const ip =
      req.headers.get('cf-connecting-ip') ||
      req.headers.get('x-real-ip') ||
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      null;

    const admin = createClient(supabaseUrl, serviceRoleKey);

    const {
      data: rateAllowed,
      error: rateError
    } = await admin.rpc('pb_consume_public_rate_limit', {
      p_ip: ip || 'unknown'
    });

    if (rateError) {
      console.error('RECORD CONSENT RATE LIMIT ERROR:', rateError);
      throw rateError;
    }

    if (!rateAllowed) {
      return reply(429, {
        error: 'Troppe richieste. Riprova più tardi.'
      }, origin);
    }

    const { error: insertError } = await admin
      .from('pb_consent_logs')
      .insert({
        choice: body.choice,
        policy_version: 1,
        ip_address: ip
      });

    if (insertError) {
      console.error('RECORD CONSENT INSERT ERROR:', insertError);
      throw insertError;
    }

    return reply(200, { ok: true }, origin);
  } catch (error) {
    console.error('RECORD CONSENT ERROR:', error);

    return reply(500, {
      error: 'Impossibile registrare la preferenza'
    }, origin);
  }
});
