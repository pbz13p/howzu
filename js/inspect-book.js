// 代看房预约（先手工接单，不在线收款）：存进 listings 表，kind = "代看房"，status = "pending"（公众读不到），后台“询盘”里可单独筛选。
// 页面放 <div id="ibook"></div>；房源页链接 /guide/study-abroad.html?house=<房源 id>#book 会自动填上房源。
// 自管房源（data/listings.json）走免费约看：维州 RTA s.51(2) 不准向租客收看房费（CAV Penalties 页，2026-12-16 核对）。
(function () {
  const KIND = "代看房";
  const T = s => (window.HowzuLang ? HowzuLang.t(s) : s);
  // 纯函数：表单值 → 要存的行（Node 测试也用）
  function row(v, page, src) {
    const c = String(v.contact || "").trim(), what = String(v.house || "").trim(), when = String(v.when || "").trim();
    const phone = /^[+\d][\d\s()-]{7,}$/.test(c);
    return { status: "pending", kind: KIND, title: ("代看房预约 · " + (what || "未填房源")).slice(0, 80), address: ("代看房：" + (what || "未填房源")).slice(0, 200),
      highlights: ["代看房", v.live ? "要视频直播" : "照片视频报告"], photos: [],
      description: ["想看的房源：" + (what || "未填"), "时间：" + (when || "未填"), "视频直播看房：" + (v.live ? "要" : "不用"), "联系：" + c, "页面：" + page, src ? "渠道：" + src : ""].filter(Boolean).join("\n").slice(0, 3000),
      contact_phone: phone ? c.slice(0, 30) : null, contact_wechat: phone ? null : c.slice(0, 40) };
  }
  // 房源在好租自管名单（data/listings.json）里、在租、不是中介授权的 → 自管房源。看自己管的房子不能按“代看房”报价收费，走免费约看
  function ownListing(list, id) { return (list || []).find(x => x && id && String(x.id) === String(id) && x.status === "live" && !x.agency && !x.user) || null; }
  // 自管房源约看：存成已有的“求租需求”（后台和询盘转发都认得），不进“代看房”收费单
  function ownRow(v, x, page, src) {
    const c = String(v.contact || "").trim(), phone = /^[+\d][\d\s()-]{7,}$/.test(c), when = String(v.when || "").trim();
    return { status: "pending", kind: "求租需求", title: ("海外约看房 · " + x.title).slice(0, 80), address: ("求租：" + (x.address || x.title)).slice(0, 200), suburb: x.suburb || null,
      highlights: ["人在国外约看房", v.live ? "想视频看房" : "看房方式待定"], photos: [],
      description: ["想看的房源：" + x.title + "（房源编号 " + x.id + "）", "时间：" + (when || "未填"), "视频看房：" + (v.live ? "想要" : "没选"), "好租自管房源，看房不收费", "联系：" + c, "页面：" + page, src ? "渠道：" + src : ""].filter(Boolean).join("\n").slice(0, 3000),
      contact_phone: phone ? c.slice(0, 30) : null, contact_wechat: phone ? null : c.slice(0, 40) };
  }
  function check(v) {
    if (String(v.house || "").trim().length < 5) return "请填房源链接或地址";
    if (String(v.contact || "").trim().length < 5) return "请留微信号、邮箱或电话";
    return "";
  }
  if (typeof module !== "undefined") { module.exports = { row, check, ownListing, ownRow, KIND }; return; }
  const box = document.getElementById("ibook"); if (!box) return;
  const C = window.HOWZU || {}, PHONE = "0431438595";
  const q = new URLSearchParams(location.search), house = q.get("house") || "";
  const pre = house ? (/^https?:/.test(house) ? house : "https://howzu.com.au/rent/" + house + ".html") : "";
  box.innerHTML = `<form novalidate>
    <input name="house" placeholder="${T("想看的房源链接或地址")}" value="${pre.replace(/"/g, "&quot;")}" required>
    <input name="when" placeholder="${T("希望什么时候看（例：12 月第一周）")}">
    <input name="contact" placeholder="${T("微信号或邮箱（电话也行）")}" required>
    <label class="ck"><input type="checkbox" name="live"> ${T("要视频直播看房")}</label>
    <input name="website" tabindex="-1" autocomplete="off" style="display:none">
    <button class="go">${T("提交预约，先报价")}</button><div class="m">${T("1 个工作日内用微信或邮件回复你报价。联系方式只有好租工作人员能看到。")}</div></form>`;
  const f = box.querySelector("form"), m = box.querySelector(".m");
  const ev = n => { try { HowzuTrack.ev(n); } catch (_) {} };
  let own = null;
  // 漏斗：open（从房源页点进来）→ start（开始填）→ book（提交成功）；自管房源带 -own
  f.addEventListener("focusin", () => ev("inspect:start" + (own ? "-own" : "")), { once: true });
  // 自管房源：整块换成免费约看，房源已选好，只剩联系方式必填
  function ownMode(x) {
    own = x;
    const sec = box.closest("section"), set = (el, zh) => { if (el) { el.removeAttribute("data-en"); el.textContent = T(zh); } };
    if (sec) {
      set(sec.querySelector("h2"), "人在国外？免费约看这套房");
      set(sec.querySelector("h2 + p"), "这套房由好租自己管理，看房不收任何费用。留个联系方式就行：");
      const li = sec.querySelectorAll("ul li"), say = ["来不了现场，可以要求视频看房，我们回复你能安排的时间。", "朋友能替你来看，也可以用这个表约时间。", "没看过房之前不要转账；押金只交政府 RTBA。"];
      li.forEach((el, i) => say[i] ? set(el, say[i]) : el.remove());
      set(sec.querySelector(".price"), "看房免费，网上不收任何钱。");
      set(sec.querySelector("#ibook ~ .sm"), "这套房我们代表房东管理。签约用维州标准租约，租客零中介费。");
    }
    const h = document.createElement("div"); h.className = "own"; h.style.cssText = "background:#fff;border:1px solid #cdd;border-radius:8px;padding:10px;font-weight:600";
    h.textContent = "🏠 " + x.title + (x.rentWeekly ? " · $" + x.rentWeekly + "/" + T("周") : "");
    f.house.style.display = "none"; f.prepend(h);
    f.contact.after(f.when); // 必填的联系方式放最前面
    f.live.nextSibling.textContent = " " + T("想视频看房");
    f.querySelector(".go").textContent = T("免费约看房");
    m.textContent = T("1 个工作日内用微信或邮件回复你。联系方式只有好租工作人员能看到。");
  }
  const idOf = s => (String(s).match(/howzu\.com\.au\/rent\/([^/?#\s]+)\.html/) || String(s).match(/howzu\.com\.au\/rentals\.html\?id=([^&#\s]+)/) || [])[1] || "";
  const tryOwn = id => id ? fetch("/data/listings.json").then(r => r.json()).then(d => { const x = ownListing(d.listings, id); if (x && !own) ownMode(x); }).catch(() => {}) : Promise.resolve();
  if (pre) tryOwn(idOf(pre)).then(() => ev("inspect:open" + (own ? "-own" : "")));
  f.onsubmit = async e => {
    e.preventDefault(); if (f.website.value) return;
    const v = { house: f.house.value, when: f.when.value, contact: f.contact.value, live: f.live.checked }, err = check(v);
    if (err) { m.textContent = T(err); m.style.color = "#c0392b"; return; }
    if (!own) await tryOwn(idOf(v.house)); // 手动贴了好租自管房源的链接，也走免费约看
    const src = window.HowzuTrack && HowzuTrack.src ? HowzuTrack.src() : "", b = f.querySelector(".go"); b.disabled = true;
    try {
      const r = await fetch(`${C.SUPABASE_URL}/rest/v1/listings`, { method: "POST", headers: { apikey: C.SUPABASE_ANON_KEY, Authorization: "Bearer " + C.SUPABASE_ANON_KEY, "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify(own ? ownRow(v, own, location.href, src) : row(v, location.href, src)) });
      if (!r.ok) throw 0;
      f.innerHTML = `<div style="color:#0f6b4f;font-weight:600;padding:8px 0">${T(own ? "✅ 收到了！我们会尽快联系你约时间。" : "✅ 收到了！我们会尽快把报价发给你。")}</div>`;
      ev("inspect:book" + (own ? "-own" : "")); if (own) ev("lead-send:" + own.id); // 自管约看算进“询盘”
    } catch (_) { b.disabled = false; m.style.color = "#c0392b"; m.textContent = T("没提交成功，请直接电话或短信") + " " + PHONE; }
  };
})();
