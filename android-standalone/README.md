# AI Nieuws Solo

Standalone Android-app voor AI Nieuws. Deze app gebruikt de bestaande webapp niet.

Wat de app zelf doet:

- RSS-bronnen direct ophalen vanaf Android.
- Artikelen lokaal opslaan in SQLite.
- Inbox, opgeslagen artikelen en archief tonen.
- Artikelen bookmarken, archiveren en als niet relevant markeren.
- Engelse titel/samenvatting/content naar Nederlands vertalen met ML Kit on-device translation.

De bestaande webapp, Docker-stack en WebView-wrapper blijven gewoon naast deze app bestaan.

## Vertaling

Deze standalone app gebruikt Google ML Kit Translate. Volgens de officiele ML Kit documentatie werkt dit on-device, met dynamische modeldownloads, en vereist Android API 23 of hoger. De eerste Engels -> Nederlands vertaling downloadt het taalmodel, bij voorkeur via Wi-Fi.

Bron: https://developers.google.com/ml-kit/language/translation/android

## Bouwen

Open deze map in Android Studio:

```text
android-standalone/
```

Laat Gradle sync draaien en kies daarna `Run` of `Build > Build APK(s)`.

CLI, zodra Java/Android SDK/Gradle beschikbaar zijn:

```bash
gradle assembleDebug
```

Debug APK:

```text
android-standalone/app/build/outputs/apk/debug/app-debug.apk
```

## Grenzen van deze eerste native versie

- Geen gedeelde database met de webapp.
- Geen automatische 06:00 achtergrondsync.
- Geen server-side LibreTranslate; vertaling gebeurt op het toestel via ML Kit.
- Kwaliteit en snelheid hangen af van het toestel en het ML Kit model.
