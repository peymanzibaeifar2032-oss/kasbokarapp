// Server-side Research Assistant (NEVER sends customer data, NEVER auto-publishes)
const TRUSTED_DOMAINS = ["aad.org", "nhs.uk", "cdc.gov", "mayoclinic.org", "fda.gov", "ncbi.nlm.nih.gov", "europepmc.org"];
async function searchExa(topic) {
    const key = process.env.EXA_API_KEY?.trim();
    if (!key)
        return null;
    const res = await fetch("https://api.exa.ai/search", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-api-key": key },
        body: JSON.stringify({
            query: `tattoo aftercare skin safety ${topic}`,
            numResults: 3,
            includeDomains: TRUSTED_DOMAINS,
            contents: { text: { maxCharacters: 900 } },
        }),
        signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok)
        return null;
    const json = (await res.json());
    const top = json.results?.find((r) => r.url && r.text);
    if (!top || !top.url)
        return null;
    const host = new URL(top.url).hostname.replace(/^www\./, "");
    return {
        title: top.title || topic,
        url: top.url,
        snippet: (top.text || "").slice(0, 800),
        sourceName: host,
    };
}
async function searchEuropePmc(topic) {
    const q = encodeURIComponent(`tattoo aftercare OR skin healing ${topic}`);
    const res = await fetch(`https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${q}&format=json&pageSize=3&resultType=core`, {
        signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok)
        return null;
    const json = (await res.json());
    const top = json.resultList?.result?.find((r) => r.title && r.pmid);
    if (!top || !top.pmid)
        return null;
    return {
        title: top.title || topic,
        url: `https://europepmc.org/article/MED/${top.pmid}`,
        snippet: (top.abstractText || top.title || "").slice(0, 800),
        sourceName: top.journalTitle || "Europe PMC",
    };
}
async function summarizeToPersian(topic, source) {
    const groqKey = process.env.GROQ_API_KEY?.trim();
    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    const prompt = `You are a careful tattoo aftercare editor. Based ONLY on this medical/health source excerpt, write a short, safe, non-prescriptive Persian care suggestion for a studio admin to review before publishing. Never promise medical outcomes, never recommend stopping prescribed medication or self-medicating antibiotics.
Topic: ${topic}
Source: ${source.sourceName} — ${source.title}
Excerpt: ${source.snippet}

Return strictly valid JSON with keys: title_fa, text_fa, cautions_fa.`;
    if (groqKey) {
        try {
            const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${groqKey}` },
                body: JSON.stringify({
                    model: "llama-3.1-8b-instant",
                    response_format: { type: "json_object" },
                    messages: [{ role: "user", content: prompt }],
                    temperature: 0.2,
                    max_tokens: 450,
                }),
                signal: AbortSignal.timeout(12_000),
            });
            if (res.ok) {
                const j = (await res.json());
                const txt = j.choices?.[0]?.message?.content;
                if (txt) {
                    const parsed = JSON.parse(txt);
                    if (parsed.title_fa && parsed.text_fa) {
                        return {
                            title_fa: parsed.title_fa,
                            text_fa: parsed.text_fa,
                            cautions_fa: parsed.cautions_fa || "در صورت قرمزی گسترش‌یابنده، ترشح چرکی یا تب، مراجعه به پزشک ضروری است.",
                            llm_used: "groq",
                        };
                    }
                }
            }
        }
        catch {
            // fall through to Gemini or plain summary
        }
    }
    if (geminiKey) {
        try {
            const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(geminiKey)}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }],
                    generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
                }),
                signal: AbortSignal.timeout(12_000),
            });
            if (res.ok) {
                const j = (await res.json());
                const txt = j.candidates?.[0]?.content?.parts?.[0]?.text;
                if (txt) {
                    const parsed = JSON.parse(txt);
                    if (parsed.title_fa && parsed.text_fa) {
                        return {
                            title_fa: parsed.title_fa,
                            text_fa: parsed.text_fa,
                            cautions_fa: parsed.cautions_fa || "در صورت علائم عفونت، مراجعه به پزشک ضروری است.",
                            llm_used: "gemini",
                        };
                    }
                }
            }
        }
        catch {
            // fall through
        }
    }
    return null;
}
export async function generateResearchDraft(topic) {
    // 1. Try Exa (trusted medical domains), then keyless EuropePMC
    let source = await searchExa(topic).catch(() => null);
    let searchProvider = source ? "exa" : "";
    if (!source) {
        source = await searchEuropePmc(topic).catch(() => null);
        if (source)
            searchProvider = "europepmc";
    }
    if (!source) {
        throw new Error("RESEARCH_PROVIDERS_UNREACHABLE");
    }
    const summary = await summarizeToPersian(topic, source);
    const providerUsed = summary ? `${searchProvider}+${summary.llm_used}` : searchProvider;
    return {
        provider_used: providerUsed,
        live_fetched: true,
        title_fa: summary?.title_fa || `پیشنهاد علمی دربارهٔ: ${topic}`,
        title_en: source.title.slice(0, 180),
        suggested_text_fa: summary?.text_fa ||
            `منبع معتبر (${source.sourceName}) دربارهٔ «${topic}» یافت شد. لطفاً پیش از انتشار، متن فارسی را بررسی و ویرایش کنید. خلاصهٔ منبع: ${source.snippet.slice(0, 300)}`,
        suggested_text_en: source.snippet.slice(0, 500),
        source_name: source.sourceName,
        source_url: source.url,
        rationale_fa: `یافته‌شده از منبع معتبر (${providerUsed}) — نیازمند بررسی و تأیید مدیر پیش از انتشار.`,
        credibility_level: "high",
        cautions_fa: summary?.cautions_fa || "این متن پیش‌نویس است و جایگزین تشخیص پزشک نیست؛ علائم عفونت نیازمند مراجعهٔ فوری به پزشک است.",
    };
}
