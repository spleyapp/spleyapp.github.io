// Spley Ventures Unified Conversion Hub — Category Filter, Search & Copy Helpers

const pills = document.querySelectorAll(".filter-pill");
const cards = document.querySelectorAll(".v-card");
const searchInput = document.getElementById("venture-search");

let activeCategory = "all";

function applyFilters() {
  const q = (searchInput?.value || "").trim().toLowerCase();
  cards.forEach((card) => {
    const cat = card.dataset.category || "";
    const text = card.textContent.toLowerCase();
    const catMatch = activeCategory === "all" || cat === activeCategory;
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
