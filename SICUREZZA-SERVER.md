PIZZA BOY — SICUREZZA SERVER-SIDE
================================

IMPLEMENTATO NEL PACCHETTO
- Ordini e prenotazioni passano dalla Edge Function `submit-public`.
- Il browser non scrive direttamente nelle tabelle ordini/prenotazioni.
- Validazione server-side di campi, email, telefono, modalità, quantità, date e ospiti.
- Verifica server-side della sessione Supabase Auth, dell'email confermata e dell'autenticazione OTP recente verificata tramite claim AMR del JWT (massimo 10 minuti).
- Rate limit server-side tramite `pb_consume_public_rate_limit`.
- Prezzi confrontati con il catalogo attivo in `pb_products`.
- Sconti ricalcolati e verificati sul database `pb_discounts`.
- La chiave service_role è usata soltanto nei secrets Edge Function.
- RLS limita la lettura di ordini e prenotazioni agli amministratori autorizzati.
- Il registro dei consensi viene scritto dalla Edge Function `record-consent`, che registra scelta, versione, timestamp e IP rilevato lato server.

ATTIVAZIONE OBBLIGATORIA
1. Esegui gli script SQL indicati in `CONFIGURAZIONE-OTP-E-AGGIORNAMENTI.txt`.
2. Configura `SUPABASE_SERVICE_ROLE_KEY` nei secrets del progetto Supabase. Non inserirla mai nel sito o nel repository.
3. Deploy delle Edge Functions `submit-public` e `record-consent`.
4. Configura Supabase Auth Email OTP e un SMTP adeguato. Il template email deve contenere `{{ .Token }}`.
5. Verifica un ordine, una prenotazione, un consenso cookie e gli aggiornamenti di stato dal gestionale.

IMPORTANTE
- L'IP è un dato personale. Prima di un utilizzo commerciale, il titolare deve verificare informativa, base giuridica, accessi e tempi di conservazione.
- L'SMTP predefinito di Supabase può avere limiti di invio: configurare un provider SMTP per un servizio affidabile.
- Nessun sistema online è immune da abusi distribuiti; monitorare rate limit e log.
- Non considerare il sito pronto per pagamenti online: questa build gestisce richieste e ordini, ma non integra un gateway di pagamento con verifica server-side.
- La function deve essere deployata nel progetto Supabase: GitHub Pages da solo non esegue codice server.
