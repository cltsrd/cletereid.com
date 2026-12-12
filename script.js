const closeBars = '<span class="close-button__bar"></span>'.repeat(3);

function initModal(name, closeButtonId) {
    const backdrop = document.getElementById(`${name}-modal`);
    if (!backdrop) return;

    const dialog = document.getElementById(`${name}-dialog`);
    const closeButton = document.getElementById(closeButtonId);
    let lastFocused = null;
    let focusable = [];

    closeButton.classList.add("close-button");
    closeButton.innerHTML = closeBars;

    function onKeydown(event) {
        if (event.key === "Escape") {
            close();
            return;
        }
        if (event.key !== "Tab") return;

        // Keep keyboard focus inside the dialog
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    }

    function open(event) {
        event.preventDefault();
        lastFocused = event.currentTarget;
        backdrop.classList.add("is-visible");
        backdrop.setAttribute("aria-hidden", "false");
        document.body.classList.add("modal-open");

        focusable = Array.from(dialog.querySelectorAll("button, [href], input, textarea")).filter(
            (el) => !el.disabled && !el.closest(".hp-field")
        );
        focusable[0].focus();
        document.addEventListener("keydown", onKeydown);
    }

    function close() {
        backdrop.classList.remove("is-visible");
        backdrop.setAttribute("aria-hidden", "true");
        document.body.classList.remove("modal-open");
        document.removeEventListener("keydown", onKeydown);
        lastFocused.focus();
    }

    document.querySelectorAll(`.${name}-trigger`).forEach((el) => el.addEventListener("click", open));
    closeButton.addEventListener("click", close);
    backdrop.addEventListener("click", (event) => {
        if (event.target === backdrop) close();
    });
}

// The browser validates the fields first, so this only runs for a valid form.
// contact.php redirects to thanks.html when the message is sent; anything else is a failure.
function initContactForm() {
    const form = document.querySelector("#contact-dialog form");
    if (!form) return;

    const submitButton = document.getElementById("modal-submit");
    const submitLabel = submitButton.textContent;
    let openedAt = null;

    document.querySelectorAll(".contact-trigger").forEach((el) =>
        el.addEventListener("click", () => {
            openedAt ??= Date.now();
        })
    );

    function setSending(isSending) {
        submitButton.disabled = isSending;
        submitButton.classList.toggle("loading", isSending);
        submitButton.textContent = isSending ? "Sending..." : submitLabel;
    }

    function showError() {
        const error = document.createElement("p");
        error.className = "form-error";
        error.setAttribute("role", "alert");
        error.innerHTML = `Sorry, your message didn't send. Please try again, or email me at <a href="mailto:hello@cletereid.com">hello@cletereid.com</a>.`;
        submitButton.before(error);
        submitButton.focus();
        error.scrollIntoView({ block: "nearest" });
    }

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        form.querySelector(".form-error")?.remove();
        setSending(true);

        // contact.php uses this to turn away bots that skip the page or fill it in instantly
        const data = new FormData(form);
        data.append("seconds_open", Math.floor((Date.now() - openedAt) / 1000));

        try {
            const response = await fetch(form.action, { method: "POST", body: data });
            if (!response.ok || !response.url.includes("/thanks")) throw new Error("Message not sent");
            window.location.href = response.url;
        } catch {
            setSending(false);
            showError();
        }
    });
}

function initNavToggle() {
    const toggle = document.querySelector(".nav-toggle");
    const nav = document.getElementById("site-nav");
    if (!toggle || !nav) return;

    toggle.addEventListener("click", () => {
        const isOpen = nav.classList.toggle("is-open");
        toggle.setAttribute("aria-expanded", String(isOpen));
        toggle.classList.toggle("is-active", isOpen);
    });
}

function initCmsLightbox() {
    const images = document.querySelectorAll("#cms-main img.cms-image");
    if (!images.length) return;

    const lightbox = document.createElement("div");
    lightbox.id = "cms-lightbox";
    lightbox.className = "cms-lightbox";
    lightbox.setAttribute("role", "dialog");
    lightbox.setAttribute("aria-modal", "true");
    lightbox.setAttribute("aria-label", "Image preview");
    lightbox.innerHTML = `
        <div class="cms-lightbox__inner">
            <button type="button" class="cms-lightbox__close close-button" aria-label="Close image preview">${closeBars}</button>
            <img class="cms-lightbox__img" alt="">
        </div>`;
    document.body.appendChild(lightbox);

    const lightboxImg = lightbox.querySelector(".cms-lightbox__img");

    function open(img) {
        lightboxImg.src = img.currentSrc || img.src;
        lightboxImg.alt = img.alt;
        document.body.classList.add("cms-no-scroll");
        lightbox.classList.add("is-open");
    }

    function close() {
        lightbox.classList.remove("is-open");
        document.body.classList.remove("cms-no-scroll");
        lightboxImg.removeAttribute("src");
        lightboxImg.alt = "";
    }

    lightbox.addEventListener("click", (event) => {
        if (event.target === lightbox) close();
    });
    lightbox.querySelector(".cms-lightbox__close").addEventListener("click", close);
    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") close();
    });

    images.forEach((img) => {
        img.setAttribute("tabindex", "0");
        img.setAttribute("role", "button");
        img.setAttribute("aria-label", `${img.alt}. Click to enlarge`);

        img.addEventListener("click", () => open(img));
        img.addEventListener("keydown", (event) => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                open(img);
            }
        });

        const hint = document.createElement("p");
        hint.className = "cms-caption-sub";
        hint.innerHTML = "<em>Click Image to Enlarge</em>";
        img.parentElement.querySelector(".cms-caption").after(hint);
    });
}

function initBackToTop() {
    const backToTop = document.getElementById("back-to-top");
    if (!backToTop) return;

    function toggleVisibility() {
        backToTop.classList.toggle("is-visible", window.scrollY > 300);
    }

    window.addEventListener("scroll", toggleVisibility);
    backToTop.addEventListener("click", () => {
        window.scrollTo({ top: 0, behavior: "smooth" });
    });
    toggleVisibility();
}

function initPortfolioIframes() {
    const iframes = document.querySelectorAll(".live-iframe");

    iframes.forEach((iframe) => {
        const loadingIndicator = iframe.previousElementSibling;

        if (!loadingIndicator || !loadingIndicator.classList.contains("iframe-loading")) {
            return;
        }

        function handleLoad() {
            iframe.classList.add("is-loaded");
            loadingIndicator.classList.add("is-hidden");
            // Remove after transition completes
            setTimeout(() => {
                loadingIndicator.style.display = "none";
            }, 300);
        }

        // Check if iframe is already loaded
        if (iframe.contentDocument && iframe.contentDocument.readyState === "complete") {
            handleLoad();
        } else {
            iframe.addEventListener("load", handleLoad);
            // Fallback timeout in case load event doesn't fire
            setTimeout(() => {
                if (!iframe.classList.contains("is-loaded")) {
                    handleLoad();
                }
            }, 10000);
        }
    });
}

// Shows live previews at a real screen width, shrunk to fit their card (see .live-frame in styles.css)
function initPreviewScale() {
    const desktopWidth = 1366;
    const phoneWidth = 390;
    const smallScreen = window.matchMedia("(max-width: 961px)");

    const observer = new ResizeObserver((entries) => {
        entries.forEach(({ target }) => {
            const frameWidth = target.clientWidth;
            const siteWidth = smallScreen.matches ? Math.max(phoneWidth, frameWidth) : desktopWidth;
            target.style.setProperty("--preview-width", `${siteWidth}px`);
            target.style.setProperty("--preview-scale", frameWidth / siteWidth);
        });
    });

    document.querySelectorAll(".live-frame").forEach((frame) => observer.observe(frame));
}

// Loaded with "defer", so the page is already parsed when this runs
initModal("contact", "modal-close");
initModal("privacy", "privacy-close");
initContactForm();
initNavToggle();
initCmsLightbox();
initBackToTop();
initPortfolioIframes();
initPreviewScale();
