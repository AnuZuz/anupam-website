// VFR Radio — official METAR/TAF for anupam.eu (Netlify Functions v2).
// Reads aviationweather.gov's public data API on the server (browsers on other sites may be blocked from it)
// and returns { fetched, source, metar, taf }. Cached 5 minutes in this instance and at Netlify's CDN.

const DEFAULT_IDS =
  "EHAM,EHRD,EHEH,EHBK,EHGG,EHLE,EHTW,EHWO,EHGR,EHVK,EHLW,EBBR,EBAW,EBCI,EBLG,EBOS,EBKT,ELLX,EGLL,EGKK,EGSS,EGLC,EGGW,EGCC,EGBB,EGNX,EGPH,EGPF,EGAA,EIDW,LFPG,LFPO,LFQQ,LFST,LFLL,LFMN,LFBO,EDDF,EDDL,EDDK,EDLV,EDDG,EDDW,EDDH,EDDV,EDDB,EDDM,EDDS,EDDN,LSZH,LSGG,LOWW,EKCH,ESSA,ENGM,EPWA,LKPR,LEMD,LEBL,LPPT,LIRF,LIMC,LGAV";

let cache = { key: "", at: 0, data: null };

export default async (req) => {
  const url = new URL(req.url);
  const ids = (url.searchParams.get("ids") || DEFAULT_IDS).toUpperCase();
  if (!/^[A-Z0-9]{4}(,[A-Z0-9]{4}){0,99}$/.test(ids)) return new Response(JSON.stringify({ code: "bad_ids" }), { status: 400 });

  if (cache.key === ids && Date.now() - cache.at < 300000) return respond(cache.data);

  const get = async (kind) => {
    const r = await fetch(`https://aviationweather.gov/api/data/${kind}?ids=${ids}&format=raw`, { headers: { "user-agent": "anupam.eu VFR Radio" } });
    if (!r.ok) throw new Error(kind + " " + r.status);
    return (await r.text()).replace(/\s+/g, " ").trim();
  };
  try {
    const [metar, taf] = await Promise.all([get("metar"), get("taf")]);
    const data = { fetched: new Date().toISOString(), source: "aviationweather.gov", metar, taf };
    cache = { key: ids, at: Date.now(), data };
    return respond(data);
  } catch (e) {
    if (cache.data) return respond(cache.data);
    return new Response(JSON.stringify({ code: "upstream_error", message: String(e.message || e) }), { status: 502, headers: { "content-type": "application/json" } });
  }
};

const respond = (data) =>
  new Response(JSON.stringify(data), {
    headers: { "content-type": "application/json", "cache-control": "public, max-age=120", "netlify-cdn-cache-control": "public, s-maxage=300" },
  });

export const config = { path: "/api/vfr-wx" };
