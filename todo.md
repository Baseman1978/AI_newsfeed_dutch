# AI Nieuws Dashboard - TODO

## Core Features
- [x] Database schema voor nieuwsartikelen (title, summary, content, source, date, language, originalUrl)
- [x] Backend API voor nieuwsartikelen ophalen (list, filter, detail)
- [x] RSS feed fetching service voor AI nieuwsbronnen
- [x] LLM vertaling van Engels naar Nederlands
- [x] Nieuws overzichtspagina met artikel cards
- [x] Artikel detailpagina met volledige content en originele link
- [x] Filtering op nieuwsbron en datum
- [x] Dagelijkse automatische verversing van nieuws (via admin panel)
- [x] Responsive Nederlandse interface

## Nieuwsbronnen
- [x] Tweakers (NL)
- [x] AI Wereld (NL)
- [x] TechCrunch AI (EN)
- [x] VentureBeat AI (EN)
- [x] The Verge AI (EN)
- [x] MIT Technology Review AI (EN)

## UI/UX
- [x] Clean, functionele design voor nieuwsaggregator
- [x] Mobile-responsive layout
- [x] Nederlandse taal interface
- [x] Loading states en error handling

## Gebruikersbeheer
- [ ] Toegang voor bas.spaan.mobiel@gmail.com via Google account
- [x] Automatische vertaling van Engelse artikelen bij ophalen
- [x] Admin knop toevoegen aan navigatie voor ingelogde gebruikers

## Afbeeldingen
- [x] Verbeter RSS afbeelding extractie uit feeds
- [x] AI-afbeeldingen genereren voor artikelen zonder afbeelding

## Artikelweergave verbeteringen
- [x] Volledige content vertalen naar Nederlands (niet alleen titel/samenvatting)
- [x] Artikelweergave structureren met kopjes en paragrafen
- [x] Hervertaal functie voor bestaande artikelen zonder contentNl

## Dark Mode
- [x] Dark mode toggle toevoegen aan navigatie
- [x] Dark mode styling voor alle pagina's

## Gebruikersinteracties
- [x] Database schema voor bookmarks, archief en dislikes
- [x] Backend API voor bookmark/unbookmark artikelen
- [x] Backend API voor archiveren/dearchiveren artikelen
- [x] Backend API voor dislike/undislike artikelen
- [x] Bookmark knop op artikel cards en detailpagina
- [x] Archiveer knop op artikel cards
- [x] Duimpje omlaag knop op artikel cards
- [x] Opgeslagen artikelen pagina (bookmarks via filter)
- [x] Filter om gearchiveerde artikelen te verbergen/tonen

## Opgeslagen pagina
- [x] Aparte pagina voor gebookmarkte artikelen
- [x] Gebookmarkte artikelen verbergen uit hoofdpagina (inbox)
- [x] Navigatie link naar Opgeslagen pagina

## Bugs
- [x] Nieuws wordt niet opgehaald (al 14 dagen niet) - opgelost met automatische cron job

## Automatische verversing
- [x] Cron job endpoint voor automatische nieuwsverversing
- [x] Dagelijkse automatische ophaling en vertaling van nieuws (elke dag om 7:00)
