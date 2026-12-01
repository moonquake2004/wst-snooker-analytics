const WORLD_RANKING_ID = "185dbc32-ea41-52c3-99f9-200d64699c65";
const ONE_YEAR_RANKING_ID = "a7fa4b57-8458-5834-9f41-788a4dbf61d1";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
};

async function fetchJson(url, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function parseRanking(raw) {
  if (!raw?.data || !raw?.included) return [];
  const participants = new Map();
  for (const item of raw.included) {
    if (item.type === "participant") {
      const a = item.attributes || {};
      const first = a.customFirstName || a.firstName || "";
      const last = a.customSurname || a.surname || "";
      const name = [first, last].filter(Boolean).join(" ").trim();
      if (name) participants.set(item.id, name);
    }
  }
  return raw.data
    .map((row) => {
      const pid = row.relationships?.participant?.data?.id;
      const name = participants.get(pid);
      const a = row.attributes || {};
      if (!name) return null;
      return {
        name,
        pos: a.position,
        prizeMoney: a.prizeMoney ?? 0,
      };
    })
    .filter(Boolean);
}

function parseTournamentMatches(raw) {
  if (!raw?.included) return [];
  const participants = new Map();
  for (const item of raw.included) {
    if (item.type === "participant") {
      const a = item.attributes || {};
      const first = a.customFirstName || a.firstName || "";
      const last = a.customSurname || a.surname || "";
      const name = [first, last].filter(Boolean).join(" ").trim();
      if (name) participants.set(item.id, name);
    }
  }
  const updates = [];
  for (const item of raw.included) {
    if (item.type !== "match") continue;
    const a = item.attributes || {};
    const homeId = item.relationships?.homePlayer?.data?.id;
    const awayId = item.relationships?.awayPlayer?.data?.id;
    const winnerId = item.relationships?.winner?.data?.id;
    const hp = participants.get(homeId);
    const ap = participants.get(awayId);
    const w = winnerId ? participants.get(winnerId) : null;
    if (!hp || !ap) continue;
    const status =
      a.status === "Completed"
        ? "Completed"
        : a.status === "InProgress" || a.status === "Live"
          ? "Live"
          : "Scheduled";
    updates.push({
      id: item.id,
      hp,
      ap,
      hs: a.homePlayerScore ?? null,
      as: a.awayPlayerScore ?? null,
      w: w || null,
      status,
    });
  }
  return updates;
}

export async function handler(event) {
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers: CORS_HEADERS, body: "" };
  }

  const rawTids = event.queryStringParameters?.tids || "";
  const tids = rawTids
    .split(",")
    .map((s) => s.trim())
    .filter((s) => /^[a-zA-Z0-9-]+$/.test(s))
    .slice(0, 6);

  const [wrRes, oyRes, ...tResList] = await Promise.allSettled([
    fetchJson(`https://rankings.snooker.web.gc.wstservices.co.uk/v2/${WORLD_RANKING_ID}`),
    fetchJson(`https://rankings.snooker.web.gc.wstservices.co.uk/v2/${ONE_YEAR_RANKING_ID}`),
    ...tids.map((tid) => fetchJson(`https://tournaments.snooker.web.gc.wstservices.co.uk/v2/${tid}`)),
  ]);

  const worldRankings = wrRes.status === "fulfilled" ? parseRanking(wrRes.value) : [];
  const oneYearList = oyRes.status === "fulfilled" ? parseRanking(oyRes.value) : [];
  const matchUpdates = [];
  for (const tr of tResList) {
    if (tr.status === "fulfilled") {
      matchUpdates.push(...parseTournamentMatches(tr.value));
    }
  }

  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const bj = new Date(now.getTime() + 8 * 3600 * 1000);
  const generatedAt = `${bj.getUTCFullYear()}-${pad(bj.getUTCMonth() + 1)}-${pad(bj.getUTCDate())} ${pad(bj.getUTCHours())}:${pad(bj.getUTCMinutes())}:${pad(bj.getUTCSeconds())}`;

  return {
    statusCode: 200,
    headers: CORS_HEADERS,
    body: JSON.stringify({
      mode: "patch",
      generatedAt,
      worldRankings,
      oneYearList,
      matchUpdates,
    }),
  };
}
