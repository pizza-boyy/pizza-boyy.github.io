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

const corsHeaders = (origin: string | null) => {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Headers':
      'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
    'Content-Type': 'application/json'
  };

  // Restituisce Access-Control-Allow-Origin solo per origini autorizzate.
  if (origin && allowedOrigins.has(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }

  return headers;
};

const reply = (
  status: number,
  body: Record<string, unknown>,
  origin: string | null
) => new Response(JSON.stringify(body), {
  status,
  headers: corsHeaders(origin)
});

const clean = (v: unknown, max = 160) =>
  typeof v === 'string' &&
  v.trim().length > 0 &&
  v.trim().length <= max;

const phone = (v: unknown) =>
  typeof v === 'string' &&
  /^[+0-9 ()-]{6,25}$/.test(v.trim());

type AuthMethodClaim = {
  method?: string;
  timestamp?: number | string;
};

function decodeTokenClaims(token: string): any | null {
  try {
    const parts = token.split('.');

    if (parts.length !== 3) return null;

    let encoded = parts[1]
      .replace(/-/g, '+')
      .replace(/_/g, '/');

    encoded += '='.repeat((4 - encoded.length % 4) % 4);

    return JSON.parse(atob(encoded));
  } catch {
    return null;
  }
}

function getRecentOtpTime(token: string): number {
  const claims = decodeTokenClaims(token);

  if (!claims) return 0;

  const methods = claims.amr as AuthMethodClaim[] | undefined;

  if (!Array.isArray(methods)) return 0;

  const allowedMethods = [
    'otp',
    'email/signup',
    'magiclink',
    'email'
  ];

  const validMethods = methods
    .filter((entry) =>
      allowedMethods.includes(String(entry?.method || '').toLowerCase())
    )
    .map((entry) => ({
      method: String(entry.method),
      timestamp: Number(entry.timestamp || claims.auth_time)
    }))
    .filter((entry) =>
      Number.isFinite(entry.timestamp) &&
      entry.timestamp > 0
    );

  if (!validMethods.length) return 0;

  // Prende la verifica OTP più recente.
  validMethods.sort((a, b) => b.timestamp - a.timestamp);

  return validMethods[0].timestamp;
}

serve(async req => {
  const origin = req.headers.get('origin');

  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      status: 200,
      headers: corsHeaders(origin)
    });
  }

  if (!origin || !allowedOrigins.has(origin)) {
    return reply(403, {
      error: 'Origine non autorizzata'
    }, origin);
  }

  if (req.method !== 'POST') {
    return reply(405, {
      error: 'Metodo non consentito'
    }, origin);
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !serviceKey) {
      console.error('Configurazione Supabase mancante.');

      return reply(500, {
        error: 'Configurazione server incompleta.'
      }, origin);
    }

    const ip =
      req.headers.get('cf-connecting-ip') ||
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      'unknown';

    const admin = createClient(supabaseUrl, serviceKey);

    // RATE LIMIT

    const {
      data: allowed,
      error: rateError
    } = await admin.rpc('pb_consume_public_rate_limit', {
      p_ip: ip
    });

    if (rateError) {
      console.error('RATE LIMIT ERROR:', rateError);
      throw rateError;
    }

    if (!allowed) {
      return reply(429, {
        error: 'Troppe richieste. Riprova tra qualche minuto.'
      }, origin);
    }

    const body = await req.json();

    if (
      !body ||
      !['order', 'booking'].includes(body.type) ||
      !body.payload ||
      typeof body.payload !== 'object' ||
      Array.isArray(body.payload)
    ) {
      return reply(400, {
        error: 'Richiesta non valida'
      }, origin);
    }

    const p = body.payload;

    // AUTENTICAZIONE EMAIL

    const authHeader = req.headers.get('authorization') || '';

    const accessToken = authHeader
      .replace(/^Bearer\s+/i, '')
      .trim();

    const publicKey =
      Deno.env.get('SUPABASE_ANON_KEY') ||
      Deno.env.get('SUPABASE_PUBLISHABLE_KEY');

    if (!accessToken || !publicKey) {
      return reply(401, {
        error: 'Token di autenticazione mancante. Verifica la tua email.'
      }, origin);
    }

    const authClient = createClient(
      supabaseUrl,
      publicKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false
        }
      }
    );

    const {
      data: authData,
      error: authError
    } = await authClient.auth.getUser(accessToken);

    if (authError) {
      console.error('AUTH ERROR:', {
        message: authError.message,
        status: authError.status,
        name: authError.name
      });

      return reply(401, {
        error: 'SESSIONE_NON_VALIDA: ' + authError.message
      }, origin);
    }

    const user = authData.user;

    if (!user?.email) {
      return reply(401, {
        error: 'EMAIL_SESSIONE_MANCANTE'
      }, origin);
    }

    if (!user.email_confirmed_at) {
      return reply(401, {
        error: 'EMAIL_NON_CONFERMATA'
      }, origin);
    }

    const userEmail = user.email.trim().toLowerCase();

    const payloadEmail = String(p.email || '')
      .trim()
      .toLowerCase();

    if (userEmail !== payloadEmail) {
      return reply(401, {
        error: 'EMAIL_DIVERSA_DALLA_SESSIONE'
      }, origin);
    }

    // CONTROLLO TIMESTAMP OTP

    const claims = decodeTokenClaims(accessToken);

    const authTime = getRecentOtpTime(accessToken);

    // Diagnostica: non registra mai il token completo.
    console.log('AUTH TIME DEBUG:', {
      authTime,
      tokenIssuedAt: claims?.iat ?? null,
      authTimeClaim: claims?.auth_time ?? null,
      amrMethods: Array.isArray(claims?.amr)
        ? claims.amr.map((entry: AuthMethodClaim) => ({
            method: entry.method,
            timestamp: entry.timestamp
          }))
        : null
    });

    if (!authTime) {
      return reply(401, {
        error: 'VERIFICA_OTP_NON_RILEVATA: effettua nuovamente la verifica email.'
      }, origin);
    }

    const elapsed = Date.now() / 1000 - authTime;

    if (elapsed < -60) {
      return reply(401, {
        error: 'TOKEN_CON_DATA_NON_VALIDA'
      }, origin);
    }

    if (elapsed > 600) {
      return reply(401, {
        error: 'SESSIONE_SCADUTA: verifica nuovamente la tua email.'
      }, origin);
    }

    // CONTROLLO ORDINE

    if (body.type === 'order') {

      if (
        !clean(p.customer, 120) ||
        !phone(p.phone) ||
        !clean(p.email, 254) ||
        !/^\S+@\S+\.\S+$/.test(p.email) ||
        !Array.isArray(p.items) ||
        p.items.length < 1 ||
        p.items.length > 30
      ) {
        return reply(400, {
          error: 'Articolo non disponibile.'
        }, origin);
      }

      if (!['delivery', 'pickup'].includes(p.mode)) {
        return reply(400, {
          error: 'Modalità ordine non valida'
        }, origin);
      }

      if (p.mode === 'delivery' && (!clean(p.address, 240) || !clean(p.city, 80))) {
        return reply(400, { error: 'Inserisci via, numero civico e città per la consegna.' }, origin);
      }

      if (JSON.stringify(body).length > 16000) {
        return reply(413, {
          error: 'Richiesta troppo grande'
        }, origin);
      }

      const names = [
        ...new Set(
          p.items.map((item: any) =>
            String(item?.name || '').trim()
          )
        )
      ];

      if (p.items.some((item: any) =>
        !clean(item.name, 100) ||
        !Number.isInteger(Number(item.qty)) ||
        Number(item.qty) < 1 ||
        Number(item.qty) > 30 ||
        String(item.removed || '').length > 500 ||
        String(item.allergies || '').length > 500 ||
        String(item.notes || '').length > 500
      )) {
        return reply(400, {
          error: 'Prodotto o quantità non validi'
        }, origin);
      }

      const {
        data: catalog,
        error: catalogError
      } = await admin
        .from('pb_products')
        .select('name,price,active')
        .in('name', names)
        .eq('active', true);

      if (catalogError) {
        console.error('CATALOG ERROR:', catalogError);
        throw catalogError;
      }

      let computed = 0;

      for (const item of p.items) {
        const product = catalog?.find((x: any) =>
          x.name.trim().toLocaleLowerCase('it') ===
          String(item.name).trim().toLocaleLowerCase('it')
        );

        if (!product) {
          return reply(400, {
            error: 'Uno o più articoli non sono presenti nel catalogo o non sono disponibili.'
          }, origin);
        }

        const unit = Number(product.price);

        if (
          !Number.isFinite(unit) ||
          unit < 0 ||
          unit > 500
        ) {
          return reply(400, {
            error: 'Prezzo articolo non valido'
          }, origin);
        }

        if (Number(item.price) !== unit) {
          return reply(400, {
            error: 'Prezzo articolo modificato. Aggiorna il carrello.'
          }, origin);
        }

        computed += unit * Number(item.qty);
      }

      const subtotal = Number(p.subtotal ?? p.total);
      const discount = Number(p.discount || 0);
      const total = Number(p.total);

      if (
        !Number.isFinite(subtotal) ||
        !Number.isFinite(discount) ||
        !Number.isFinite(total) ||
        subtotal < 0 ||
        discount < 0 ||
        Math.abs(computed - subtotal) > 0.02 ||
        total > 2000
      ) {
        return reply(400, {
          error: 'Totale ordine non coerente'
        }, origin);
      }

      // CONTROLLO CODICE SCONTO

      let verifiedDiscount = 0;

      if (p.promoCode) {
        const {
          data: promo,
          error: promoError
        } = await admin
          .from('pb_discounts')
          .select('kind,amount,active,starts_at,ends_at')
          .eq('code', String(p.promoCode).toUpperCase())
          .eq('active', true)
          .maybeSingle();

        if (promoError) {
          console.error('PROMO ERROR:', promoError);
          throw promoError;
        }

        const now = Date.now();

        if (
          !promo ||
          (promo.starts_at &&
            new Date(promo.starts_at).getTime() > now) ||
          (promo.ends_at &&
            new Date(promo.ends_at).getTime() < now)
        ) {
          return reply(400, {
            error: 'Codice sconto non valido o scaduto'
          }, origin);
        }

        verifiedDiscount = promo.kind === 'percent'
          ? subtotal * Number(promo.amount) / 100
          : Math.min(subtotal, Number(promo.amount));

        if (
          !Number.isFinite(verifiedDiscount) ||
          verifiedDiscount < 0 ||
          verifiedDiscount > subtotal
        ) {
          return reply(400, {
            error: 'Valore dello sconto non valido'
          }, origin);
        }
      }

      const expectedTotal =
        subtotal -
        verifiedDiscount +
        (p.mode === 'delivery' ? 3 : 0);

      if (
        Math.abs(discount - verifiedDiscount) > 0.03 ||
        Math.abs(expectedTotal - total) > 0.05
      ) {
        return reply(400, {
          error: 'Sconto o totale ordine non coerente'
        }, origin);
      }

      // SALVATAGGIO ORDINE

      const {
        data,
        error
      } = await admin
        .from('pb_orders')
        .insert({
          payload: p,
          status: 'Nuovo'
        })
        .select('id,created_at')
        .single();

      if (error) {
        console.error('ORDER INSERT ERROR:', error);
        throw error;
      }

      return reply(200, {
        ok: true,
        id: data.id,
        created_at: data.created_at
      }, origin);
    }

    // CONTROLLO PRENOTAZIONE

    if (
      !clean(p.name, 120) ||
      !phone(p.phone) ||
      !clean(p.email, 254) ||
      !/^\S+@\S+\.\S+$/.test(p.email) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(p.date) ||
      !/^\d{2}:\d{2}$/.test(p.time) ||
      (p.notes != null && (typeof p.notes !== 'string' || p.notes.length > 300)) ||
      !Number.isInteger(Number(p.guests)) ||
      Number(p.guests) < 1 ||
      Number(p.guests) > 30
    ) {
      return reply(400, {
        error: 'Dati prenotazione non validi'
      }, origin);
    }

    // SALVATAGGIO PRENOTAZIONE

    p.notes = typeof p.notes === 'string' ? p.notes.trim().slice(0, 300) : '';
    const {
      data,
      error
    } = await admin
      .from('pb_bookings')
      .insert({
        payload: p,
        status: 'In attesa'
      })
      .select('id,created_at')
      .single();

    if (error) {
      console.error('BOOKING INSERT ERROR:', error);
      throw error;
    }

    return reply(200, {
      ok: true,
      id: data.id,
      created_at: data.created_at
    }, origin);

  } catch (e) {
    console.error('SUBMIT PUBLIC ERROR:', e);

    return reply(500, {
      error: 'Errore durante l’invio. Riprova.'
    }, origin);
  }
});
