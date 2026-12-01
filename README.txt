PIZZA BOY — VERSIONE CLOUD AGGIORNATA
====================================

Pagine principali
- index.html: homepage
- menu.html: menu e catalogo
- prenota.html: ordini online e prenotazioni
- admin.html: gestionale amministratore
- chi-siamo.html, privacy-policy.html, cookie-policy.html, termini-servizio.html: pagine informative

Risorse
- assets/css/: stili pubblici e gestionali
- assets/js/: catalogo, backend Supabase, gestionale e controlli sito
- assets/pizza-boy-logo.svg: logo
- supabase/: SQL, configurazione CLI e Edge Functions

PUBBLICAZIONE GITHUB PAGES
Carica tutto il contenuto di questa cartella nella root del repository pizza-boyy.github.io, mantenendo le sottocartelle. Non caricare soltanto i file HTML e non appiattire assets/ o supabase/.

CONFIGURAZIONE SUPABASE
Prima del rilascio consulta CONFIGURAZIONE-OTP-E-AGGIORNAMENTI.txt. Sono necessari gli script SQL e il deploy delle Edge Functions. Il file assets/js/config.js contiene soltanto la chiave pubblica Supabase; non inserire mai service_role o secret key nel frontend.

GESTIONALE
L'accesso è riservato agli utenti Supabase inseriti nella tabella pb_admin_users. Le policy RLS del database devono rimanere attive.

NOTA DI TEST
Le modifiche frontend e gli script JavaScript sono stati controllati staticamente. Il collegamento live a Supabase, l'invio SMTP e le policy effettive devono essere verificati nel progetto Supabase prima di considerare il sito pronto per ordini reali.
