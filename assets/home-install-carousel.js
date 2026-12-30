(() => {
  const gallery = document.querySelector("[data-install-carousel]");
  if (!gallery) return;

  const photos = [...gallery.querySelectorAll(".install-carousel-frame img")];
  if (photos.length < 2) return;

  const rotation = gallery.querySelector("[data-rotation]");
  const controls = gallery.querySelector(".install-carousel-controls");
  const count = gallery.querySelector(".install-carousel-count");
  const status = gallery.querySelector(".install-carousel-status");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const hoverPointer = window.matchMedia("(hover: hover)");
  const interval = 6500;
  let playing = !reducedMotion.matches;
  let hovering = false;
  let shown = 0;
  let requested = 0;
  let requestId = 0;
  let timer;
  let fade;

  function schedule() {
    window.clearTimeout(timer);
    if (playing && !hovering && !document.hidden) {
      timer = window.setTimeout(() => advance(1), interval);
    }
  }

  function setPlaying(value) {
    playing = value;
    rotation.textContent = playing ? "Pause" : "Play";
    rotation.setAttribute("aria-label", playing ? "Pause photo rotation" : "Play photo rotation");
    schedule();
  }

  function finishFade() {
    if (!fade) return;
    fade.outgoing.hidden = true;
    fade.incoming.classList.remove("is-entering");
    fade.animation.cancel();
    fade = undefined;
  }

  function showPhoto(next, manual) {
    if (next === shown) return;
    finishFade();
    const outgoing = photos[shown];
    const incoming = photos[next];
    outgoing.setAttribute("aria-hidden", "true");
    incoming.hidden = false;
    incoming.removeAttribute("aria-hidden");
    shown = next;
    if (!reducedMotion.matches && typeof incoming.animate === "function") {
      incoming.classList.add("is-entering");
      const animation = incoming.animate([{opacity: 0}, {opacity: 1}], {duration: 640, easing: "ease-in-out"});
      fade = {outgoing, incoming, animation};
      animation.finished.then(() => {
        if (fade?.animation === animation) finishFade();
      }).catch(() => {});
    } else {
      outgoing.hidden = true;
    }
    count.textContent = (shown + 1) + " of " + photos.length;
    if (manual) status.textContent = "Photo " + count.textContent + ". " + incoming.alt;
  }

  async function advance(step, manual = false) {
    window.clearTimeout(timer);
    requested = (requested + step + photos.length) % photos.length;
    const next = requested;
    const id = ++requestId;
    const photo = photos[next];

    photo.loading = "eager";
    try {
      await photo.decode();
    } catch {
      // Keep the current photo visible if the new one cannot load.
    }

    if (id !== requestId) return;
    if (!manual && (!playing || hovering || document.hidden)) {
      requested = shown;
      schedule();
      return;
    }
    if (photo.naturalWidth) {
      showPhoto(next, manual);
    } else if (manual) {
      status.textContent = "This photo could not load.";
    }
    schedule();
  }

  for (const button of gallery.querySelectorAll("[data-step]")) {
    button.addEventListener("click", () => {
      setPlaying(false);
      advance(Number(button.dataset.step), true);
    });
  }
  rotation.addEventListener("click", () => setPlaying(!playing));
  gallery.addEventListener("pointerenter", () => {
    hovering = hoverPointer.matches;
    schedule();
  });
  gallery.addEventListener("pointerleave", () => {
    hovering = false;
    schedule();
  });
  gallery.addEventListener("focusin", (event) => {
    if (!gallery.contains(event.relatedTarget) && event.target.matches(":focus-visible")) {
      setPlaying(false);
    }
  });
  reducedMotion.addEventListener("change", (event) => {
    if (event.matches) {
      finishFade();
      setPlaying(false);
    }
  });
  document.addEventListener("visibilitychange", schedule);

  controls.hidden = false;
  setPlaying(playing);
})();
