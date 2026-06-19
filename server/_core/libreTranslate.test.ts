import { afterEach, describe, expect, it, vi } from "vitest";
import {
  chunkTextForTranslation,
  cleanTextForTranslation,
  isLibreTranslateConfigured,
  translateArticleWithLibreTranslate,
} from "./libreTranslate";

describe("libreTranslate", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("only reports configured when enabled and a URL is present", () => {
    expect(
      isLibreTranslateConfigured({
        enabled: true,
        url: "http://local",
        apiKey: "",
        timeoutMs: 120000,
        contentMaxChars: 4000,
      }),
    ).toBe(true);
    expect(
      isLibreTranslateConfigured({
        enabled: false,
        url: "http://local",
        apiKey: "",
        timeoutMs: 120000,
        contentMaxChars: 4000,
      }),
    ).toBe(false);
    expect(
      isLibreTranslateConfigured({
        enabled: true,
        url: "",
        apiKey: "",
        timeoutMs: 120000,
        contentMaxChars: 4000,
      }),
    ).toBe(false);
  });

  it("cleans basic HTML before translation", () => {
    expect(
      cleanTextForTranslation(
        '<p>Hello&nbsp;&amp; welcome</p><script>alert("x")</script><ul><li>Item</li></ul>',
      ),
    ).toBe("Hello & welcome\n\n- Item");
  });

  it("chunks long text without exceeding the max length", () => {
    const chunks = chunkTextForTranslation(
      "First sentence. Second sentence. Third.",
      25,
    );

    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((chunk) => chunk.length <= 25)).toBe(true);
    expect(chunks.join(" ")).toContain("First sentence.");
  });

  it("translates article fields through the LibreTranslate API", async () => {
    const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
      const payload = JSON.parse(String(init.body)) as { q: string };

      return {
        ok: true,
        json: async () => ({ translatedText: `NL: ${payload.q}` }),
      } as Response;
    });
    vi.stubGlobal("fetch", fetchMock);

    const translation = await translateArticleWithLibreTranslate(
      {
        title: "Hello",
        summary: "Short summary",
        content: "<p>Full story</p>",
      },
      {
        enabled: true,
        url: "http://libretranslate:5000",
        apiKey: "secret",
        timeoutMs: 120000,
        contentMaxChars: 4000,
      },
    );

    expect(translation).toEqual({
      titleNl: "NL: Hello",
      summaryNl: "NL: Short summary",
      contentNl: "NL: Full story",
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://libretranslate:5000/translate",
      expect.objectContaining({
        method: "POST",
      }),
    );
  });
});
