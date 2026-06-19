# AI Nieuws Android

Losse Android-wrapper voor de bestaande AI Nieuws webapp. De huidige web/Docker-app blijft leidend; deze Android-app opent die webapp in een native WebView.

## Backend bereikbaar maken

De Android-app bevat geen MySQL, RSS-worker of vertaalservice. Zorg dat de bestaande stack draait:

```bash
docker compose up -d
```

De webapp draait op de ontwikkelmachine op `http://localhost:3001`.

Voor een Android emulator gebruikt de app standaard:

```text
http://10.0.2.2:3001/
```

Voor een echte telefoon moet je het IP-adres van je computer of server gebruiken, bijvoorbeeld:

```text
http://192.168.1.25:3001/
```

Zorg dat telefoon en computer op hetzelfde netwerk zitten en dat Windows Firewall poort `3001` toestaat.

## Openen in Android Studio

1. Installeer Android Studio met Android SDK.
2. Open de map `android-app`.
3. Laat Android Studio Gradle sync uitvoeren.
4. Bouw of run de app op emulator/telefoon.

## Debug APK bouwen

Met Android Studio kan dit via `Build > Build APK(s)`.

Via terminal kan het, zodra Java/Android SDK/Gradle beschikbaar zijn:

```bash
gradle assembleDebug
```

Voor een echte telefoon met een eigen server-URL:

```bash
gradle assembleDebug -PAI_NEWS_WEB_APP_URL=http://192.168.1.25:3001/
```

De debug APK komt dan in:

```text
android-app/app/build/outputs/apk/debug/app-debug.apk
```

## Productie

Voor dagelijks gebruik is een HTTPS-url naar een vaste server beter dan een lokaal LAN-IP. Bouw dan bijvoorbeeld met:

```bash
gradle assembleDebug -PAI_NEWS_WEB_APP_URL=https://nieuws.jouwdomein.nl/
```
