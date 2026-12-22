// 每套房一个独立静态页（rent/<id>.html）：给微信 / 小红书 / Google 抓标题、首图、描述用。
// 纯函数，Node 和浏览器都能用；由 tools/build-listing-pages.js 生成文件。
(function (root) {
  const SITE = "https://howzu.com.au";
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const hideUnit = a => String(a || "").replace(/^\s*[\w-]+\s*\/\s*/, "");
  const isLet = x => x.status === "let";
  const pageUrl = x => `${SITE}/rent/${encodeURIComponent(x.page || x.id)}.html`; // x.page：Supabase 房源用 区-街-短id 当文件名
  const fmtTel = t => String(t || "").replace(/^(\d{4})(\d{3})(\d{3})$/, "$1 $2 $3");

  // 入住时间：发房源时存的是 ISO 日期（2026-11-26）或文字（尽快 / 2027 年 1 月）。
  // 日期已到 → 显示“尽快”，未到 → “11 月 26 日”，免得过期的日期或“两周内”一直挂着误导租客。
  const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  function availText(v, today) {
    const s = String(v == null ? "" : v).replace(/入住$/, "").trim(), m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (s === "马上") return "尽快";
    if (!m) return s;
    if (s <= (today || todayISO())) return "尽快";
    const y = m[1] !== (today || todayISO()).slice(0, 4) ? `${m[1]} 年 ` : "";
    return `${y}${+m[2]} 月 ${+m[3]} 日`;
  }
  const availNow = (v, today) => /尽快|马上|即|now/i.test(availText(v, today));

  function facts(x) {
    return [x.beds != null ? `${x.beds}房` : "", x.baths != null ? `${x.baths}卫` : "", x.cars ? `${x.cars}车位` : ""].filter(Boolean).join("");
  }
  function priceText(x) {
    if (isLet(x)) return "已租出";
    return x.rentWeekly ? `$${x.rentWeekly}/周` : "租金面议";
  }
  // 分享卡片标题：区 · 几房几卫 · 租金
  function ogTitle(x) {
    return [x.title || x.suburb || "墨尔本房源", isLet(x) ? "已租出" : x.rentWeekly ? `$${x.rentWeekly}/周` : ""].filter(Boolean).join(" · ") + " | 好租 Howzu";
  }
  // 网页标题（给搜索结果）：中文标题 · 租金 | 英文房型 | 好租。分享卡片还用 ogTitle（纯中文，微信里更短）
  function pageTitle(x) {
    return [x.title || x.suburb || "墨尔本房源", isLet(x) ? "已租出" : x.rentWeekly ? `$${x.rentWeekly}/周` : ""].filter(Boolean).join(" · ") + ` | ${enLine(x)} | 好租 Howzu`;
  }
  // 分享卡片描述：关键信息 + 介绍第一句，限 110 字
  function ogDesc(x) {
    const head = [x.suburb, facts(x), isLet(x) ? "已租出" : x.available ? `${availText(x.available)}入住` : "", x.furnished === true ? "带家具" : ""].filter(Boolean).join(" · ");
    const first = String(x.desc || "").split(/\n/).map(s => s.trim()).filter(Boolean)[0] || "";
    const s = head + (first ? "。" + first : "") + (x.agency ? ` 由 ${x.agency} 提供，好租 Howzu 中文咨询。` : x.user ? " 好租 Howzu 已审核的个人房源。" : " 好租 Howzu 中文服务，持牌管理。");
    return s.length > 110 ? s.slice(0, 109) + "…" : s;
  }
  // 搜索结果描述：中文在前，后面补一句英文
  function pageDesc(x) {
    const en = `${enLine(x)}${x.rentWeekly && !isLet(x) ? `, $${x.rentWeekly}/week` : ""}. Chinese-speaking licensed property manager.`;
    let zh = ogDesc(x); if (zh.length > 90) zh = zh.slice(0, 89) + "…";
    return zh + " " + en;
  }
  function ogImage(x) {
    const p = (x.photos || [])[0];
    if (!p) return `${SITE}/icons/og-share.jpg`;
    return /^https?:/.test(p) ? p : `${SITE}/${String(p).replace(/^\//, "")}`;
  }
  // 关键信息栏：押金 / 可入住 / 租期 / 看房。押金、租期、看房来自发房源时存进 highlights 的标签；
  // 没填的写"咨询"，不编数据。返回 { cells:[[标签,值]], rest:剩下的普通亮点 }
  const KEY = [["押金", /^押金\s*/], ["租期", /^租期\s*/], ["看房", /^看房\s*/], ["类型", /^类型\s*/], ["楼层", /^楼层\s*/]];
  // 已租出页的"留下需求"链接：带上这套的区域和房型，表单自动填好，租客少打字；lf 记来源房源
  function leadUrl(x) {
    const q = new URLSearchParams({ lf: String(x.id || "") });
    if (x.suburb) q.set("la", /^melbourne( cbd)?$/i.test(x.suburb) ? "CBD" : x.suburb);
    if (x.beds != null) q.set("lb", +x.beds >= 3 ? "3 房+" : +x.beds === 0 ? "单间" : `${+x.beds} 房`);
    return "../rentals.html?" + q + "#leadCard";
  }
  function keyFacts(x) {
    const hs = (x.highlights || []).map(String), got = {};
    const rest = hs.filter(h => !/^开放看房 |^不可养宠|^不包水电网$/.test(h)).filter(h => { const k = KEY.find(([, re]) => re.test(h)); if (k && !got[k[0]]) { got[k[0]] = h.replace(k[1], "").trim(); return false; } return true; });
    const avail = isLet(x) ? "已租出" : x.available ? availText(x.available) : "咨询";
    const cells = [["押金", got["押金"] || (x.bondWeeks ? x.bondWeeks + " 周" : "咨询")], ["可入住", avail], ["租期", got["租期"] || "咨询"], ["看房", got["看房"] === "定好时间" ? "定时开放" : got["看房"] || "预约看房"]];
    return { cells, rest };
  }

  // 押金后面附上大约金额："4 周" + 周租 650 → "4 周（约 $2,600）"；"1 个月"按 周租×52÷12；没有周租或"面议"原样返回
  function bondWithAmt(v, weekly) {
    const w = +weekly || 0, m = /^(\d+) 周$/.exec(v || "");
    const amt = !w ? 0 : m ? w * +m[1] : v === "1 个月" ? Math.round(w * 52 / 12) : 0;
    return amt ? `${v}（约 $${amt.toLocaleString("en-AU")}）` : v;
  }
  // 统一的"房屋信息"表：每套房同样的字段、同样的顺序。没有数据就写"待确认"，不猜。
  // 来源优先级：结构化字段 → 发房源时选的标签（highlights）→ 标题/介绍里的明确说法
  const TBC = "待确认";
  // 空调：只认明确写了能制冷的；只写暖气（heating）不算；写了“无空调”就是没有；都没写 → 待确认，不猜
  const AC = /空调|冷暖|冷气|制冷|air[- ]?con|split[- ]?system|reverse[- ]?cycle|(?:ducted|evaporative|refrigerated) cooling/i;
  const NO_AC = /(?:无|没有?|不带|不含|未装|没装)\s*(?:安装)?\s*(?:空调|冷气)|空调\s*[:：]\s*(?:无|没有|不带)|\b(?:no|without) (?:an? )?air[- ]?con/i;
  const airText = s => NO_AC.test(s) ? "没有" : AC.test(s) ? "有" : TBC;
  const AMEN = [["电梯", /电梯|lift|elevator/i], ["健身房", /健身房|gym/i], ["泳池", /泳池|pool/i], ["阳台", /阳台|balcony/i], ["洗衣机", /洗衣机|washing machine|washer/i], ["烘干机", /烘干机|dryer/i], ["空调", AC], ["洗碗机", /洗碗机|dishwasher/i], ["门禁/礼宾", /门禁|礼宾|concierge|intercom/i]];
  function specs(x) {
    const hs = (x.highlights || []).map(String), all = [x.title, ...hs, x.desc].filter(Boolean).join(" ");
    const tag = p => { const h = hs.find(v => v.startsWith(p)); return h ? h.slice(p.length).trim() : ""; };
    const num = (n, unit, zero) => n == null || n === "" ? TBC : +n === 0 ? zero : `${n} ${unit}`;
    const no = re => re.test(all);
    const type = tag("类型 ") || x.type || (/公寓|apartment|高层|层.*一房|层.*两房/i.test(all) ? "公寓" : /联排|townhouse/i.test(all) ? "联排别墅" : /独立屋|别墅|\bhouse\b/i.test(all) ? "独立屋" : /单间|房间出租|合租/.test(all) ? "单间" : TBC);
    const furn = x.furnished === true ? "带家具" : x.furnished === false ? "不带家具" : typeof x.furnished === "string" && x.furnished ? x.furnished
      : no(/不带家具|无家具|unfurnished/i) ? "不带家具" : no(/带家具|家具齐全|拎包入住|furnished/i) ? "带家具" : TBC;
    const pets = x.pets === true ? "可以" : x.pets === false ? "不可以" : no(/不可养宠|不能养宠|禁止宠物|no pets/i) ? "不可以" : no(/可养宠|宠物友好|允许宠物|可带宠物|pets? (ok|allowed|friendly)/i) ? "可以" : TBC;
    const bills = ["水", "电", "网"].filter(k => hs.includes("包" + k + "费") || hs.includes("包" + k) || new RegExp("(^|[^不])包[水电网、和]*" + k).test(all));
    const floor = (all.match(/(\d{1,3})\s*(?:层|楼(?!下))/) || [])[1];
    const air = airText(all), amen = AMEN.filter(([k, re]) => k === "空调" ? air === "有" : re.test(all)).map(([k]) => k);
    const avail = isLet(x) ? "已租出" : x.available ? availText(x.available) : TBC;
    return [
      ["类型", type], ["卧室", num(x.beds, "间", "开间 Studio")], ["卫生间", num(x.baths, "个", TBC)], ["车位", num(x.cars, "个", "无")],
      ["家具", furn], ["可入住", avail], ["租期", tag("租期 ") || TBC], ["押金", bondWithAmt(x.bondWeeks ? x.bondWeeks + " 周" : tag("押金 "), x.rentWeekly) || TBC],
      ["宠物", pets], ["包水电网", Array.isArray(x.bills) ? (x.bills.length ? "包" + x.bills.join("、") + "费" : "不包，租客自付") : bills.length ? "包" + bills.join("、") + "费" : hs.includes("不包水电网") ? "不包，租客自付" : TBC], ["楼层", tag("楼层 ") || (floor ? `${floor} 层` : /高层|high[- ]?rise/i.test(all) ? "高层" : TBC)], ["看房", tag("看房 ") === "定好时间" ? "定时开放" : tag("看房 ") || "预约看房"],
      ["空调", air], ["设施", amen.length ? amen.join("、") : TBC],
      ...(x.verified ? [["核实日期", x.verified]] : []),
    ];
  }

  // 并排对比（最多 3 套）：第一行租金，后面是统一的房屋信息；每行标出各套是否不同，方便一眼看差别
  function compare(list) {
    const L = (list || []).slice(0, 3), S = L.map(specs);
    const rows = [["周租", L.map(x => Number(x.rentWeekly) > 0 ? `$${x.rentWeekly}` : "面议")], ["区域", L.map(x => x.suburb || TBC)]];
    // 按字段名取值，不按第几行：有的房源多一行“核实日期”，按行号取会错位或报错
    const keys = []; S.forEach(r => r.forEach(([k]) => { if (!keys.includes(k)) keys.push(k); }));
    keys.forEach(k => rows.push([k, S.map(r => (r.find(c => c[0] === k) || [k, TBC])[1])]));
    return rows.map(([k, v]) => ({ k, v, diff: new Set(v).size > 1 }));
  }
  const rel = p => /^https?:/.test(p) ? p : "../" + String(p).replace(/^\//, "");
  // 本站照片有小图：photos/s/（宽 480）、photos/m/（宽 960），由 tools/make_thumbs.py 生成；外链照片原样用
  const sized = (p, d) => /^\/?photos\/[^/]+\.(jpe?g|png|webp)$/i.test(String(p)) ? String(p).replace(/^(\/?photos\/)([^/]+)\.\w+$/i, `$1${d}/$2.jpg`) : p;
  // 英文房型说明，给英文搜索用：2 Bed Apartment for Rent in Melbourne CBD
  function enLine(x) {
    const all = [x.title, ...(x.highlights || []), x.desc].join(" ");
    const type = /别墅|独立屋|house/i.test(all) ? "House" : /联排|townhouse/i.test(all) ? "Townhouse" : /车位|car ?park/i.test(x.title || "") && !x.beds ? "Car Park" : "Apartment";
    const beds = x.beds ? `${x.beds} Bed ` : x.beds === 0 ? "Studio " : "";
    return `${beds}${type} for Rent${x.suburb ? " in " + x.suburb : ""}`;
  }

  // 同区优先、马上能住优先，挑最多 n 套其它在租房源，放在独立页底部（已租出的页面最需要它留住来访者）。
  function related(x, all, n) {
    const live = (all || []).filter(y => y && y.status === "live" && String(y.id) !== String(x.id) && safeId(y.id));
    const sc = y => (y.suburb && y.suburb === x.suburb ? 2 : 0) + (y.beds != null && y.beds === x.beds ? 1 : 0);
    return live.map((y, i) => [y, sc(y), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).slice(0, n || 3).map(a => a[0]);
  }

  // extra.vs：比本区中位数高/低的一行（js/rent-vs.js 生成好的 HTML 和 CSS，build-listing-pages.js 传入）
  function render(x, contact, letCount, others, extra) {
    contact = contact || {}; const vs = (extra && extra.vs) || null;
    const tel = x.phone || contact.phone, wx = x.wechat || contact.wechat;
    const P = x.photos || [];
    const t = ogTitle(x), d = ogDesc(x), img = ogImage(x), url = pageUrl(x), pt = pageTitle(x), pd = pageDesc(x);
    const full = `../rentals.html?id=${encodeURIComponent(x.id)}`;
    const msg = encodeURIComponent(`你好，我在好租 Howzu 看到房源：${x.title}（${url}）`);
    const ld = {
      "@context": "https://schema.org", "@type": "Apartment", name: x.title, url, image: P.map(p => ogImage({ photos: [p] })),
      address: { "@type": "PostalAddress", streetAddress: hideUnit(x.address), addressLocality: x.suburb, addressRegion: "VIC", addressCountry: "AU" },
    };
    if (x.beds != null) ld.numberOfRooms = x.beds;
    if (x.baths != null) ld.numberOfBathroomsTotal = x.baths;
    if (x.beds != null) ld.numberOfBedrooms = x.beds;
    const feat = [];
    if (x.furnished === true || x.furnished === false) feat.push({ "@type": "LocationFeatureSpecification", name: "Furnished", value: x.furnished });
    if (x.cars != null) feat.push({ "@type": "LocationFeatureSpecification", name: "Parking spaces", value: Number(x.cars) });
    if (Array.isArray(x.bills)) feat.push({ "@type": "LocationFeatureSpecification", name: "Bills included", value: x.bills.length ? x.bills.map(b => ({ 水: "water", 电: "electricity", 网: "internet", 气: "gas" })[b] || b).join(", ") : false });
    if (x.bondWeeks && x.rentWeekly) feat.push({ "@type": "LocationFeatureSpecification", name: "Bond", value: `${x.bondWeeks} weeks rent (AUD ${x.bondWeeks * x.rentWeekly})` });
    if (feat.length) ld.amenityFeature = feat;
    if (x.pets === true || x.pets === false) ld.petsAllowed = x.pets;
    if (x.verified) ld.dateModified = x.verified;
    // 租金报价：没写周租就不写价格（不编数据），只标可租状态
    const offer = { "@type": "Offer", url, priceCurrency: "AUD", businessFunction: "http://purl.org/goodrelations/v1#LeaseOut",
      availability: isLet(x) ? "https://schema.org/SoldOut" : "https://schema.org/InStock", ...(x.available && !isLet(x) && /^\d{4}-\d{2}-\d{2}$/.test(x.available) ? { availabilityStarts: x.available } : {}),
      offeredBy: { "@type": "Organization", name: "好租 Howzu", url: SITE } };
    if (x.rentWeekly && !isLet(x)) { offer.price = String(x.rentWeekly); offer.priceSpecification = { "@type": "UnitPriceSpecification", price: Number(x.rentWeekly), priceCurrency: "AUD", unitCode: "WEE", unitText: "week" }; }
    ld.offers = offer;
    const crumbs = [["好租 Howzu", SITE + "/"], ["在租房源", SITE + "/rentals.html"]];
    if (AREA_G[x.suburb]) crumbs.push([`${x.suburb} 租房`, `${SITE}/guide/${AREA_G[x.suburb]}.html`]);
    crumbs.push([x.title || "房源", url]);
    const bc = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: crumbs.map(([n, u], i) => ({ "@type": "ListItem", position: i + 1, name: n, item: u })) };
    const tags = [
      x.beds != null ? `🛏 ${x.beds} 房` : "", x.baths != null ? `🛁 ${x.baths} 卫` : "", x.cars != null ? `🚗 ${x.cars ? x.cars + " 车位" : "无车位"}` : "",
    ].filter(Boolean);
    const kf = keyFacts(x);
    const chips = [x.furnished === true ? "带家具" : x.furnished === false ? "不带家具" : x.furnished === "部分家具" ? "部分家具" : "", ...kf.rest].filter(Boolean);
    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(pt)}</title>
<meta name="description" content="${esc(pd)}">
<link rel="canonical" href="${esc(url)}">
${isLet(x) ? '<meta name="robots" content="noindex">\n' : ""}<meta property="og:type" content="website">
<meta property="og:site_name" content="好租 Howzu">
<meta property="og:title" content="${esc(t)}">
<meta property="og:description" content="${esc(d)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(img)}">
<meta property="og:locale" content="zh_CN">
<meta name="twitter:card" content="summary_large_image">
<meta itemprop="name" content="${esc(t)}"><meta itemprop="image" content="${esc(img)}"><meta itemprop="description" content="${esc(d)}">
<link rel="icon" href="/favicon.ico" sizes="32x32"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><meta name="theme-color" content="#0f6b4f">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
<script type="application/ld+json">${JSON.stringify(bc).replace(/</g, "\\u003c")}</script>${P.length && !/^https?:/.test(P[0]) ? `\n<link rel="preload" as="image" href="${esc(rel(sized(P[0], "m")))}" imagesrcset="${esc(rel(sized(P[0], "s")))} 480w, ${esc(rel(sized(P[0], "m")))} 960w" imagesizes="(min-width:880px) 840px, 100vw" fetchpriority="high">` : ""}
<style>
*{box-sizing:border-box}body{margin:0;background:#fff;color:#1d2321;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;line-height:1.6;-webkit-font-smoothing:antialiased}
a{color:inherit}.top{display:flex;align-items:center;justify-content:space-between;padding:12px 20px;max-width:880px;margin:0 auto}
.logo{font-weight:700;text-decoration:none;color:#0f6b4f;letter-spacing:.02em}.top a.all{font-size:14px;color:#6b726f;text-decoration:none}
main{max-width:880px;margin:0 auto;padding:0 20px 120px}
.hero{position:relative;border-radius:16px;overflow:hidden;background:#eee;aspect-ratio:4/3}.hero img{width:100%;height:100%;object-fit:cover;display:block}
.hero .n{position:absolute;right:12px;bottom:12px;background:rgba(0,0,0,.55);color:#fff;font-size:13px;padding:4px 10px;border-radius:99px;text-decoration:none}
.let{position:absolute;right:12px;top:12px;background:#1d2321;color:#fff;font-size:13px;padding:4px 10px;border-radius:99px}
.price{font-size:28px;font-weight:700;margin:20px 0 2px;letter-spacing:-.01em}.price small{font-size:15px;font-weight:500;color:#6b726f}.fixp{margin:2px 0 10px;font-size:13.5px;color:#0f6b4f}.fixp a{color:#0f6b4f;white-space:nowrap}${vs && !isLet(x) ? vs.css : ""}
h1{font-size:19px;font-weight:600;margin:0 0 4px}.addr{color:#6b726f;font-size:14px}
.facts{display:flex;gap:18px;margin:14px 0;font-size:15px;color:#1d2321}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 18px}.chips span{background:#e8f3ee;color:#0f6b4f;font-size:13px;padding:4px 10px;border-radius:99px}
.kf{display:grid;grid-template-columns:repeat(4,1fr);border:1px solid #ece9e2;border-radius:12px;margin:0 0 16px}.kf div{padding:10px 4px;text-align:center;min-width:0}.kf div+div{border-left:1px solid #ece9e2}.kf small{display:block;font-size:12px;color:#6b726f}.kf b{display:block;font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.kf b.m{color:#6b726f;font-weight:500}
.sp{margin:0 0 18px}.sp-h{font-size:15px;font-weight:600;margin-bottom:6px}.sp dl{display:grid;grid-template-columns:1fr 1fr;margin:0;border-top:1px solid #ece9e2}.sp dl div{display:flex;justify-content:space-between;gap:8px;padding:9px 0;border-bottom:1px solid #ece9e2;font-size:14px;min-width:0}.sp dl div:nth-child(odd):not(.w){padding-right:12px}.sp dl div:nth-child(even){padding-left:12px}.sp dl div.w{grid-column:1/-1;padding-left:0}.sp dt{color:#6b726f;flex:none}.sp dd{margin:0;font-weight:500;text-align:right}.sp dd.m{color:#6b726f;font-weight:400}
.tr{border-radius:14px;background:#f2f7f4;padding:12px 14px 11px;margin:0 0 18px}.tr-h{font-size:14px;font-weight:600;color:#0f6b4f;margin-bottom:8px}
.tr-l{display:block;margin-top:9px;font-size:12.5px;font-weight:600;color:#0f6b4f;text-decoration:none}.tr-g{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.tr-g b{display:block;font-size:13px}.tr-g small{display:block;font-size:11.5px;color:#6b726f;line-height:1.35}.tr-n{font-size:12px;color:#6b726f;margin-top:9px;padding-top:8px;border-top:1px solid rgba(15,107,79,.12)}
.desc{white-space:pre-line;font-size:15px;border-top:1px solid #ece9e2;padding-top:18px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:22px 0}.grid img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:10px;display:block}.grid a:only-child{grid-column:1/-1}.grid a:only-child img{aspect-ratio:16/10}@media(max-width:699px){.grid a:last-child:nth-child(odd){grid-column:1/-1}.grid a:last-child:nth-child(odd) img{aspect-ratio:2/1}}
.rel{margin:22px 0 6px}.rel-h{font-size:16px;font-weight:700;margin-bottom:10px}.rel{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.rel-h{grid-column:1/-1}.rel a{text-decoration:none;color:inherit;min-width:0}.rel img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:10px;display:block;background:#eee}.rel b{display:block;font-size:13px;color:#0f6b4f;margin-top:6px}.rel span{display:block;font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rel small{display:block;font-size:12px;color:#6b726f;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.more{display:block;text-align:center;padding:14px;border:1px solid #e4e1d8;border-radius:12px;text-decoration:none;font-size:15px;margin-top:8px}.more.lead{background:#0f6b4f;border-color:#0f6b4f;color:#fff;line-height:1.5;margin-top:16px}.more.lead b{display:block;font-size:16px}
.trust{font-size:13px;color:#6b726f;margin-top:22px}.bc{font-size:12.5px;color:#6b726f;margin:0 0 10px}.bc a{color:#6b726f;text-decoration:none}
.bar{position:fixed;left:0;right:0;bottom:0;background:rgba(255,255,255,.96);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border-top:1px solid #ece9e2;padding:12px 16px calc(12px + env(safe-area-inset-bottom))}
.bar div{max-width:880px;margin:0 auto;display:flex;gap:10px}
.bar a{flex:1;text-align:center;padding:13px 0;border-radius:12px;font-weight:600;font-size:15px;text-decoration:none;background:#0f6b4f;color:#fff}
.bar a.g{background:#e8f3ee;color:#0f6b4f}.bar a.p{flex:1.6}
@media(min-width:700px){.grid{grid-template-columns:repeat(3,1fr)}.hero{aspect-ratio:16/9}}
</style>
<script src="/js/i18n-en.js?v=20261222" defer></script><script src="/js/i18n.js?v=20261117b" defer></script>
<script src="/js/config.js?v=20261107" defer></script><script src="/js/alert-sub.js?v=20261122" defer></script><script src="/js/contact-fab.js?v=20261219" defer></script>
</head>
<body>
<header class="top"><a class="logo" href="../rentals.html">好租 Howzu</a><a class="all" href="../rentals.html">全部房源 ›</a></header>
<main>
<nav class="bc" aria-label="面包屑">${crumbs.slice(0, -1).map(([n, u]) => `<a href="${esc(u.replace(SITE, ""))}">${esc(n)}</a>`).join(" › ")}</nav>
<div class="hero">${P.length ? `<a href="${esc(full)}" aria-label="查看全部照片"><img src="${esc(rel(sized(P[0], "m")))}" srcset="${esc(rel(sized(P[0], "s")))} 480w, ${esc(rel(sized(P[0], "m")))} 960w" sizes="(min-width:880px) 840px, 100vw" width="960" height="720" fetchpriority="high" alt="${esc(x.title)}"></a>` : ""}${P.length > 1 ? `<a class="n" href="${esc(full)}">共 ${P.length} 张照片</a>` : ""}</div>
<div class="price">${isLet(x) ? "已租出" : x.rentWeekly ? `$${esc(x.rentWeekly)}<small> / 周</small>` : "<small>租金请咨询</small>"}</div>${vs && !isLet(x) ? vs.html : ""}${!isLet(x) && x.rentWeekly ? `<p class="fixp"><span>✅ 广告价就是租金，不接受加价抢房</span> · <a href="/guide/apply.html#bidding">维州规定 ›</a></p>` : ""}
<h1>${esc(x.title)}</h1>
<div class="addr">📍 ${esc(hideUnit(x.address))}</div>
${tags.length ? `<div class="facts">${tags.map(esc).join("<span></span>")}</div>` : ""}
${isLet(x) ? "" : `<div class="kf">${kf.cells.map(([k, v]) => `<div><small>${esc(k)}</small><b${v === "咨询" ? ' class="m"' : ""}>${esc(v)}</b></div>`).join("")}</div>`}
${chips.length ? `<div class="chips">${chips.map(c => `<span>${esc(c)}</span>`).join("")}</div>` : ""}
${isLet(x) ? "" : `<div class="sp"><div class="sp-h">房屋信息</div><dl>${specs(x).map(([k, v]) => `<div${k === "设施" || k === "空调" ? ' class="w"' : ""}><dt>${esc(k)}</dt><dd${v === TBC ? ' class="m"' : ""}>${esc(v)}</dd></div>`).join("")}</dl></div>`}
${isLet(x) ? "" : (T => `<div class="tr"><div class="tr-h">✓ ${esc(T.title)}</div><div class="tr-g">${T.items.map(([b, s]) => `<div><b>${esc(b)}</b><small>${esc(s)}</small></div>`).join("")}</div>${T.note ? `<div class="tr-n">${esc(T.note)}</div>` : ""}${T.guide ? `<a class="tr-l" href="${esc(T.guide)}">押金怎么交、怎么退？看中文指南 ›</a>` : ""}</div>`)(trust(x, letCount))}${isLet(x) ? "" : `<a class="tr-l" href="/guide/study-abroad.html?house=${encodeURIComponent(x.id)}#book">${x.agency || x.user ? "✈️ 人在国外？预约代看房 ›" : "✈️ 人在国外？免费约看房 ›"}</a>`}${AREA_G[x.suburb] ? `<a class="tr-l" href="/guide/${AREA_G[x.suburb]}.html">住在 ${esc(x.suburb)}：免费电车区、到大学距离、对口学区 ›</a>` : ""}
${x.desc ? `<div class="desc"${x.descEn ? ` data-en="${esc(x.descEn)}"` : ""}>${esc(x.desc)}</div>` : ""}
${P.length > 1 ? `<div class="grid">${P.slice(1, 7).map((p, i) => `<a href="${esc(full)}" aria-label="查看第 ${i + 2} 张照片"><img src="${esc(rel(sized(p, "s")))}" width="480" height="360" alt="" loading="lazy"></a>`).join("")}</div>` : ""}
${isLet(x) ? `<a class="more lead" href="${esc(leadUrl(x))}"><b>🔔 想租同楼或附近的房？</b>留下需求，有空房第一时间通知你 ›</a>` : ""}
${others && others.length ? `<div class="rel"><div class="rel-h">${isLet(x) ? "这些现在可以租" : "其他在租房源"}</div>${others.map(y => `<a href="${esc(y.page || y.id)}.html" data-act="rel" data-id="${esc(y.id)}">${(y.photos || [])[0] ? `<img src="${esc(rel(sized(y.photos[0], "s")))}" width="480" height="360" alt="" loading="lazy">` : ""}<b>${esc(priceText(y))}</b><span>${esc((y.title || y.suburb || "").split("·")[0].trim())}</span><small>${esc([y.beds != null ? y.beds + " 房" : "", y.baths != null ? y.baths + " 卫" : "", y.cars ? y.cars + " 车位" : ""].filter(Boolean).join(" · ") || y.suburb || "")}</small></a>`).join("")}</div>` : ""}
<a class="more" href="${esc(full)}">查看全部照片 · 看对口学区 ›</a>
<a class="more" href="../rentals.html">${isLet(x) ? "这套已租出，看看其他在租房源 ›" : "看看其他在租房源 ›"}</a>
<div class="alert-sub" data-suburb="${esc(x.suburb || "")}" data-beds="${esc(x.beds != null ? x.beds : "")}" data-max="${esc(Number(x.rentWeekly) > 0 ? Math.ceil(Number(x.rentWeekly) * 1.1 / 10) * 10 : "")}"></div>
<p class="trust">${x.agency ? `好租 Howzu · 由 ${esc(x.agency)} 提供 · 中文咨询` : x.user ? "好租 Howzu · 个人发布、好租已审核 · 全程中文" : "好租 Howzu · 持牌物业管理 · 全程中文服务"}</p>
</main>
${isLet(x) ? `<nav class="bar"><div><a class="g" href="../rentals.html" data-act="more" data-id="${esc(x.id)}">看在租房源</a><a class="p" href="${esc(leadUrl(x))}" data-act="lead" data-id="${esc(x.id)}">🔔 同楼或附近有空房通知我</a></div></nav>` : ""}
${isLet(x) || !tel ? "" : `<nav class="bar"><div><a class="g" href="sms:${esc(tel)}?&amp;body=${msg}" data-act="sms" data-id="${esc(x.id)}">💬 短信</a><a class="g" href="tel:${esc(tel)}" data-act="call" data-id="${esc(x.id)}">📞 电话</a><a class="p" href="${esc(full)}#book" data-act="book" data-id="${esc(x.id)}">📅 预约看房</a></div></nav>`}
${!isLet(x) && !tel && wx ? `<nav class="bar"><div><a href="${esc(full)}">微信咨询：${esc(wx)}</a></div></nav>` : ""}
<script src="/js/config.js?v=20261107"></script><script src="/js/track.js?v=20261114" defer></script>
</body>
</html>
`;
  }

  const STATIC = [
    ["https://howzu.com.au/", "monthly", "1.0"],
    ["https://howzu.com.au/rentals.html", "daily", "0.9"],
    ["https://howzu.com.au/invest.html", "monthly", "0.8"],
    ["https://howzu.com.au/rents.html", "weekly", "0.8"],
    ["https://howzu.com.au/post.html", "monthly", "0.6"],
    ["https://howzu.com.au/guide/property.html", "weekly", "0.7"],
    ["https://howzu.com.au/guide/bond.html", "monthly", "0.7"],
    ["https://howzu.com.au/guide/apply.html", "monthly", "0.7"],
  ];
  // guides：guide/ 目录下的其它文章文件名（如 "cgt-discount.html"），由构建脚本读目录传进来，写新文章不用再改这里。
  function sitemap(listings, guides, more) {
    const have = new Set(STATIC.map(r => r[0]));
    const extra = (guides || []).filter(f => /^[a-z0-9-]+\.html$/.test(f)).sort().map(f => ["https://howzu.com.au/guide/" + f, "monthly", "0.7"]).filter(r => !have.has(r[0]));
    const rows = STATIC.concat(extra).map(([u, f, p]) => `  <url><loc>${u}</loc><changefreq>${f}</changefreq><priority>${p}</priority></url>`);
    for (const x of listings) if (x.status === "live") rows.push(`  <url><loc>${esc(pageUrl(x))}</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>`);
    // 其它独立页（如 sale/ 在售房），由构建脚本读目录传进来
    for (const u of more || []) rows.push(`  <url><loc>${esc(u)}</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>`);
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join("\n")}\n</urlset>\n`;
  }
  // 区域租房指南（guide/area-*.html，由 tools/area_pages.py 生成）
  const AREA_G = {"Melbourne CBD": "area-melbourne-cbd", "Melbourne": "area-melbourne-cbd", "Carlton": "area-carlton", "Southbank": "area-southbank", "Docklands": "area-docklands", "Box Hill": "area-box-hill", "Clayton": "area-clayton", "Glen Waverley": "area-glen-waverley", "Burwood": "area-burwood", "North Melbourne": "area-north-melbourne", "Parkville": "area-parkville", "South Yarra": "area-south-yarra", "Hawthorn": "area-hawthorn", "Footscray": "area-footscray", "Brunswick": "area-brunswick", "Caulfield East": "area-caulfield", "Doncaster": "area-doncaster", "Balwyn": "area-balwyn", "Camberwell": "area-camberwell", "Kew": "area-kew", "Mount Waverley": "area-mount-waverley", "Blackburn": "area-blackburn", "Richmond": "area-richmond", "St Kilda": "area-st-kilda", "Point Cook": "area-point-cook", "Bundoora": "area-bundoora"};
  const safeId = id => /^[\w-]+$/.test(String(id || ""));

  // 信任信息：自管房源讲清楚我们的保障；个人发布的房源给防骗提醒（不替私人房东做承诺）
  function trust(x, letCount) {
    if (x && x.agency) return { // 中介授权展示的房源（REAXML 自动导入）
      kind: "user", title: `由 ${x.agency} 提供 · 持牌中介`,
      items: [["看房签约", "由中介负责"], ["押金交 RTBA", "不交现金给个人"], ["签标准合同", "维州 CAV 标准租约"]],
      note: `这是 ${x.agency} 授权好租展示的房源${x.agencyPhone ? "，中介电话 " + x.agencyPhone : ""}。通过好租咨询，我们会把你的需求转给中介。`,
      guide: "/guide/first-rental.html#scam", guideText: "第一次在墨尔本租房？看要准备什么 ›",
    };
    if (x && x.user) return {
      kind: "user", title: "个人发布 · 好租已审核",
      items: [["看房前不转账", "不要先付定金或押金"], ["押金交 RTBA", "不交现金给个人"], ["签标准合同", "维州 CAV 标准租约"]],
      note: "这是房东或租客自己发布的房源，好租只做了信息审核。",
      guide: "/guide/first-rental.html#scam", guideText: "怎么识别租房骗局？看防骗 6 招 ›",
    };
    const n = +letCount || 0;
    return {
      kind: "own", title: "好租直管 · 持牌物业管理",
      items: [["零中介费", "看房签约不收费"], ["押金政府托管", "存进维州 RTBA"], ["全程中文", "看房、签约、报修"]],
      note: n > 0 ? `我们已帮 ${n} 套同类房源找到租客` : "",
      cases: n,
      guide: "/guide/bond.html",
    };
  }

  // 列表卡片：每套房同样几项（楼层 / 家具 / 楼内设施），取自房屋信息表；待确认的不显示，不编
  const CARD_AMEN = ["泳池", "健身房", "阳台", "空调", "洗碗机"];
  function cardFacts(x) {
    const S = Object.fromEntries(specs(x)), out = [];
    if (S["楼层"] !== TBC) out.push(S["楼层"]);
    if (S["家具"] !== TBC) out.push(S["家具"]);
    if (S["设施"] !== TBC) CARD_AMEN.filter(a => S["设施"].split("、").includes(a)).slice(0, 2).forEach(a => out.push(a));
    return out;
  }
  const api = { pageTitle, pageDesc, enLine, sized, availText, availNow, leadUrl, bondWithAmt, cardFacts, keyFacts, airText, specs, compare, TBC, trust, render, related, sitemap, ogTitle, ogDesc, ogImage, pageUrl, hideUnit, safeId };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ListingPage = api;
})(this);
