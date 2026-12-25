/* Interactive controls: typewriter hero, stretch-and-bounce rail + narrow section indicator, archive toggle, lightbox */

(() => {
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // 1. Typewriter animation cycling through factories / hardware / skilled humans
  const typewriterEl = document.getElementById("typewriter-word");
  if (typewriterEl) {
    const words = ["factories.", "hardware.", "skilled humans."];
    const typeSpeed = 100;
    const deleteSpeed = 75;
    const pauseTime = 2000;

    if (prefersReducedMotion) {
      typewriterEl.textContent = "factories, hardware, and skilled humans.";
    } else {
      let wordIndex = 0;
      let charIndex = words[0].length;
      let isDeleting = true;

      const typeEffect = () => {
        const currentWord = words[wordIndex];
        typewriterEl.textContent = currentWord.substring(0, charIndex);

        if (!isDeleting && charIndex < currentWord.length) {
          charIndex++;
          setTimeout(typeEffect, typeSpeed);
        } else if (isDeleting && charIndex > 0) {
          charIndex--;
          setTimeout(typeEffect, deleteSpeed);
        } else if (!isDeleting) {
          isDeleting = true;
          setTimeout(typeEffect, pauseTime);
        } else {
          isDeleting = false;
          wordIndex = (wordIndex + 1) % words.length;
          setTimeout(typeEffect, 500);
        }
      };

      // Hold the initial word cleanly before starting the first delete cycle
      setTimeout(typeEffect, pauseTime);
    }
  }

  // 2. Sticky left-rail scroll spy (desktop) + attached section indicator (narrow screens)
  const sections = Array.from(document.querySelectorAll("[data-track-section]"));
  const railLinks = Array.from(document.querySelectorAll("[data-rail-link]"));
  const railIndicator = document.getElementById("rail-indicator");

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

  function setActiveSection(sectionId, immediate = false) {
    if (sectionId === activeSectionId && !immediate) return;
    activeSectionId = sectionId;

    // Toggle active class on each section tile (drives narrow-screen attached bar)
    sections.forEach((section) => {
      section.classList.toggle("is-section-active", section.dataset.trackSection === sectionId);
    });

    // Update desktop sticky rail links + sliding indicator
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

  if (sections.length > 0) {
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

      setActiveSection(currentId, immediate);
    };

    window.addEventListener("scroll", () => updateActiveFromScroll(false), { passive: true });
    window.addEventListener("resize", () => updateActiveFromScroll(true), { passive: true });
    updateActiveFromScroll(true);
  }

  // 3. Two-mode Engineering & Data archive toggle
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
      button.tabIndex = isTarget ? 0 : -1;
    });

    Object.entries(panels).forEach(([key, panel]) => {
      if (!panel) return;
      const isTarget = key === targetKey;
      panel.classList.toggle("is-hidden", !isTarget);
      panel.hidden = !isTarget;
    });
  }

  tabButtons.forEach((button, index) => {
    button.addEventListener("click", () => {
      activateGalleryTab(button.dataset.galleryTab);
    });

    button.addEventListener("keydown", (event) => {
      const last = tabButtons.length - 1;
      const nextIndex = {
        ArrowRight: index === last ? 0 : index + 1,
        ArrowLeft: index === 0 ? last : index - 1,
        Home: 0,
        End: last,
      }[event.key];
      if (nextIndex === undefined) return;

      event.preventDefault();
      activateGalleryTab(tabButtons[nextIndex].dataset.galleryTab);
      tabButtons[nextIndex].focus();
    });
  });

  document.querySelectorAll("[data-switch-gallery]").forEach((trigger) => {
    trigger.addEventListener("click", () => {
      activateGalleryTab(trigger.dataset.switchGallery);
    });
  });

  // 4. Accessible image inspection lightbox
  const lightbox = document.getElementById("lightbox");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxTitle = document.getElementById("lightbox-title");
  const lightboxCaption = document.getElementById("lightbox-caption");
  const lightboxOriginal = document.getElementById("lightbox-original");
  const lightboxClose = document.getElementById("lightbox-close");

  if (lightbox && lightboxImg && lightboxTitle && lightboxCaption) {
    document.querySelectorAll(".artifact-trigger").forEach((trigger) => {
      trigger.addEventListener("click", () => {
        const imgEl = trigger.querySelector("img");
        const titleEl = trigger.querySelector(".artifact-title");
        lightboxImg.src = trigger.dataset.lightboxSrc || "";
        lightboxImg.alt = imgEl ? imgEl.alt : "";
        lightboxTitle.textContent = titleEl ? titleEl.textContent : "";
        lightboxCaption.textContent = trigger.dataset.lightboxCaption || "";
        if (lightboxOriginal) lightboxOriginal.href = trigger.dataset.lightboxSrc || "";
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
