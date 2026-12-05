// Spley Ventures Unified Conversion Hub — Category Filter, Search & Copy Helpers

const pills = document.querySelectorAll(".filter-pill");
const cards = document.querySelectorAll(".v-card");
const searchInput = document.getElementById("venture-search");

let activeCategory = "all";

function applyFilters() {
  const q = (searchInput?.value || "").trim().toLowerCase();
  cards.forEach((card) => {
    const cats = (card.dataset.category || "").trim().split(/\s+/).filter(Boolean);
    const text = card.textContent.toLowerCase();
    const catMatch = activeCategory === "all" || cats.includes(activeCategory);
    const textMatch = !q || text.includes(q);
    card.hidden = !(catMatch && textMatch);
  });
}

pills.forEach((pill) => {
  pill.addEventListener("click", () => {
    activeCategory = pill.dataset.filter || "all";
    pills.forEach((p) => p.classList.toggle("active", p === pill));
    applyFilters();
  });
});

searchInput?.addEventListener("input", applyFilters);

document.querySelectorAll("[data-copy]").forEach((btn) => {
  btn.addEventListener("click", async () => {
    const val = btn.getAttribute("data-copy");
    if (!val) return;
    try {
      await navigator.clipboard.writeText(val);
      const prev = btn.textContent;
      btn.textContent = "Copied!";
      setTimeout(() => {
        btn.textContent = prev;
      }, 1500);
    } catch {
      window.prompt("Copy to clipboard:", val);
    }
  });
});

document.querySelectorAll("[data-copy-target]").forEach((btn) => {
  btn.addEventListener("click", async () => {
    const targetId = btn.getAttribute("data-copy-target");
    const targetEl = targetId ? document.getElementById(targetId) : null;
    const val = targetEl?.textContent?.trim();
    if (!val) return;
    try {
      await navigator.clipboard.writeText(val);
      const prev = btn.textContent;
      btn.textContent = "Copied JSON!";
      setTimeout(() => {
        btn.textContent = prev;
      }, 1600);
    } catch {
      window.prompt("Copy JSON to clipboard:", val);
    }
  });
});


// Cycle 2 CRO: Live urgent deadline countdowns + anchor-jump filter reset
(function initUrgentCountdowns() {
  const targets = [
    ["cd-dec8", Date.parse("2026-12-08T23:59:59Z")],
    ["cd-dec11", Date.parse("2026-12-11T23:59:59Z")],
    ["cd-dec31", Date.parse("2026-12-31T23:59:59Z")]
  ];
  const fmt = (ms) => {
    const diff = Math.max(0, ms - Date.now());
    const d = Math.floor(diff / 86400000);
    const h = Math.floor((diff % 86400000) / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    return `${d}d ${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m left`;
  };
  const tick = () => {
    targets.forEach(([id, ts]) => {
      const el = document.getElementById(id);
      if (el) el.textContent = fmt(ts);
    });
  };
  tick();
  setInterval(tick, 30000);
})();

document.querySelectorAll(".jump-card").forEach((link) => {
  link.addEventListener("click", () => {
    activeCategory = "all";
    if (searchInput) searchInput.value = "";
    pills.forEach((p) => p.classList.toggle("active", p.dataset.filter === "all"));
    applyFilters();
  });
});
