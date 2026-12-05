// Spley Editorial Studio — Minimal Clipboard Helpers

async function copyText(text, btn, doneLabel) {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    const prev = btn.textContent;
    btn.textContent = doneLabel;
    setTimeout(() => {
      btn.textContent = prev;
    }, 1500);
  } catch {
    window.prompt("Copy to clipboard:", text);
  }
}

document.querySelectorAll("[data-copy]").forEach((btn) => {
  btn.addEventListener("click", () => {
    copyText(btn.getAttribute("data-copy"), btn, "Copied");
  });
});

document.querySelectorAll("[data-copy-target]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const id = btn.getAttribute("data-copy-target");
    const el = id ? document.getElementById(id) : null;
    copyText(el?.textContent?.trim(), btn, "Copied JSON");
  });
});
