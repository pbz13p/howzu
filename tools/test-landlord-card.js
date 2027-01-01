// 房东卡片选区：区名对到 DFFH 统计区；对不上返回 -1（不再默默落到第 0 个 Albert Park）
const assert = require("assert"), path = require("path");
const { find } = require(path.join(__dirname, "../js/landlord-card.js"));
const D = require(path.join(__dirname, "../data/rent_check.json")), G = D.groups;
let n = 0; const ok = (c, m) => { assert(c, m); n++; console.log("✓ " + m); };
const name = w => { const i = find(G, w); return i < 0 ? null : G[i].name; };
ok(name("Melbourne CBD") === G[find(G, "melbourne")].name && (G[find(G, "melbourne")].suburbs || []).includes("MELBOURNE"), "Melbourne CBD → 含 MELBOURNE 的统计区（不是 Albert Park）");
ok(name("CBD") === name("Melbourne CBD"), "CBD 同上");
ok(name("Caulfield East") === "Caulfield", "Caulfield East → Caulfield");
ok(name("Box Hill") && /Box Hill/.test(name("Box Hill")), "Box Hill 照常");
ok(name("North Melbourne") && /North Melbourne/.test(name("North Melbourne")), "North Melbourne 不被当成 Melbourne");
ok(find(G, "Point Cook") === -1, "Point Cook 没有统计区 → -1");
ok(find(G, "") === -1, "空 → -1");
// 所有区域页的 data-suburb 都要么对得上、要么明确 -1（页面会提示换区）
const fs = require("fs"), dir = path.join(__dirname, "../guide");
const subs = [...new Set(fs.readdirSync(dir).filter(f => f.endsWith(".html")).map(f => (fs.readFileSync(path.join(dir, f), "utf8").match(/id="llCard" data-suburb="([^"]*)"/) || [])[1]).filter(Boolean))];
const bad = subs.filter(s => { const i = find(G, s); return i >= 0 && /albert park/i.test(G[i].name) && !/albert|middle park/i.test(s); });
ok(bad.length === 0, `区域页 ${subs.length} 个区没有被错配到 Albert Park`);
console.log(`test-landlord-card: ${n} 项全过`);
