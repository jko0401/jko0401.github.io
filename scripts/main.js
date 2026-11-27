/* Interactive controls: stretch-and-bounce sticky rail indicator, mobile nav, archive toggle, lightbox */

(() => {
  // Mobile navigation drawer
  const navToggle = document.querySelector(".nav-toggle");
  const mobileNav = document.getElementById("mobile-nav");

  if (navToggle && mobileNav) {
    navToggle.addEventListener("click", () => {
      const isOpen = mobileNav.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", String(isOpen));
    });

    mobileNav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        mobileNav.classList.remove("is-open");
        navToggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  // Sticky left-rail scroll spy + stretch-and-bounce indicator with easeInOutCubic ramp
  const sections = Array.from(document.querySelectorAll("[data-track-section]"));
  const railLinks = Array.from(document.querySelectorAll("[data-rail-link]"));
  const railIndicator = document.getElementById("rail-indicator");
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const INDICATOR_INSET_Y = 5;
  const ANIMATION_MS = 480;
  const BOUNCE_PX = 8;

  let activeSectionId = null;
  let animFrameId = null;
  let currentTop = 0;
  let currentBottom = 0;
  let hasInitializedIndicator = false;

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  // Damped overshoot wave: exact 0 at t <= 0.5 and t = 1, smooth bounce in settle phase
  function bounceWave(t) {
    if (t <= 0.5 || t >= 1) return 0;
    const u = (t - 0.5) / 0.5;
    return Math.sin(u * Math.PI * 2) * Math.pow(1 - u, 1.8);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function getLinkBounds(linkEl) {
    const top = linkEl.offsetTop + INDICATOR_INSET_Y;
    const height = Math.max(12, linkEl.offsetHeight - INDICATOR_INSET_Y * 2);
    return { top, bottom: top + height };
  }

  function applyIndicator(top, bottom) {
    if (!railIndicator) return;
    currentTop = top;
    currentBottom = bottom;
    railIndicator.style.transform = `translateY(${top}px)`;
    railIndicator.style.height = `${Math.max(10, bottom - top)}px`;
  }

  function animateIndicatorTo(targetLink, immediate = false) {
    if (!railIndicator || !targetLink) return;
    const target = getLinkBounds(targetLink);

    if (animFrameId) {
      cancelAnimationFrame(animFrameId);
      animFrameId = null;
    }

    if (immediate || !hasInitializedIndicator || prefersReducedMotion) {
      hasInitializedIndicator = true;
      applyIndicator(target.top, target.bottom);
      return;
    }

    const startTop = currentTop;
    const startBottom = currentBottom;
    const movingDown = target.top >= startTop;
    const direction = movingDown ? 1 : -1;
    const startTime = performance.now();

    function step(now) {
      const t = Math.min(1, (now - startTime) / ANIMATION_MS);

      // Leading edge accelerates ahead on easeInOutCubic; trailing edge follows to create stretch
      const lead = easeInOutCubic(Math.min(1, t / 0.72));
      const trail = easeInOutCubic(Math.max(0, (t - 0.22) / 0.78));
      const overshoot = direction * BOUNCE_PX * bounceWave(t);

      let nextTop;
      let nextBottom;

      if (movingDown) {
        nextTop = lerp(startTop, target.top, trail);
        nextBottom = lerp(startBottom, target.bottom, lead) + overshoot;
      } else {
        nextTop = lerp(startTop, target.top, lead) + overshoot;
        nextBottom = lerp(startBottom, target.bottom, trail);
      }

      applyIndicator(nextTop, nextBottom);

      if (t < 1) {
        animFrameId = requestAnimationFrame(step);
      } else {
        animFrameId = null;
        applyIndicator(target.top, target.bottom);
      }
    }

    animFrameId = requestAnimationFrame(step);
  }

  function setActiveRail(sectionId, immediate = false) {
    if (sectionId === activeSectionId && !immediate) return;
    activeSectionId = sectionId;

    let matchedLink = null;
    railLinks.forEach((link) => {
      const isMatch = link.dataset.railLink === sectionId;
      link.classList.toggle("is-active", isMatch);
      if (isMatch) {
        link.setAttribute("aria-current", "location");
        matchedLink = link;
      } else {
        link.removeAttribute("aria-current");
      }
    });

    if (matchedLink) {
      animateIndicatorTo(matchedLink, immediate);
    }
  }

  if (sections.length > 0 && railLinks.length > 0) {
    const updateActiveFromScroll = (immediate = false) => {
      const scrollY = window.scrollY;
      const viewportH = window.innerHeight;
      const docH = document.documentElement.scrollHeight;

      const focusLine = viewportH * 0.42;
      let currentId = sections[0].dataset.trackSection;

      for (const section of sections) {
        const rect = section.getBoundingClientRect();
        if (rect.top <= focusLine) {
          currentId = section.dataset.trackSection;
        }
      }

      if (viewportH + scrollY >= docH - 6) {
        currentId = sections[sections.length - 1].dataset.trackSection;
      }

      setActiveRail(currentId, immediate);
    };

    window.addEventListener("scroll", () => updateActiveFromScroll(false), { passive: true });
    window.addEventListener("resize", () => updateActiveFromScroll(true), { passive: true });
    updateActiveFromScroll(true);
  }

  // Two-mode Engineering & Data archive toggle
  const tabButtons = Array.from(document.querySelectorAll("[data-gallery-tab]"));
  const panels = {
    data: document.getElementById("panel-data"),
    mechanical: document.getElementById("panel-mechanical"),
  };

  function activateGalleryTab(targetKey) {
    tabButtons.forEach((button) => {
      const isTarget = button.dataset.galleryTab === targetKey;
      button.classList.toggle("is-active", isTarget);
      button.setAttribute("aria-selected", String(isTarget));
    });

    Object.entries(panels).forEach(([key, panel]) => {
      if (!panel) return;
      const isTarget = key === targetKey;
      panel.classList.toggle("is-hidden", !isTarget);
      panel.hidden = !isTarget;
    });
  }

  tabButtons.forEach((button) => {
    button.addEventListener("click", () => {
      activateGalleryTab(button.dataset.galleryTab);
    });
  });

  document.querySelectorAll("[data-switch-gallery]").forEach((trigger) => {
    trigger.addEventListener("click", () => {
      activateGalleryTab(trigger.dataset.switchGallery);
    });
  });

  // Accessible image inspection lightbox
  const lightbox = document.getElementById("lightbox");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxTitle = document.getElementById("lightbox-title");
  const lightboxCaption = document.getElementById("lightbox-caption");
  const lightboxClose = document.getElementById("lightbox-close");

  if (lightbox && lightboxImg && lightboxTitle && lightboxCaption) {
    document.querySelectorAll(".artifact-trigger").forEach((trigger) => {
      trigger.addEventListener("click", () => {
        const imgEl = trigger.querySelector("img");
        lightboxImg.src = trigger.dataset.lightboxSrc || "";
        lightboxImg.alt = imgEl ? imgEl.alt : "";
        lightboxTitle.textContent = trigger.dataset.lightboxTitle || "";
        lightboxCaption.textContent = trigger.dataset.lightboxCaption || "";
        lightbox.showModal();
      });
    });

    if (lightboxClose) {
      lightboxClose.addEventListener("click", () => lightbox.close());
    }

    lightbox.addEventListener("click", (event) => {
      if (event.target === lightbox) {
        lightbox.close();
      }
    });
  }
})();
