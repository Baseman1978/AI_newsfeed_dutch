export const ENV = {
  appId: process.env.VITE_APP_ID ?? "",
  cookieSecret: process.env.JWT_SECRET ?? "",
  databaseUrl: process.env.DATABASE_URL ?? "",
  oAuthServerUrl: process.env.OAUTH_SERVER_URL ?? "",
  ownerOpenId: process.env.OWNER_OPEN_ID ?? "",
  isProduction: process.env.NODE_ENV === "production",
  forgeApiUrl: process.env.BUILT_IN_FORGE_API_URL ?? "",
  forgeApiKey: process.env.BUILT_IN_FORGE_API_KEY ?? "",
  libreTranslateUrl: process.env.LIBRETRANSLATE_URL ?? "",
  libreTranslateApiKey: process.env.LIBRETRANSLATE_API_KEY ?? "",
  libreTranslateEnabled: process.env.LIBRETRANSLATE_ENABLED !== "false",
  libreTranslateTimeoutMs: Number.parseInt(
    process.env.LIBRETRANSLATE_TIMEOUT_MS ?? "120000",
    10,
  ),
  libreTranslateContentMaxChars: Number.parseInt(
    process.env.LIBRETRANSLATE_CONTENT_MAX_CHARS ?? "4000",
    10,
  ),
};
