# Leeromgeving (Mastertrainer Academy)

Next.js-app voor leden: inloggen, opleidingen volgen, voortgang. Gebruikt hetzelfde Supabase-project als het
dashboard in `../dashboard`.

## Lokaal

```
cp .env.example .env.local   # vul URL en anon key van het Supabase-project in
npm install
npm run dev                  # http://localhost:3000
```

## Op Vercel

Maak een tweede Vercel-project op deze repository met **Root Directory** `web` en zet
`NEXT_PUBLIC_SUPABASE_URL` en `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Voeg in Supabase onder
*Authentication > URL Configuration* het adres van de leeromgeving toe aan de Redirect URLs
(bijvoorbeeld `https://<adres>/auth/callback`), anders werkt de inloglink niet.

## Inloggen

Met wachtwoord, of met een inloglink per e-mail (alleen voor bestaande gebruikers). Na een inloglink kom je
op `/wachtwoord` om een wachtwoord te kiezen. Wie niet is ingelogd, wordt door `proxy.ts` naar `/inloggen` gestuurd.

## Beheer

Beheerders (e-mailadres in de tabel `admins`) zien in de menubalk **Beheer** (`/beheer`). Daar maak je opleidingen,
modules en lessen aan, zet je ze op gepubliceerd en kies je welke groepen toegang hebben. Pdf's gaan rechtstreeks
vanuit de browser naar de privé-bucket `lesstof` in Supabase Storage (migratie `0008_beheer.sql`).
Afbeeldingen en audio zet je met **Afbeelding of audio invoegen** in de lestekst; ze staan daar als
`![bijschrift](lessen/<les-id>/bestand.jpg)` op een eigen alinea (migratie `0009_media.sql`).
