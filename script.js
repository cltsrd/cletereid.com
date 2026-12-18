const closeBars = '<span class="close-button__bar"></span>'.repeat(3);

// Put together here so spam bots reading the page's code don't find the address
const myEmail = ["hello", "cletereid.com"].join("@");
const emailLink = `<a href="mailto:${myEmail}">${myEmail}</a>`;

function initModal(name, closeButtonId) {
    const backdrop = document.getElementById(`${name}-modal`);
    if (!backdrop) return;

    const dialog = document.getElementById(`${name}-dialog`);
    const closeButton = document.getElementById(closeButtonId);
    let lastFocused = null;

    closeButton.classList.add("close-button");
    closeButton.innerHTML = closeBars;

    function getFocusable() {
        return Array.from(dialog.querySelectorAll("button, [href], input, select, textarea")).filter(
            (el) => !el.disabled && !el.closest(".hp-field")
        );
    }

    function onKeydown(event) {
        if (event.key === "Escape") {
            close();
            return;
        }
        if (event.key !== "Tab") return;

        // Keep keyboard focus inside the dialog
        const focusable = getFocusable();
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
        // A link inside another popup is hidden by now, so go back to whatever opened that popup
        const trigger = event.currentTarget;
        lastFocused = trigger.closest('[aria-hidden="true"]') ? document.activeElement : trigger;
        backdrop.classList.add("is-visible");
        backdrop.setAttribute("aria-hidden", "false");
        document.body.classList.add("modal-open");

        getFocusable()[0].focus();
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
    // A contact link inside this popup closes it first, then the contact form opens
    dialog.querySelectorAll(".contact-trigger").forEach((el) => el.addEventListener("click", close));
    closeButton.addEventListener("click", close);
    backdrop.addEventListener("click", (event) => {
        if (event.target === backdrop) close();
    });
}

// Shrinks a photo so it sends quickly. This also drops the location phones save inside photos.
async function shrinkPhoto(file) {
    try {
        const photo = await createImageBitmap(file);
        const scale = Math.min(1, 2000 / Math.max(photo.width, photo.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(photo.width * scale);
        canvas.height = Math.round(photo.height * scale);
        const context = canvas.getContext("2d");
        context.fillStyle = "#fff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(photo, 0, 0, canvas.width, canvas.height);
        const small = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
        return small ?? file;
    } catch {
        return file; // This browser can't open it (some iPhone photos), so send the original
    }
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

    const photoInput = document.getElementById("photos");
    const photoStatus = form.querySelector(".photo-picker-status");

    function showPhotoStatus() {
        const photos = photoInput.files;
        if (photos.length === 0) photoStatus.textContent = "None yet";
        else if (photos.length === 1) photoStatus.textContent = photos[0].name;
        else photoStatus.textContent = `${photos.length} photos`;
    }

    photoInput.addEventListener("change", showPhotoStatus);
    showPhotoStatus(); // Some browsers keep the chosen photos after a refresh

    function showError(message = `Sorry, your message didn't send. Please try again, or email me at ${emailLink}.`) {
        const error = document.createElement("p");
        error.className = "form-error";
        error.setAttribute("role", "alert");
        error.innerHTML = message;
        submitButton.before(error);
        submitButton.focus();
        error.scrollIntoView({ block: "nearest" });
    }

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        form.querySelector(".form-error")?.remove();
        const photos = Array.from(photoInput.files);
        if (photos.length > 3) {
            showError("That's more than 3 photos. Please pick your best 3.");
            return;
        }
        setSending(true);

        // contact.php uses this to turn away bots that skip the page or fill it in instantly
        const data = new FormData(form);
        data.append("seconds_open", Math.floor((Date.now() - openedAt) / 1000));

        data.delete("photos[]");
        for (const photo of photos) data.append("photos[]", await shrinkPhoto(photo), photo.name);

        try {
            const response = await fetch(form.action, { method: "POST", body: data });
            if (response.url.includes("error=photos")) {
                setSending(false);
                showError("Sorry, one of those photos didn't work. Please use JPG or PNG photos under 8 MB each.");
                return;
            }
            if (!response.ok || !response.url.includes("/thanks")) throw new Error("Message not sent");
            window.location.href = response.url;
        } catch {
            setSending(false);
            showError();
        }
    });

    // The privacy page links to web/#contact, which opens the form right away
    if (window.location.hash === "#contact") document.querySelector(".contact-trigger").click();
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

// Click to enlarge, for the screenshots on the CMS page and the photo in the print popup
function initLightbox() {
    const images = document.querySelectorAll("#cms-main img.cms-image, #print-image, .mockup-shot");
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
    const closeButton = lightbox.querySelector(".cms-lightbox__close");
    let lastFocused = null;

    function open(img) {
        lightboxImg.src = img.dataset.large || img.currentSrc || img.src;
        lightboxImg.alt = img.alt;
        document.body.classList.add("cms-no-scroll");
        lightbox.classList.add("is-open");
        lastFocused = img;
        closeButton.focus();
    }

    function close() {
        lightbox.classList.remove("is-open");
        document.body.classList.remove("cms-no-scroll");
        lightboxImg.removeAttribute("src");
        lightboxImg.alt = "";
        lastFocused.focus();
    }

    lightbox.addEventListener("click", (event) => {
        if (event.target === lightbox) close();
    });
    closeButton.addEventListener("click", close);
    // Runs before the print popup's own keys, so Escape only closes the larger photo
    document.addEventListener(
        "keydown",
        (event) => {
            if (!lightbox.classList.contains("is-open")) return;
            if (event.key === "Escape") close();
            else if (event.key === "Tab") event.preventDefault(); // The close button is the only thing to tab to
            else return;
            event.stopImmediatePropagation();
        },
        true
    );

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

        // The portfolio screenshots have their own hint in the page
        const caption = img.parentElement.querySelector(".cms-caption, #print-caption");
        if (!caption) return;
        const hint = document.createElement("p");
        hint.className = "cms-caption-sub";
        hint.innerHTML = "<em>Click Image to Enlarge</em>";
        caption.after(hint);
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
    const phoneWidth = 390;
    const smallScreen = window.matchMedia("(max-width: 961px)");

    const observer = new ResizeObserver((entries) => {
        entries.forEach(({ target }) => {
            const frameWidth = target.clientWidth;
            // data-show-height zooms in on a short page, but keeps that much of its height in view
            const { showHeight } = target.dataset;
            const desktopWidth = showHeight ? Math.max(1000, (showHeight * frameWidth) / target.clientHeight) : 1366;
            const siteWidth = smallScreen.matches ? Math.max(phoneWidth, frameWidth) : desktopWidth;
            target.style.setProperty("--preview-width", `${siteWidth}px`);
            target.style.setProperty("--preview-scale", frameWidth / siteWidth);
        });
    });

    document.querySelectorAll(".live-frame").forEach((frame) => observer.observe(frame));
}

// The print popup and cart on the photo prints page.
// Prices are also in prints/index.html and checkout.php, so change all three.
function initPrints() {
    const form = document.querySelector(".print-form");
    if (!form) return;

    const prices = {
        framed: { "8x12": 155, "12x18": 225 },
        unframed: { "8x12": 55, "12x18": 99 },
    };
    const framedSizes = { "8x12": "15.5x19.5 in", "12x18": "19.5x25.5 in" };
    const maxQuantity = 10;
    const byId = (id) => document.getElementById(id);
    const cards = Array.from(document.querySelectorAll(".print-trigger"));
    const image = byId("print-image");
    let photo = null;

    /* Choosing a print */

    const getChoice = () => Object.fromEntries(new FormData(form));

    function updatePrint() {
        const { finish, size, quantity } = getChoice();
        const isFramed = finish === "framed";

        // The popup shows the full-quality JPEGs, exactly as exported. The grid and cart use small web copies
        image.src = `../images/prints/full/${photo.photo}${isFramed ? "_framed" : ""}.jpg`;
        image.dataset.large = `../images/prints/full/${photo.photo}.jpg`; // Enlarging always shows just the photo, no frame
        image.alt = photo.alt;
        image.setAttribute("aria-label", `${photo.alt}. Click to enlarge`);
        image.classList.toggle("is-framed", isFramed);
        byId("print-caption").textContent = isFramed
            ? "Shown as a framed 12x18. On an 8x12, the frame and mat look wider around the photo."
            : "The print only. No mat or frame.";
        byId("print-price").textContent = `$${prices[finish][size] * quantity}`;
        byId("print-spec").textContent = isFramed ? `Framed size: ${framedSizes[size]}` : "Unframed";
    }

    cards.forEach((card) =>
        card.addEventListener("click", () => {
            photo = card.dataset;
            form.reset();
            byId("print-title").textContent = photo.title;
            updatePrint();
        })
    );
    form.addEventListener("change", updatePrint);
    byId("print-refunds").addEventListener("click", () => byId("print-close").click());

    /* Sharing a photo. Each one has its own link, like prints/photo.php?krispy */

    function openLinkedPhoto() {
        const { hash, search } = window.location;
        const name = (hash || search).slice(1).split(/[&=]/)[0]; // Apps add their own bits after the name
        const card = cards.find((card) => card.dataset.photo === name);
        if (!card) return;
        card.click();
        // Takes the photo out of the address, so refreshing or coming back doesn't open it again
        history.replaceState(null, "", "./");
    }

    const shareLabel = byId("print-share").querySelector("span");
    let shareTimer;

    byId("print-share").addEventListener("click", async () => {
        const link = new URL(`photo.php?${photo.photo}`, window.location.href).href;
        const text = `${photo.title}, a photo print by Clete Reid`;
        try {
            // Phones and most computers have their own share menu. Others get the link copied.
            if (navigator.share) {
                await navigator.share({ title: text, text: `${text}\n\n`, url: link }); // \n\n leaves a blank line above the link
                return;
            }
            await navigator.clipboard.writeText(link);
            shareLabel.textContent = "Copied";
            clearTimeout(shareTimer);
            shareTimer = setTimeout(() => (shareLabel.textContent = "Share"), 2500);
        } catch (error) {
            // Closing the share menu without picking anything lands here too, and that's fine
            if (error.name !== "AbortError") window.prompt("Copy this link to share the photo:", link);
        }
    });

    window.addEventListener("hashchange", openLinkedPhoto);
    queueMicrotask(openLinkedPhoto); // Waits until the rest of this file has run, so the popup is ready

    /* The cart, remembered in this browser until the order is placed (see prints/thanks.html) */

    function loadCart() {
        try {
            return JSON.parse(localStorage.getItem("cart")).filter(
                (item) =>
                    prices[item.finish]?.[item.size] &&
                    item.quantity >= 1 &&
                    item.quantity <= maxQuantity &&
                    cards.some((card) => card.dataset.photo === item.photo)
            );
        } catch {
            return [];
        }
    }

    let cart = loadCart();
    const checkoutButton = byId("cart-checkout");
    const checkoutLabel = checkoutButton.textContent;

    function changeCart() {
        try {
            localStorage.setItem("cart", JSON.stringify(cart));
        } catch {
            // Storage is blocked in this browser. The cart still works until the page is closed.
        }
        showCart();
    }

    function showCart() {
        const count = cart.reduce((sum, item) => sum + item.quantity, 0);
        const total = cart.reduce((sum, item) => sum + prices[item.finish][item.size] * item.quantity, 0);

        byId("cart-count").textContent = count;
        byId("cart-count").hidden = count === 0;
        byId("cart-button").hidden = false;
        byId("cart-button").setAttribute("aria-label", `Open cart, ${count} ${count === 1 ? "print" : "prints"}`);
        byId("cart-title").textContent = count ? "Your Cart" : "Your Cart Is Empty";
        byId("cart-total").textContent = `$${total.toLocaleString("en-US")}`;
        byId("cart-total").parentElement.hidden = count === 0;
        byId("cart-note").hidden = count === 0;
        checkoutButton.hidden = count === 0;
        byId("cart-dialog").querySelector(".form-error")?.remove();

        byId("cart-items").replaceChildren(
            ...cart.map((item) => {
                const { title } = cards.find((card) => card.dataset.photo === item.photo).dataset;
                const isFramed = item.finish === "framed";
                const options = Array.from({ length: maxQuantity }, (_, i) => `<option>${i + 1}</option>`).join("");
                const row = document.createElement("li");
                row.innerHTML = `
                    <img src="../images/prints/web/${item.photo}${isFramed ? "_thumb" : ""}.webp" alt="">
                    <div>
                        <h3>${title}</h3>
                        <p>${item.size} in, ${item.finish}</p>
                        <select aria-label="Quantity of ${title}">${options}</select>
                        <button type="button" class="cart-link" aria-label="Remove ${title}">Remove</button>
                    </div>
                    <span class="cart-price">$${(prices[item.finish][item.size] * item.quantity).toLocaleString("en-US")}</span>`;

                const select = row.querySelector("select");
                select.value = item.quantity;
                select.addEventListener("change", () => {
                    item.quantity = Number(select.value);
                    changeCart();
                    byId("cart-items").children[cart.indexOf(item)].querySelector("select").focus();
                });
                row.querySelector("button").addEventListener("click", () => {
                    cart = cart.filter((other) => other !== item);
                    changeCart();
                    byId("cart-close").focus();
                });
                return row;
            })
        );
    }

    form.addEventListener("submit", (event) => {
        event.preventDefault();
        const { finish, size, quantity } = getChoice();
        const same = cart.find((item) => item.photo === photo.photo && item.finish === finish && item.size === size);

        if (same) same.quantity = Math.min(maxQuantity, same.quantity + Number(quantity));
        else cart.push({ photo: photo.photo, finish, size, quantity: Number(quantity) });

        changeCart();
        byId("print-close").click();
        byId("cart-button").click();
    });

    byId("cart-continue").addEventListener("click", () => byId("cart-close").click());

    /* Paying */

    function setLoading(isLoading) {
        checkoutButton.disabled = isLoading;
        checkoutButton.classList.toggle("loading", isLoading);
        checkoutButton.textContent = isLoading ? "Opening Checkout..." : checkoutLabel;
    }

    // checkout.php answers with the address of a Stripe payment page for this cart
    checkoutButton.addEventListener("click", async () => {
        byId("cart-dialog").querySelector(".form-error")?.remove();
        setLoading(true);

        try {
            const response = await fetch("../checkout.php", {
                method: "POST",
                body: new URLSearchParams({ cart: JSON.stringify(cart) }),
            });
            if (!response.ok) throw new Error("Checkout not available");
            // "top" because Stripe's page can't open inside the portfolio's live preview
            window.top.location.href = (await response.json()).url;
        } catch {
            setLoading(false);
            const error = document.createElement("p");
            error.className = "form-error";
            error.setAttribute("role", "alert");
            error.innerHTML = `Sorry, checkout didn't open, and you haven't been charged. Please try again, or email me at ${emailLink}.`;
            checkoutButton.parentElement.before(error);
        }
    });

    // Catches up if someone comes back with the Back button
    window.addEventListener("pageshow", () => {
        setLoading(false);
        cart = loadCart();
        showCart();
    });
}

// Before and after: drag anywhere on the photo, or use the arrow keys once it's focused
function initBeforeAfter() {
    document.querySelectorAll(".ba-slider").forEach((slider) => {
        const range = slider.querySelector(".ba-range");
        const set = (percent) => {
            const value = Math.min(100, Math.max(0, percent));
            slider.style.setProperty("--pos", `${value}%`);
            range.value = Math.round(value);
        };
        const fromPointer = (event) => {
            const box = slider.getBoundingClientRect();
            set(((event.clientX - box.left) / box.width) * 100);
        };
        range.addEventListener("input", () => set(Number(range.value)));
        slider.addEventListener("pointerdown", (event) => {
            if (event.button !== 0) return;
            slider.setPointerCapture(event.pointerId);
            // On touch, wait for a drag, so a tap that starts a scroll doesn't jump the line
            if (event.pointerType !== "touch") fromPointer(event);
        });
        slider.addEventListener("pointermove", (event) => {
            if (slider.hasPointerCapture(event.pointerId)) fromPointer(event);
        });
    });
}

// Keeps Milton's photo square and as tall as the text beside it, on desktop only
function initMiltonSquare() {
    const figure = document.querySelector(".milton-figure");
    if (!figure) return;
    const img = figure.querySelector(".milton-image");
    const desktop = window.matchMedia("(min-width: 962px)");
    let frame = 0;
    const fit = () => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
            figure.classList.remove("is-capped");
            if (!desktop.matches) {
                figure.style.removeProperty("--milton-size");
                return;
            }
            // The text rewraps as the photo changes width, so it takes a few passes to settle
            for (let i = 0; i < 6; i++) {
                const height = Math.round(img.getBoundingClientRect().height);
                if (Math.abs(height - figure.offsetWidth) <= 1) break;
                figure.style.setProperty("--milton-size", `${height}px`);
            }
            if (Math.abs(img.getBoundingClientRect().height - figure.offsetWidth) > 1) figure.classList.add("is-capped");
        });
    };
    new ResizeObserver(fit).observe(figure.parentElement);
    desktop.addEventListener("change", fit);
}

// Loaded with "defer", so the page is already parsed when this runs
initPrints();
initModal("print", "print-close");
initModal("cart", "cart-close");
initModal("privacy", "privacy-close"); // before contact, so its message link can close it first
initModal("contact", "modal-close");
initContactForm();
initNavToggle();
initLightbox();
initBackToTop();
initPortfolioIframes();
initPreviewScale();
initMiltonSquare();
initBeforeAfter();

// Gives this site a light scrollbar when it's shown in the portfolio's live preview
if (window.self !== window.top) document.documentElement.classList.add("in-preview");
