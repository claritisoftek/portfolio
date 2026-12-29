/* SPDX-License-Identifier: GPL-3.0-or-later */
(() => {
  const $ = (id) => document.getElementById(id);
  const two = (n) => String(n).padStart(2, "0");
  const pressed = (id, value) => $(id).setAttribute("aria-pressed", String(value));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const cards = Array.from(document.querySelectorAll("#projects article"));
  const menu = $("mobile-menu");
  const nav = $("main-nav");
  function openMenu(open) {
    nav.classList.toggle("open", open);
    menu.setAttribute("aria-expanded", String(open));
    menu.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
  }
  menu.addEventListener("click", () => openMenu(!nav.classList.contains("open")));
  document.addEventListener("click", (e) => {
    if (!menu.contains(e.target)) openMenu(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && nav.classList.contains("open")) {
      openMenu(false);
      menu.focus();
    }
  });
  document.addEventListener("focusin", (e) => {
    if (!nav.contains(e.target) && e.target !== menu) openMenu(false);
  });
  menu.addEventListener("keydown", (e) => {
    if (e.key === "Tab" && !e.shiftKey && nav.classList.contains("open")) {
      e.preventDefault();
      nav.querySelector("a").focus();
    }
  });

  // Card links stay available without opening a preview.
  const filter = $("category");
  function filterProjects() {
    $("filter-label").textContent = filter.selectedOptions[0].textContent;
    for (const card of cards) {
      card.hidden = filter.value !== "all" && filter.value !== card.dataset.type;
      card.classList.remove("feature");
    }
    const shown = cards.filter((c) => !c.hidden);
    if (shown.length % 2) shown.at(-1).classList.add("feature");
    $("count").textContent = two(shown.length);
    $("results").textContent =
      shown.length + (shown.length === 1 ? " project shown" : " projects shown");
  }
  filter.addEventListener("change", filterProjects);
  filterProjects();
  function layout(list) {
    pressed("grid-view", !list);
    pressed("list-view", list);
    $("projects").classList.toggle("list", list);
  }
  $("grid-view").addEventListener("click", () => layout(false));
  $("list-view").addEventListener("click", () => layout(true));
  const viewer = $("viewer");
  const media = viewer.querySelector(".view-media");
  const shot = $("shot");
  const mobilePath = (src) => src.replace(/\.jpg$/, "-mobile.jpg");
  const progress = viewer.querySelector(".track div");
  let current = 0,
    phone = false,
    playing = false,
    timer;
  const duration = 5000;
  for (const [idx, card] of cards.entries()) {
    const poster = card.querySelector("button");
    const phoneImage = new Image();
    phoneImage.alt = "";
    phoneImage.className = "mini";
    phoneImage.loading = "lazy";
    phoneImage.src = mobilePath(poster.querySelector("img").src);
    poster.append(phoneImage);
    poster.addEventListener("click", () => present(idx, false));
    poster.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" || reduced.matches || card.classList.contains("feature")) return;
      const box = poster.getBoundingClientRect();
      poster.style.setProperty("--ry", ((e.clientX - box.x) / box.width - 0.5) * 6 + "deg");
      poster.style.setProperty("--rx", (0.5 - (e.clientY - box.y) / box.height) * 6 + "deg");
    });
  }
  function zoom(active) {
    media.classList.toggle("big", active);
    $("zoom").setAttribute("aria-label", active ? "Fit screenshot to window" : "Enlarge screenshot");
    if (!active) media.scrollTo(0, 0);
  }
  function autoplay(run) {
    playing = run;
    clearTimeout(timer);
    progress.getAnimations().forEach((a) => a.cancel());
    $("auto").dataset.mode = playing ? "playing" : "paused";
    $("auto").setAttribute("aria-label", playing ? "Pause showreel" : "Play showreel");
    if (!playing) return;
    zoom(false);
    const next = new Image();
    const path = cards[(current + 1) % cards.length].querySelector("img").src;
    next.src = phone ? mobilePath(path) : path;
    const start = () => {
      if (!viewer.open || !playing) return;
      progress.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], {
        duration,
        fill: "forwards",
      });
      timer = setTimeout(() => {
        if (current === cards.length - 1) autoplay(false);
        else show(current + 1, true);
      }, duration);
    };
    if (shot.complete) start();
    else shot.onload = start;
  }
  function show(index, run = false) {
    shot.onload = null;
    current = (index + cards.length) % cards.length;
    const card = cards[current];
    const name = card.querySelector("h3").textContent;
    const image = card.querySelector("img");
    const links = card.querySelectorAll("a");
    const label = phone ? "mobile" : "desktop";
    $("view-count").textContent = two(current + 1) + " / " + two(cards.length);
    $("view-name").textContent = name;
    $("detail").textContent = card.dataset.detail;
    $("source").href = links[1].href;
    $("live").href = links[0].href;
    $("slide-status").textContent = name + ", " + label + " screenshot";
    pressed("mobile", phone);
    pressed("desktop", !phone);
    media.style.cssText = card.style.cssText;
    zoom(false);
    shot.src = phone ? mobilePath(image.src) : image.src;
    shot.alt = name + " " + label + " homepage";
    shot.classList.remove("fade");
    void shot.offsetWidth;
    shot.classList.add("fade");
    autoplay(run);
  }
  function present(index, run) {
    phone = matchMedia("(max-width:600px)").matches;
    viewer.showModal();
    document.dispatchEvent(new CustomEvent("previewstate", { detail: true }));
    show(index, run);
  }
  $("reel").addEventListener("click", () => present(0, true));
  $("exit").addEventListener("click", () => viewer.close());
  viewer.addEventListener("close", () => {
    shot.onload = null;
    autoplay(false);
    document.dispatchEvent(new CustomEvent("previewstate", { detail: false }));
  });
  viewer.addEventListener("click", (e) => {
    if (e.target !== viewer) return;
    const r = viewer.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      viewer.close();
  });
  viewer.addEventListener("keydown", (e) => {
    if (media.classList.contains("big")) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      show(current + (e.key === "ArrowRight" ? 1 : -1));
    }
  });
  $("zoom").addEventListener("click", (e) => {
    autoplay(false);
    const active = !media.classList.contains("big");
    const r = shot.getBoundingClientRect();
    const px = e.detail ? Math.min(1, Math.max(0, (e.clientX - r.x) / r.width)) : 0.5;
    const py = e.detail ? Math.min(1, Math.max(0, (e.clientY - r.y) / r.height)) : 0.5;
    zoom(active);
    if (active)
      media.scrollTo(shot.width * px - media.clientWidth / 2, shot.height * py - media.clientHeight / 2);
  });
  $("prev").addEventListener("click", () => show(current - 1));
  $("forward").addEventListener("click", () => show(current + 1));
  $("desktop").addEventListener("click", () => {
    phone = false;
    show(current);
  });
  $("mobile").addEventListener("click", () => {
    phone = true;
    show(current);
  });
  $("auto").addEventListener("click", () => {
    if (!playing && current === cards.length - 1) show(0, true);
    else autoplay(!playing);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && playing) autoplay(false);
  });
})();
