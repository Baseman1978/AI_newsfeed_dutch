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

| Bron | Taal | Type |
|------|------|------|
| Tweakers | 🇳🇱 Nederlands | Tech nieuws |
| AI Wereld | 🇳🇱 Nederlands | AI specifiek |
| TechCrunch AI | 🇬🇧 Engels → NL | Tech/AI nieuws |
| VentureBeat AI | 🇬🇧 Engels → NL | AI/Business |
| The Verge AI | 🇬🇧 Engels → NL | Tech nieuws |
| MIT Technology Review | 🇬🇧 Engels → NL | Onderzoek/AI |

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

## 🔧 Environment Variables

| Variabele | Beschrijving |
|-----------|-------------|
| `DATABASE_URL` | MySQL/TiDB connection string |
| `JWT_SECRET` | Session cookie signing secret |
| `BUILT_IN_FORGE_API_URL` | LLM API endpoint voor vertaling |
| `BUILT_IN_FORGE_API_KEY` | API key voor LLM service |
| `CRON_SECRET` | Optioneel: beveilig de cron endpoint |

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

De app bevat een cron endpoint (`/api/cron/refresh-news`) die dagelijks:
1. Nieuwe artikelen ophaalt van alle actieve RSS bronnen
2. Engelse artikelen automatisch vertaalt naar het Nederlands (inclusief volledige content)
3. Gestructureerde Nederlandse tekst genereert met kopjes en paragrafen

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
