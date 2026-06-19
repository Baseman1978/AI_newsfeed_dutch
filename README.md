# AI Nieuws Dashboard 🤖📰

Een Nederlandse AI-nieuwsaggregator die dagelijks automatisch nieuwsartikelen verzamelt van diverse bronnen, vertaalt naar het Nederlands, en presenteert in een overzichtelijk dashboard.

## ✨ Functies

- **Automatische nieuwsophaling** - Dagelijks worden artikelen opgehaald van 6 nieuwsbronnen via RSS
- **AI-vertaling** - Engelse artikelen worden automatisch vertaald naar het Nederlands met behoud van structuur en kopjes
- **Bookmarks & Archief** - Bewaar interessante artikelen en archiveer gelezen nieuws om de inbox overzichtelijk te houden
- **Duimpje omlaag** - Markeer artikelen als niet relevant voor jouw interesses
- **Dark Mode** - Schakel tussen lichte en donkere weergave
- **Filtering** - Filter op nieuwsbron en datum
- **AI-afbeeldingen** - Automatische generatie van afbeeldingen voor artikelen zonder beeld
- **Responsive design** - Werkt op desktop, tablet en mobiel
- **Per-gebruiker interacties** - Elke gebruiker heeft zijn eigen bookmarks, archief en voorkeuren

## 📰 Nieuwsbronnen

| Bron                  | Taal           | Type           |
| --------------------- | -------------- | -------------- |
| Tweakers              | 🇳🇱 Nederlands  | Tech nieuws    |
| AI Wereld             | 🇳🇱 Nederlands  | AI specifiek   |
| TechCrunch AI         | 🇬🇧 Engels → NL | Tech/AI nieuws |
| VentureBeat AI        | 🇬🇧 Engels → NL | AI/Business    |
| The Verge AI          | 🇬🇧 Engels → NL | Tech nieuws    |
| MIT Technology Review | 🇬🇧 Engels → NL | Onderzoek/AI   |

## 🛠️ Technologie Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS 4, shadcn/ui
- **Backend**: Express.js, tRPC 11
- **Database**: MySQL/TiDB met Drizzle ORM
- **AI**: LLM voor vertaling en afbeelding generatie
- **RSS**: rss-parser voor feed ophaling
- **Auth**: Manus OAuth met Google login

## 🚀 Installatie

```bash
# Clone de repository
git clone https://github.com/Baseman1978/AI_newsfeed_dutch.git
cd AI_newsfeed_dutch

# Installeer dependencies
pnpm install

# Configureer environment variabelen
cp .env.example .env
# Vul de benodigde variabelen in (zie Environment Variables)

# Push database schema
pnpm db:push

# Start development server
pnpm dev
```

## Docker development

Voor lokale doorontwikkeling kun je de app inclusief MySQL starten met Docker Compose:

```bash
docker compose up --build
```

De app draait daarna op http://localhost:3001 en MySQL is vanaf de host bereikbaar op poort `3307`. Zet `APP_PORT` in je `.env` als je een andere hostpoort wilt gebruiken.

Bij het starten voert de app-container automatisch de Drizzle migraties uit en seedt hij de standaard RSS-bronnen. De Docker Compose setup gebruikt veilige lokale dev-waarden; kopieer `.env.example` naar `.env` wanneer je buiten Docker wilt werken.

## 🔧 Environment Variables

| Variabele                          | Beschrijving                                                                   |
| ---------------------------------- | ------------------------------------------------------------------------------ |
| `DATABASE_URL`                     | MySQL/TiDB connection string                                                   |
| `JWT_SECRET`                       | Session cookie signing secret                                                  |
| `BUILT_IN_FORGE_API_URL`           | LLM API endpoint voor vertaling                                                |
| `BUILT_IN_FORGE_API_KEY`           | API key voor LLM service                                                       |
| `LIBRETRANSLATE_ENABLED`           | Zet de gratis LibreTranslate fallback aan/uit (`true`/`false`)                 |
| `LIBRETRANSLATE_URL`               | LibreTranslate API endpoint; in Docker `http://libretranslate:5000`            |
| `LIBRETRANSLATE_API_KEY`           | Optionele API key als LibreTranslate met keys draait                           |
| `LIBRETRANSLATE_PORT`              | Hostpoort voor de lokale LibreTranslate service, standaard `5000`              |
| `LIBRETRANSLATE_TIMEOUT_MS`        | Timeout per LibreTranslate request, standaard `120000`                         |
| `LIBRETRANSLATE_CONTENT_MAX_CHARS` | Maximaal aantal content-tekens voor lokale fallbackvertaling, standaard `4000` |
| `CRON_SECRET`                      | Optioneel: beveilig de cron endpoint                                           |
| `NEWS_REFRESH_SCHEDULE_ENABLED`    | Zet de dagelijkse automatische refresh aan/uit (`true`/`false`)                |
| `NEWS_REFRESH_TIME`                | Dagelijks ophaaltijdstip in 24-uurs notatie, standaard `06:00`                 |
| `NEWS_REFRESH_TIME_ZONE`           | Tijdzone voor de scheduler, standaard `Europe/Amsterdam`                       |

## 📁 Project Structuur

```
├── client/                  # React frontend
│   ├── src/
│   │   ├── pages/           # Pagina componenten
│   │   │   ├── Home.tsx     # Nieuwsoverzicht (inbox)
│   │   │   ├── Saved.tsx    # Opgeslagen artikelen
│   │   │   ├── ArticleDetail.tsx  # Artikel detail
│   │   │   └── Admin.tsx    # Beheerdersdashboard
│   │   ├── components/      # Herbruikbare UI componenten
│   │   └── lib/             # Utilities en tRPC client
├── server/                  # Express backend
│   ├── routers.ts           # tRPC API routes
│   ├── db.ts                # Database queries
│   ├── newsService.ts       # Nieuws ophaal en vertaal service
│   └── _core/               # Framework (OAuth, context, etc.)
├── drizzle/                 # Database schema en migraties
│   └── schema.ts            # Tabel definities
└── shared/                  # Gedeelde types en constanten
```

## 🔄 Automatische Verversing

De app plant zelf elke dag om `NEWS_REFRESH_TIME` in `NEWS_REFRESH_TIME_ZONE` een automatische nieuwsrefresh. In Docker staat dit standaard op `06:00` Nederlandse tijd (`Europe/Amsterdam`). Daarnaast blijft het cron endpoint (`/api/cron/refresh-news`) beschikbaar voor handmatige of externe triggers met `CRON_SECRET`.

De refresh:

1. Haalt nieuwe artikelen op van alle actieve RSS bronnen
2. Vertaalt Engelse artikelen automatisch naar het Nederlands (inclusief volledige content)
3. Genereert gestructureerde Nederlandse tekst met kopjes en paragrafen

Vertalen gebruikt eerst de LLM provider wanneer `BUILT_IN_FORGE_API_KEY` is gezet. Als die key ontbreekt, gebruikt Docker automatisch LibreTranslate als gratis self-hosted fallback. LibreTranslate draait lokaal als extra container en downloadt de benodigde `en,nl` taalmodellen bij de eerste start. De fallback vertaalt titel en samenvatting volledig; lange artikelcontent wordt standaard begrensd met `LIBRETRANSLATE_CONTENT_MAX_CHARS` zodat de dagelijkse job haalbaar blijft op CPU.

## 🖥️ Pagina's

- **/** - Nieuwsoverzicht (inbox) met alle ongelezen artikelen
- **/opgeslagen** - Opgeslagen/gebookmarkte artikelen
- **/artikel/:id** - Volledige artikelweergave met Nederlandse vertaling
- **/admin** - Beheerdersdashboard voor bronbeheer en handmatige acties

## 📱 Gebruikersinteracties

- **Bookmark** 🔖 - Sla een artikel op → verplaatst naar Opgeslagen pagina
- **Archiveer** 📦 - Verberg een artikel uit de inbox
- **Duimpje omlaag** 👎 - Markeer als niet relevant

## 🤝 Bijdragen

Bijdragen zijn welkom! Open een issue of pull request voor verbeteringen.

## 📄 Licentie

MIT License

## 👤 Auteur

Gemaakt door [Baseman1978](https://github.com/Baseman1978)
