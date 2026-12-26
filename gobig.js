const games = [
  { placeId: "113443383351070", universeId: "10773445147" },
  { placeId: "98047140834705", universeId: "10772028115" },
  { placeId: "84436053733901", universeId: "10778548401" },
  { placeId: "85065221510105", universeId: "10447471170" },
  { placeId: "131003571351256", universeId: "10768602130" }
];

const numberFormat = new Intl.NumberFormat("en-US");
const statsStatus = document.querySelector("#stats-status");
const loadingScreen = document.querySelector("#site-loader");

if (loadingScreen) {
  let loadingFinished = false;
  const finishLoading = () => {
    if (loadingFinished) return;
    loadingFinished = true;
    loadingScreen.classList.add("is-hidden");
    loadingScreen.setAttribute("aria-hidden", "true");
  };
  window.setTimeout(finishLoading, 2500);
  if (document.readyState === "complete") {
    window.setTimeout(finishLoading, 450);
  } else {
    window.addEventListener("load", () => window.setTimeout(finishLoading, 450), { once: true });
  }
}

function setStatsStatus(message) {
  if (statsStatus) statsStatus.textContent = message;
}

function setStat(placeId, stat, value) {
  const target = document.querySelector(`[data-${stat}-for="${placeId}"]`);
  if (target && Number.isFinite(value)) target.textContent = numberFormat.format(value);
}

async function fetchJson(url) {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error(`Roblox returned HTTP ${response.status}.`);
  return response.json();
}

async function loadGameStats() {
  if (loadGameStats.isRunning) return;
  loadGameStats.isRunning = true;
  const universeIds = games.map((game) => game.universeId).join(",");
  try {
    const result = await fetchJson(`/api/roblox/games?universeIds=${universeIds}`);
    if (!Array.isArray(result.data)) throw new Error("The Roblox games response did not contain game data.");

    const byPlaceId = new Map(result.data.map((game) => [String(game.rootPlaceId), game]));
    let updated = 0;
    for (const game of games) {
      const liveGame = byPlaceId.get(game.placeId);
      if (!liveGame || !Number.isFinite(liveGame.playing) || !Number.isFinite(liveGame.visits)) continue;
      setStat(game.placeId, "players", liveGame.playing);
      setStat(game.placeId, "visits", liveGame.visits);
      updated += 1;
    }

    if (updated !== games.length) {
      setStatsStatus("Some live stats could not be loaded. The game links still open on Roblox.");
    } else {
      setStatsStatus("Live player counts and visit totals from Roblox.");
    }
  } catch (error) {
    console.warn("Unable to load live Roblox game stats.", error);
    setStatsStatus("Live stats are temporarily unavailable. The game links still work.");
  } finally {
    loadGameStats.isRunning = false;
  }
}

async function loadGameIcons() {
  const placeIds = games.map((game) => game.placeId).join(",");
  try {
    const result = await fetchJson(`/api/roblox/thumbnails?placeIds=${placeIds}&returnPolicy=PlaceHolder&size=512x512&format=Png&isCircular=false`);
    if (!Array.isArray(result.data)) throw new Error("The Roblox thumbnails response did not contain image data.");

    for (const thumbnail of result.data) {
      const image = document.querySelector(`[data-game-icon="${thumbnail.targetId}"]`);
      if (!image || !thumbnail.imageUrl) continue;
      image.addEventListener("load", () => image.classList.add("is-loaded"), { once: true });
      image.addEventListener("error", () => console.warn(`Unable to display the Roblox thumbnail for game ${thumbnail.targetId}.`), { once: true });
      image.src = thumbnail.imageUrl;
    }
  } catch (error) {
    console.warn("Unable to load Roblox game thumbnails.", error);
  }
}

const menuButton = document.querySelector(".menu-toggle");
const navigation = document.querySelector("#site-nav");

if (menuButton && navigation) {
  menuButton.addEventListener("click", () => {
    const isOpen = menuButton.getAttribute("aria-expanded") === "true";
    menuButton.setAttribute("aria-expanded", String(!isOpen));
    menuButton.setAttribute("aria-label", isOpen ? "Open navigation" : "Close navigation");
    navigation.classList.toggle("is-open", !isOpen);
  });

  navigation.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest("a")) {
      navigation.classList.remove("is-open");
      menuButton.setAttribute("aria-expanded", "false");
      menuButton.setAttribute("aria-label", "Open navigation");
    }
  });
}

const year = document.querySelector("#year");
if (year) year.textContent = String(new Date().getFullYear());

if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const revealItems = document.querySelectorAll(".reveal");
  document.documentElement.classList.add("motion-ready");
  const observer = new IntersectionObserver((entries, currentObserver) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add("in");
        currentObserver.unobserve(entry.target);
      }
    }
  }, { threshold: 0.08, rootMargin: "0px 0px -8% 0px" });
  revealItems.forEach((item) => observer.observe(item));
}

const contactForm = document.querySelector("#contact-form");
if (contactForm) {
  contactForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const status = document.querySelector("#form-status");
    const submitButton = contactForm.querySelector('button[type="submit"]');
    const formData = new FormData(contactForm);
    if (status) status.textContent = "Sending your message…";
    if (submitButton) submitButton.disabled = true;

    try {
      const response = await fetch(contactForm.action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(formData.entries()))
      });
      if (!response.ok) throw new Error(`Contact form returned HTTP ${response.status}.`);
      contactForm.reset();
      if (status) status.textContent = "Message sent. The GoBig team will be in touch.";
    } catch (error) {
      console.error("Unable to send the contact form.", error);
      if (status) status.textContent = "Your message could not be sent. Please email Sungsback01@gmail.com.";
    } finally {
      if (submitButton) submitButton.disabled = false;
    }
  });
}

setStatsStatus("Loading live stats from Roblox…");
void loadGameStats();
void loadGameIcons();
window.setInterval(() => {
  if (!document.hidden) void loadGameStats();
}, 30_000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) void loadGameStats();
});
