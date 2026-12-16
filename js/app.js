/* 養樂多寵物樂園 — 核心腳本（由球球重建，2026-12-16）
對應 index.html：倒數、優惠碼複製、手機選單、商品搜尋／分類、
商品詳情彈窗、預購清單、好評、FAQ 手風琴、Toast。
商品資料來自 js/data.js（PRODUCTS / REVIEWS / FAQS）。 */

(function () {
"use strict";
var $ = function (id) { return document.getElementById(id); };
var STORAGE_KEY = "yamlado-preorder-v1";
function el(tag, cls, text) {
var n = document.createElement(tag);
if (cls) n.className = cls;
if (text !== undefined && text !== null) n.textContent = text;
return n;
}
function fmt(n) { return "NT$ " + Number(n).toLocaleString("zh-TW"); }
function pad(n) { return String(n).padStart(2, "0"); }
var toastTimer = null;
function toast(msg) {
var box = $("toastNotice");
var txt = $("toastNoticeText");
if (!box || !txt) return;
txt.textContent = msg;
box.classList.add("show");
if (toastTimer) clearTimeout(toastTimer);
toastTimer = setTimeout(function () { box.classList.remove("show"); }, 2400);
}
function initCountdown() {
var end = new Date(PROMO_END);
var daysEl = $("countDays"), hoursEl = $("countHours"),
minsEl = $("countMinutes"), secsEl = $("countSeconds"),
badge = $("promoExpiredBadge"), wrap = $("promoCountdownWrap");
if (!daysEl || isNaN(end.getTime())) return;
function tick() {
var diff = end.getTime() - Date.now();
if (diff <= 0) {
daysEl.textContent = "00"; hoursEl.textContent = "00";
minsEl.textContent = "00"; secsEl.textContent = "00";
if (badge) badge.style.display = "inline-block";
if (wrap) wrap.style.display = "none";
return;
}
var d = Math.floor(diff / 86400000);
var h = Math.floor(diff / 3600000) % 24;
var m = Math.floor(diff / 60000) % 60;
var s = Math.floor(diff / 1000) % 60;
daysEl.textContent = pad(d); hoursEl.textContent = pad(h);
minsEl.textContent = pad(m); secsEl.textContent = pad(s);
}
tick();
setInterval(tick, 1000);
}
function copyText(text, okMsg) {
function done() { toast(okMsg); }
if (navigator.clipboard && navigator.clipboard.writeText) {
navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
} else { fallbackCopy(text); done(); }
}
function fallbackCopy(text) {
var ta = document.createElement("textarea");
ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
document.body.appendChild(ta); ta.select();
try { document.execCommand("copy"); } catch (e) {}
document.body.removeChild(ta);
}
function initMenu() {
var btn = $("menuToggle"), nav = $("navMenu");
if (!btn || !nav) return;
var ham = btn.querySelector(".icon-hamburger"), close = btn.querySelector(".icon-close");
btn.addEventListener("click", function () {
var open = nav.classList.toggle("open");
btn.setAttribute("aria-expanded", open ? "true" : "false");
if (ham) ham.style.display = open ? "none" : "";
if (close) close.style.display = open ? "" : "none";
});
nav.querySelectorAll("a").forEach(function (a) {
a.addEventListener("click", function () {
nav.classList.remove("open");
btn.setAttribute("aria-expanded", "false");
if (ham) ham.style.display = ""; if (close) close.style.display = "none";
});
});
}
var activeCategory = "全部";
var searchKeyword = "";
function filteredProducts() {
return PRODUCTS.filter(function (p) {
var okCat = activeCategory === "全部" || p.category === activeCategory;
if (!okCat) return false;
if (!searchKeyword) return true;
var hay = (p.name + " " + p.category + " " + p.pet + " " + p.shortDesc + " " + (p.tags || []).join(" ")).toLowerCase();
return hay.indexOf(searchKeyword.toLowerCase()) !== -1;
});
}
function discounted(price) { return Math.round(price * (1 - PROMO_DISCOUNT_RATE)); }
function renderCategories() {
var box = $("categoryFilters");
if (!box) return;
box.innerHTML = "";
CATEGORIES.forEach(function (c) {
var b = el("button", "category-btn" + (c === activeCategory ? " active" : ""), c);
b.type = "button";
b.setAttribute("aria-pressed", c === activeCategory ? "true" : "false");
b.addEventListener("click", function () { activeCategory = c; renderCategories(); renderProducts(); });
box.appendChild(b);
});
}
function renderProducts() {
var grid = $("productGrid");
if (!grid) return;
grid.innerHTML = "";
var list = filteredProducts();
if (!list.length) {
var empty = el("p", "catalog-empty", "沒有找到符合的商品，試試其他關鍵字或分類。");
empty.style.gridColumn = "1 / -1";
grid.appendChild(empty);
return;
}
list.forEach(function (p) {
var card = el("article", "product-card");
card.tabIndex = 0;
var icon = el("div", "product-emoji", p.emoji || "🐾");
icon.setAttribute("aria-hidden", "true");
var body = el("div", "product-body");
body.appendChild(el("span", "product-category", p.category + " · " + p.pet));
body.appendChild(el("h3", "product-name", p.name));
body.appendChild(el("p", "product-short", p.shortDesc));
var foot = el("div", "product-footer");
var priceWrap = el("div", "product-price-wrap");
priceWrap.appendChild(el("strong", "product-price", fmt(discounted(p.price))));
if (p.originalPrice && p.originalPrice > p.price) {
priceWrap.appendChild(el("span", "product-old-price", fmt(p.originalPrice)));
}
foot.appendChild(priceWrap);
var addBtn = el("button", "btn btn-primary btn-sm", "加入預購");
addBtn.type = "button";
addBtn.addEventListener("click", function (e) { e.stopPropagation(); addToPreorder(p.id); });
foot.appendChild(addBtn);
body.appendChild(foot);
card.appendChild(icon); card.appendChild(body);
card.addEventListener("click", function () { openModal(p); });
card.addEventListener("keydown", function (e) { if (e.key === "Enter") openModal(p); });
grid.appendChild(card);
});
}
function initCatalog() {
renderCategories(); renderProducts();
var input = $("catalogSearch"), clearBtn = $("searchClearBtn");
if (input) input.addEventListener("input", function () { searchKeyword = input.value.trim(); renderProducts(); });
if (clearBtn) clearBtn.addEventListener("click", function () {
searchKeyword = ""; if (input) { input.value = ""; input.focus(); } renderProducts();
});
}
var currentModalProduct = null;
function openModal(p) {
currentModalProduct = p;
var overlay = $("productModal");
if (!overlay) return;
$("modalCategory").textContent = p.category + " · " + p.pet;
$("modalTitle").textContent = p.name;
$("modalPrice").textContent = fmt(discounted(p.price)) + (p.originalPrice ? "（原價 " + fmt(p.originalPrice) + "）" : "");
$("modalShortDesc").textContent = p.shortDesc;
$("modalFullDesc").textContent = p.fullDesc;
$("modalSpec").textContent = p.spec;
overlay.classList.add("show");
overlay.setAttribute("aria-hidden", "false");
document.body.style.overflow = "hidden";
}
function closeModal() {
var overlay = $("productModal");
if (!overlay) return;
overlay.classList.remove("show");
overlay.setAttribute("aria-hidden", "true");
document.body.style.overflow = "";
currentModalProduct = null;
}
function initModal() {
var overlay = $("productModal");
if (!overlay) return;
$("modalCloseBtn").addEventListener("click", closeModal);
$("modalCancelBtn").addEventListener("click", closeModal);
overlay.addEventListener("click", function (e) { if (e.target === overlay) closeModal(); });
document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeModal(); });
$("modalAddToCartBtn").addEventListener("click", function () {
if (currentModalProduct) { addToPreorder(currentModalProduct.id); closeModal(); }
});
}
var preorder = {};
function loadPreorder() {
try { preorder = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") || {}; } catch (e) { preorder = {}; }
}
function savePreorder() {
try { localStorage.setItem(STORAGE_KEY, JSON.stringify(preorder)); } catch (e) {}
}
function preorderCount() {
return Object.keys(preorder).reduce(function (s, id) { return s + (preorder[id] || 0); }, 0);
}
function addToPreorder(id) {
preorder[id] = (preorder[id] || 0) + 1;
savePreorder(); renderPreorder();
var p = PRODUCTS.find(function (x) { return x.id === id; });
toast(p ? "已加入預購清單：" + p.name : "已加入預購清單");
}
function renderPreorder() {
var list = $("preorderList"), empty = $("preorderEmpty"),
summary = $("preorderSummary"), formBox = $("preorderFormBox"),
badge = $("navPreorderCount");
if (!list) return;
list.innerHTML = "";
var ids = Object.keys(preorder).filter(function (id) { return preorder[id] > 0; });
var count = preorderCount();
if (badge) { badge.textContent = String(count); badge.style.display = count ? "inline-block" : "none"; }
if (!ids.length) {
if (empty) empty.style.display = "";
if (summary) summary.style.display = "none";
if (formBox) formBox.style.display = "none";
return;
}
if (empty) empty.style.display = "none";
if (summary) summary.style.display = "";
if (formBox) formBox.style.display = "";
var subtotal = 0;
ids.forEach(function (id) {
var p = PRODUCTS.find(function (x) { return x.id === id; });
if (!p) return;
var qty = preorder[id];
subtotal += discounted(p.price) * qty;
var row = el("div", "preorder-item");
var info = el("div", "preorder-item-info");
info.appendChild(el("strong", "", p.name));
info.appendChild(el("span", "preorder-item-price", fmt(discounted(p.price)) + " × " + qty));
row.appendChild(info);
var ctrls = el("div", "preorder-item-controls");
var minus = el("button", "qty-btn", "−"); minus.type = "button"; minus.setAttribute("aria-label", "減少數量");
minus.addEventListener("click", function () { preorder[id]--; if (preorder[id] <= 0) delete preorder[id]; savePreorder(); renderPreorder(); });
var qtyEl = el("span", "qty-num", String(qty));
var plus = el("button", "qty-btn", "+"); plus.type = "button"; plus.setAttribute("aria-label", "增加數量");
plus.addEventListener("click", function () { preorder[id]++; savePreorder(); renderPreorder(); });
var del = el("button", "qty-btn qty-del", "✕"); del.type = "button"; del.setAttribute("aria-label", "移除商品");
del.addEventListener("click", function () { delete preorder[id]; savePreorder(); renderPreorder(); });
ctrls.appendChild(minus); ctrls.appendChild(qtyEl); ctrls.appendChild(plus); ctrls.appendChild(del);
row.appendChild(ctrls);
list.appendChild(row);
});
var discount = Math.round(subtotal * PROMO_DISCOUNT_RATE / (1 - PROMO_DISCOUNT_RATE) * 0) + Math.round((subtotal / (1 - PROMO_DISCOUNT_RATE) - subtotal));
// 上面以 88 折價為小計：折抵 = 原價小計 - 88 折小計，簡化為小計的 12/88
discount = Math.round(subtotal * PROMO_DISCOUNT_RATE / (1 - PROMO_DISCOUNT_RATE));
var total = subtotal;
// 注意：discounted() 已是 88 折價，subtotal 即為應付總額；折抵僅供顯示參考
var origSubtotal = ids.reduce(function (s, id) {
var p = PRODUCTS.find(function (x) { return x.id === id; });
return s + (p ? p.price * preorder[id] : 0);
}, 0);
discount = origSubtotal - subtotal;
$("summarySubtotal").textContent = fmt(origSubtotal);
var discRow = $("summaryDiscountRow");
if (discRow) discRow.style.display = discount > 0 ? "" : "none";
$("summaryDiscount").textContent = "- " + fmt(discount);
$("summaryTotal").textContent = fmt(total);
}
function preorderText() {
var nick = ($("customerNickname") || {}).value || "";
var notes = ($("customerNotes") || {}).value || "";
var lines = ["【養樂多寵物樂園】毛孩預購明細", "聯絡人：" + (nick || "（未填寫）"), ""];
var subtotal = 0;
Object.keys(preorder).forEach(function (id) {
var p = PRODUCTS.find(function (x) { return x.id === id; });
if (!p || !preorder[id]) return;
var line = discounted(p.price) * preorder[id];
subtotal += line;
lines.push("・" + p.name + " × " + preorder[id] + "　" + fmt(line));
});
lines.push("", "預估總金額（88 折後）：" + fmt(subtotal), "優惠碼：PET888");
if (notes) lines.push("備註：" + notes);
lines.push("", "請貼給官方 LINE 或 IG 專人核對現貨，謝謝！");
return lines.join("\n");
}
function initPreorder() {
loadPreorder(); renderPreorder();
var copyBtn = $("copyPreorderBtn"), dlBtn = $("downloadTxtBtn");
if (copyBtn) copyBtn.addEventListener("click", function () {
var nick = $("customerNickname");
if (nick && !nick.value.trim()) { $("nicknameFeedback").style.display = "block"; nick.focus(); toast("請先填寫聯絡人暱稱"); return; }
copyText(preorderText(), "已複製預購明細，可貼給官方 LINE 或 IG");
});
if (dlBtn) dlBtn.addEventListener("click", function () {
var nick = $("customerNickname");
if (nick && !nick.value.trim()) { $("nicknameFeedback").style.display = "block"; nick.focus(); toast("請先填寫聯絡人暱稱"); return; }
var blob = new Blob([preorderText()], { type: "text/plain;charset=utf-8" });
var a = document.createElement("a");
a.href = URL.createObjectURL(blob); a.download = "養樂多預購單.txt";
document.body.appendChild(a); a.click(); a.remove();
setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
toast("已下載預購單 .txt");
});
}
function renderReviews() {
var grid = $("reviewGrid");
if (!grid) return;
grid.innerHTML = "";
REVIEWS.forEach(function (r) {
var card = el("article", "review-card");
card.appendChild(el("div", "review-stars", "★".repeat(r.stars) + "☆".repeat(5 - r.stars)));
card.appendChild(el("p", "review-text", r.text));
var who = el("div", "review-author");
who.appendChild(el("strong", "", r.name));
who.appendChild(el("span", "", " · " + r.pet));
card.appendChild(who);
grid.appendChild(card);
});
}
function renderFaqs() {
var list = $("faqList");
if (!list) return;
list.innerHTML = "";
FAQS.forEach(function (f) {
var item = el("div", "faq-item");
var q = el("button", "faq-question", f.q);
q.type = "button"; q.setAttribute("aria-expanded", "false");
var a = el("div", "faq-answer");
a.appendChild(el("p", "", f.a));
q.addEventListener("click", function () {
var open = item.classList.toggle("open");
q.setAttribute("aria-expanded", open ? "true" : "false");
});
item.appendChild(q); item.appendChild(a);
list.appendChild(item);
});
}
document.addEventListener("DOMContentLoaded", function () {
initCountdown(); initMenu(); initCatalog(); initModal(); initPreorder();
renderReviews(); renderFaqs();
var copyBtn = $("copyPromoBtn");
if (copyBtn) copyBtn.addEventListener("click", function () { copyText(PROMO_CODE, "已複製優惠碼 PET888"); });
});
})();
