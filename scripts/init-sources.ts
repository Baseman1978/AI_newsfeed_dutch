import "dotenv/config";
import { initializeSources } from "../server/newsService";

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required to initialize news sources");
  }

  await initializeSources();
}

main()
  .then(() => process.exit(0))
  .catch(error => {
    console.error("[InitSources] Failed to initialize sources:", error);
    process.exit(1);
  });
