/* =====================================================
   SKETCHBOOK
   APPLICATION JAVASCRIPT
   Version 1.1.0
===================================================== */


/* =====================================================
   DATABASE
===================================================== */

const DB_NAME = "SketchbookDatabase";
const DB_VERSION = 1;

let db;

let sketches = [];
let inspirations = [];

let currentSketchId = null;
let currentDetailType = null;
let currentFilter = "all";

let selectedImage = null;
let lastFocusedElement = null;

const containerUrls = new Map();

const ALLOWED_CATEGORIES = new Set([
    "portrait",
    "nature",
    "animals",
    "abstract",
    "other"
]);

const ALLOWED_THEMES = new Set(["dark", "light", "system"]);
const ALLOWED_LAYOUTS = new Set(["masonry", "grid"]);

const $ = (selector) => document.querySelector(selector);

const $$ = (selector) => document.querySelectorAll(selector);


/* =====================================================
   INITIALIZATION
===================================================== */

document.addEventListener("DOMContentLoaded", async () => {

    try {

        await openDatabase();

        await refreshData();

        initializeNavigation();
        initializeUpload();
        initializeSketchForm();
        initializeMoodboard();
        initializeGallery();
        initializeSettings();
        initializeModal();

        initializeDate();

        const savedTheme = localStorage.getItem("sketchbook-theme");
        applyTheme(ALLOWED_THEMES.has(savedTheme) ? savedTheme : "dark");

        const savedLayout = localStorage.getItem("sketchbook-layout");
        applyGalleryLayout(ALLOWED_LAYOUTS.has(savedLayout) ? savedLayout : "masonry");

        if (window.lucide) {
            lucide.createIcons();
        }

        registerOfflineWorker();

    } catch (error) {

        console.error("SKETCHBOOK initialization error:", error);

        showToast("Could not initialize the application.");

    }

});


/* =====================================================
   INDEXED DB
===================================================== */

function openDatabase() {

    return new Promise((resolve, reject) => {

        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = (event) => {

            const database = event.target.result;

            if (!database.objectStoreNames.contains("sketches")) {

                const sketchStore = database.createObjectStore(
                    "sketches",
                    {
                        keyPath: "id",
                        autoIncrement: true
                    }
                );

                sketchStore.createIndex(
                    "createdAt",
                    "createdAt",
                    { unique: false }
                );

            }

            if (!database.objectStoreNames.contains("inspirations")) {

                database.createObjectStore(
                    "inspirations",
                    {
                        keyPath: "id",
                        autoIncrement: true
                    }
                );

            }

        };

        request.onsuccess = () => {

            db = request.result;

            db.onversionchange = () => {
                db.close();
                showToast("Database updated. Reload the page.");
            };

            resolve(db);

        };

        request.onerror = () => {
            reject(request.error);
        };

    });

}


/* =====================================================
   DATABASE HELPERS
===================================================== */

function getAll(storeName) {

    return new Promise((resolve, reject) => {

        const transaction = db.transaction(storeName, "readonly");

        const store = transaction.objectStore(storeName);

        const request = store.getAll();

        request.onsuccess = () => resolve(request.result || []);

        request.onerror = () => reject(request.error);

    });

}


function addItem(storeName, item) {

    return new Promise((resolve, reject) => {

        const transaction = db.transaction(storeName, "readwrite");

        const request = transaction.objectStore(storeName).add(item);

        request.onsuccess = () => resolve(request.result);

        request.onerror = () => reject(request.error);

    });

}


function updateItem(storeName, item) {

    return new Promise((resolve, reject) => {

        const transaction = db.transaction(storeName, "readwrite");

        const request = transaction.objectStore(storeName).put(item);

        request.onsuccess = () => resolve(request.result);

        request.onerror = () => reject(request.error);

    });

}


function deleteItem(storeName, id) {

    return new Promise((resolve, reject) => {

        const transaction = db.transaction(storeName, "readwrite");

        const request = transaction.objectStore(storeName).delete(id);

        request.onsuccess = () => resolve();

        request.onerror = () => reject(request.error);

    });

}


function clearStore(storeName) {

    return new Promise((resolve, reject) => {

        const transaction = db.transaction(storeName, "readwrite");

        const request = transaction.objectStore(storeName).clear();

        request.onsuccess = () => resolve();

        request.onerror = () => reject(request.error);

    });

}


/* =====================================================
   REFRESH DATA
===================================================== */

async function refreshData() {

    sketches = await getAll("sketches");

    inspirations = await getAll("inspirations");

    sketches.sort((a, b) => {
        return new Date(b.createdAt) - new Date(a.createdAt);
    });

    inspirations.sort((a, b) => {
        return new Date(b.createdAt) - new Date(a.createdAt);
    });

    renderHome();

    renderGallery();

    renderMoodboard();

    updateStorageInfo();

    updateAboutInfo();

    refreshIcons();

}


/* =====================================================
   NAVIGATION
===================================================== */

function initializeNavigation() {

    $$(".nav-item").forEach(button => {

        button.addEventListener("click", () => {

            const screen = button.dataset.screen;

            navigateTo(screen);

        });

    });

    $$("[data-go]").forEach(button => {

        button.addEventListener("click", () => {

            navigateTo(button.dataset.go);

        });

    });

    $("#header-add").addEventListener("click", () => {
        navigateTo("add");
    });

    $("#quick-add").addEventListener("click", () => {
        navigateTo("add");
    });

    $("#stat-total-btn").addEventListener("click", () => {
        setGalleryFilter("all");
        navigateTo("sketches");
    });

    $("#stat-favorites-btn").addEventListener("click", () => {
        setGalleryFilter("favorites");
        navigateTo("sketches");
    });

}


function navigateTo(screenName) {

    const target = $(`#${screenName}-screen`);

    if (!target) return;

    $$(".screen").forEach(screen => {
        screen.classList.remove("active");
    });

    target.classList.add("active");

    $$(".nav-item").forEach(button => {

        button.classList.toggle(
            "active",
            button.dataset.screen === screenName
        );

    });

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

    refreshIcons();

}


/* =====================================================
   DATE
===================================================== */

function initializeDate() {

    const date = new Date();

    $("#current-date").textContent = date.toLocaleDateString(
        "en-US",
        {
            weekday: "long",
            month: "long",
            day: "numeric"
        }
    );

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    $("#sketch-date").value = `${year}-${month}-${day}`;

}


/* =====================================================
   HOME
===================================================== */

function renderHome() {

    $("#home-total").textContent = sketches.length;

    $("#home-favorites").textContent = sketches.filter(
        sketch => sketch.favorite
    ).length;

    const container = $("#home-gallery");

    revokeContainerUrls(container);
    container.innerHTML = "";

    const recent = sketches.slice(0, 4);

    if (!recent.length) {

        container.appendChild(
            emptyState(
                "No sketches yet",
                "Your creative journey starts here."
            )
        );

        refreshIcons();
        return;

    }

    recent.forEach(sketch => {

        container.appendChild(createSketchCard(sketch, container));

    });

    refreshIcons();

}


/* =====================================================
   SKETCH CARDS
===================================================== */

function createSketchCard(sketch, container) {

    const card = document.createElement("article");

    card.className = "sketch-card";

    const image = document.createElement("img");

    image.className = "sketch-card-image";

    if (sketch.image instanceof Blob) {
        image.src = createManagedUrl(container, sketch.image);
    }

    image.alt = sketch.title || "Sketch";

    image.loading = "lazy";

    const content = document.createElement("div");

    content.className = "sketch-card-content";

    const category = document.createElement("span");

    category.className = "sketch-card-category";

    category.textContent = sketch.category || "Other";

    const title = document.createElement("h4");

    title.textContent = sketch.title || "Untitled";

    const date = document.createElement("p");

    date.textContent = formatDate(sketch.date);

    content.append(category, title, date);

    const favorite = document.createElement("button");

    favorite.type = "button";
    favorite.className = sketch.favorite
        ? "sketch-favorite is-favorite"
        : "sketch-favorite";
    favorite.setAttribute(
        "aria-label",
        sketch.favorite ? "Remove from favorites" : "Add to favorites"
    );
    favorite.setAttribute("aria-pressed", String(Boolean(sketch.favorite)));
    favorite.innerHTML = '<i data-lucide="heart"></i>';

    favorite.addEventListener("click", event => {
        event.stopPropagation();
        toggleFavoriteById(sketch.id);
    });

    card.append(image, content, favorite);

    card.addEventListener("click", () => {
        openDetail(sketch.id);
    });

    return card;

}


/* =====================================================
   GALLERY
===================================================== */

function setGalleryFilter(filter) {

    currentFilter = filter;

    $$(".filter-chip").forEach(chip => {
        chip.classList.toggle("active", chip.dataset.filter === filter);
    });

    renderGallery();

}

function initializeGallery() {

    $("#search-sketches").addEventListener("input", renderGallery);

    $("#category-filters").addEventListener("click", event => {

        const button = event.target.closest("[data-filter]");

        if (!button) return;

        setGalleryFilter(button.dataset.filter);

    });

}


function renderGallery() {

    const container = $("#sketch-gallery");

    const search = $("#search-sketches").value.toLowerCase().trim();

    revokeContainerUrls(container);
    container.innerHTML = "";

    const filtered = sketches.filter(sketch => {

        const matchesSearch =
            (sketch.title || "").toLowerCase().includes(search) ||
            (sketch.description || "").toLowerCase().includes(search);

        const matchesCategory =
            currentFilter === "all" ||
            (currentFilter === "favorites"
                ? Boolean(sketch.favorite)
                : sketch.category === currentFilter);

        return matchesSearch && matchesCategory;

    });

    const countLabel = filtered.length === 1 ? "1 sketch" : `${filtered.length} sketches`;
    $("#gallery-count").textContent = countLabel;

    $("#gallery-layout-label").textContent =
        localStorage.getItem("sketchbook-layout") === "grid"
            ? "Grid"
            : "Masonry";

    if (!filtered.length) {

        container.appendChild(
            emptyState(
                "Nothing found",
                "Try another search or save a new sketch."
            )
        );

        refreshIcons();
        return;

    }

    filtered.forEach(sketch => {

        container.appendChild(createSketchCard(sketch, container));

    });

    refreshIcons();

}


/* =====================================================
   UPLOAD
===================================================== */

function handleSketchFile(file) {

    if (!file) return;

    if (!file.type.startsWith("image/")) {

        showToast("Please select an image.");

        $("#sketch-image").value = "";

        return;

    }

    if (file.size > 25 * 1024 * 1024) {

        showToast("Image must be smaller than 25 MB.");

        $("#sketch-image").value = "";

        return;

    }

    selectedImage = file;

    const preview = $("#image-preview");

    setElementObjectUrl(preview, file);

    preview.hidden = false;

    preview.classList.add("visible");

    $("#upload-placeholder").hidden = true;

    $("#remove-preview").classList.add("visible");

}


function initializeUpload() {

    const input = $("#sketch-image");

    const area = $("#upload-area");

    area.addEventListener("click", event => {

        if (event.target.closest("#remove-preview")) return;

        input.click();

    });

    area.addEventListener("keydown", event => {

        if (event.target.closest("#remove-preview")) return;

        if (event.key === "Enter" || event.key === " ") {

            event.preventDefault();

            input.click();

        }

    });

    ["dragenter", "dragover"].forEach(eventName => {

        area.addEventListener(eventName, event => {

            event.preventDefault();

            area.classList.add("drag-over");

        });

    });

    ["dragleave", "drop"].forEach(eventName => {

        area.addEventListener(eventName, event => {

            event.preventDefault();

            area.classList.remove("drag-over");

        });

    });

    area.addEventListener("drop", event => {

        const file = event.dataTransfer?.files?.[0];

        if (file) {

            handleSketchFile(file);

        }

    });

    input.addEventListener("change", () => {

        handleSketchFile(input.files[0]);

    });

    $("#remove-preview").addEventListener("click", event => {

        event.stopPropagation();

        resetUpload();

    });

}


function resetUpload() {

    selectedImage = null;

    $("#sketch-image").value = "";

    const preview = $("#image-preview");

    setElementObjectUrl(preview, null);

    preview.classList.remove("visible");

    preview.hidden = true;

    $("#upload-placeholder").hidden = false;

    $("#remove-preview").classList.remove("visible");

}


/* =====================================================
   CREATE SKETCH
===================================================== */

function initializeSketchForm() {

    const form = $("#sketch-form");

    form.addEventListener("submit", async event => {

        event.preventDefault();

        if (!selectedImage) {

            showToast("Select an image first.");

            return;

        }

        const title = $("#sketch-title").value.trim();

        if (!title) {

            showToast("Enter a title.");

            $("#sketch-title").focus();

            return;

        }

        const saveButton = form.querySelector(".save-button");

        saveButton.disabled = true;

        const sketch = {

            title,

            category: $("#sketch-category").value,

            date: $("#sketch-date").value,

            description: $("#sketch-description").value.trim(),

            favorite: $("#sketch-favorite").checked,

            image: selectedImage,

            createdAt: new Date().toISOString()

        };

        try {

            await addItem("sketches", sketch);

            form.reset();

            resetUpload();

            initializeDate();

            $("#search-sketches").value = "";

            setGalleryFilter("all");

            await refreshData();

            navigateTo("sketches");

            showToast("Sketch saved successfully.");

        } catch (error) {

            console.error(error);

            showToast("Could not save your sketch.");

        } finally {

            saveButton.disabled = false;

        }

    });

}


/* =====================================================
   DETAIL MODAL
===================================================== */

function initializeModal() {

    $("#close-modal").addEventListener("click", closeDetail);

    $("#detail-modal").addEventListener("click", event => {

        if (event.target.id === "detail-modal") {
            closeDetail();
        }

    });

    $("#detail-favorite").addEventListener("click", toggleFavorite);

    $("#detail-delete").addEventListener("click", deleteCurrentItem);

    document.addEventListener("keydown", event => {

        if (event.key === "Escape" && $("#detail-modal").classList.contains("show")) {
            closeDetail();
        }

    });

}


function updateDetailFavoriteButton(isFavorite) {

    const button = $("#detail-favorite");

    button.classList.toggle("is-favorite", Boolean(isFavorite));

    button.setAttribute("aria-pressed", String(Boolean(isFavorite)));

    button.setAttribute(
        "aria-label",
        isFavorite ? "Remove from favorites" : "Add to favorites"
    );

}


function openDetail(id) {

    const sketch = sketches.find(item => item.id === id);

    if (!sketch) return;

    lastFocusedElement = document.activeElement;

    currentSketchId = id;
    currentDetailType = "sketch";

    const detailImage = $("#detail-image");

    if (sketch.image instanceof Blob) {
        setElementObjectUrl(detailImage, sketch.image);
    } else {
        setElementObjectUrl(detailImage, null);
    }

    detailImage.alt = sketch.title || "Selected sketch";

    $("#detail-title").textContent = sketch.title || "Untitled";

    $("#detail-category").textContent = sketch.category || "Other";

    $("#detail-date").textContent = formatDate(sketch.date);

    const descriptionEl = $("#detail-description");

    const hasDescription = Boolean(sketch.description && sketch.description.trim());

    descriptionEl.hidden = false;

    descriptionEl.textContent = hasDescription
        ? sketch.description
        : "No description available.";

    descriptionEl.classList.toggle("is-empty", !hasDescription);

    const favoriteBtn = $("#detail-favorite");

    favoriteBtn.hidden = false;

    updateDetailFavoriteButton(sketch.favorite);

    $("#detail-delete").setAttribute("aria-label", "Delete sketch");

    const modal = $("#detail-modal");

    modal.hidden = false;

    modal.classList.add("show");

    refreshIcons();

    $("#close-modal").focus();

}


function openInspirationDetail(id) {

    const item = inspirations.find(entry => entry.id === id);

    if (!item) return;

    lastFocusedElement = document.activeElement;

    currentSketchId = id;
    currentDetailType = "inspiration";

    const detailImage = $("#detail-image");

    if (item.image instanceof Blob) {
        setElementObjectUrl(detailImage, item.image);
    } else {
        setElementObjectUrl(detailImage, null);
    }

    detailImage.alt = "Moodboard inspiration";

    $("#detail-category").textContent = "MOODBOARD";

    $("#detail-title").textContent = "Inspiration";

    $("#detail-date").textContent = formatDate(item.createdAt);

    const descriptionEl = $("#detail-description");

    descriptionEl.hidden = true;
    descriptionEl.textContent = "";

    $("#detail-favorite").hidden = true;

    $("#detail-delete").setAttribute("aria-label", "Delete inspiration");

    const modal = $("#detail-modal");

    modal.hidden = false;

    modal.classList.add("show");

    refreshIcons();

    $("#close-modal").focus();

}


function closeDetail() {

    const modal = $("#detail-modal");

    if (!modal.classList.contains("show")) return;

    modal.classList.remove("show");

    modal.hidden = true;

    setElementObjectUrl($("#detail-image"), null);

    currentSketchId = null;
    currentDetailType = null;

    if (lastFocusedElement && typeof lastFocusedElement.focus === "function") {
        lastFocusedElement.focus();
    }

    lastFocusedElement = null;

}


async function toggleFavoriteById(id) {

    const sketch = sketches.find(item => item.id === id);

    if (!sketch) return;

    sketch.favorite = !sketch.favorite;

    try {

        await updateItem("sketches", sketch);

        await refreshData();

        if (currentDetailType === "sketch" && currentSketchId === id) {
            updateDetailFavoriteButton(sketch.favorite);
        }

        showToast(
            sketch.favorite
                ? "Added to favorites."
                : "Removed from favorites."
        );

    } catch (error) {

        sketch.favorite = !sketch.favorite;

        console.error(error);

        showToast("Could not update favorite.");

    }

}


async function toggleFavorite() {

    if (currentDetailType !== "sketch" || !currentSketchId) return;

    await toggleFavoriteById(currentSketchId);

}


async function deleteCurrentItem() {

    if (!currentSketchId || !currentDetailType) return;

    const isInspiration = currentDetailType === "inspiration";

    const confirmed = confirm(
        isInspiration
            ? "Delete this inspiration image?"
            : "Are you sure you want to delete this sketch?"
    );

    if (!confirmed) return;

    try {

        await deleteItem(
            isInspiration ? "inspirations" : "sketches",
            currentSketchId
        );

        closeDetail();

        await refreshData();

        showToast(
            isInspiration ? "Inspiration deleted." : "Sketch deleted."
        );

    } catch (error) {

        console.error(error);

        showToast(
            isInspiration
                ? "Could not delete inspiration."
                : "Could not delete sketch."
        );

    }

}


/* =====================================================
   MOODBOARD
===================================================== */

function initializeMoodboard() {

    $("#add-inspiration").addEventListener("click", () => {

        $("#inspiration-image").click();

    });

    $("#inspiration-image").addEventListener("change", async event => {

        const file = event.target.files[0];

        if (!file) return;

        if (!file.type.startsWith("image/")) {

            showToast("Please select an image.");

            event.target.value = "";

            return;

        }

        if (file.size > 25 * 1024 * 1024) {

            showToast("Image must be smaller than 25 MB.");

            event.target.value = "";

            return;

        }

        try {

            await addItem("inspirations", {

                image: file,

                createdAt: new Date().toISOString()

            });

            event.target.value = "";

            await refreshData();

            showToast("Inspiration saved.");

        } catch (error) {

            console.error(error);

            showToast("Could not save inspiration.");

        }

    });

}


function renderMoodboard() {

    const container = $("#moodboard-grid");

    revokeContainerUrls(container);
    container.innerHTML = "";

    if (!inspirations.length) {

        container.appendChild(
            emptyState(
                "Your moodboard is empty",
                "Add images that inspire your creativity."
            )
        );

        refreshIcons();
        return;

    }

    inspirations.forEach(item => {

        const card = document.createElement("article");

        card.className = "inspiration-card";

        const image = document.createElement("img");

        if (item.image instanceof Blob) {
            image.src = createManagedUrl(container, item.image);
        }

        image.alt = "Inspiration";

        image.loading = "lazy";

        image.addEventListener("click", () => {
            openInspirationDetail(item.id);
        });

        const remove = document.createElement("button");

        remove.type = "button";

        remove.className = "inspiration-delete";

        remove.setAttribute("aria-label", "Delete inspiration");

        remove.innerHTML = '<i data-lucide="x"></i>';

        remove.addEventListener("click", async event => {

            event.stopPropagation();

            const confirmed = confirm(
                "Delete this inspiration image?"
            );

            if (!confirmed) return;

            try {

                await deleteItem("inspirations", item.id);

                await refreshData();

                showToast("Inspiration deleted.");

            } catch (error) {

                console.error(error);

                showToast("Could not delete inspiration.");

            }

        });

        card.append(image, remove);

        container.appendChild(card);

    });

    refreshIcons();

}


/* =====================================================
   SETTINGS
===================================================== */

function initializeSettings() {

    const rawTheme = localStorage.getItem("sketchbook-theme");
    const savedTheme = ALLOWED_THEMES.has(rawTheme) ? rawTheme : "dark";

    const rawLayout = localStorage.getItem("sketchbook-layout");
    const savedLayout = ALLOWED_LAYOUTS.has(rawLayout) ? rawLayout : "masonry";

    $("#theme-select").value = savedTheme;

    $("#gallery-layout").value = savedLayout;

    $("#theme-select").addEventListener("change", event => {

        const theme = event.target.value;

        localStorage.setItem("sketchbook-theme", theme);

        applyTheme(theme);

        showToast("Theme updated.");

    });

    $("#gallery-layout").addEventListener("change", event => {

        const layout = event.target.value;

        localStorage.setItem("sketchbook-layout", layout);

        applyGalleryLayout(layout);

        showToast("Gallery layout updated.");

    });

    $("#export-data").addEventListener("click", exportData);

    $("#import-data").addEventListener("click", () => {

        $("#import-file").click();

    });

    $("#import-file").addEventListener("change", importData);

    $("#clear-data").addEventListener("click", clearAllData);

    updateStorageInfo();

}


function applyTheme(theme) {

    const systemLight = window.matchMedia(
        "(prefers-color-scheme: light)"
    ).matches;

    const activeTheme =
        theme === "system"
            ? (systemLight ? "light" : "dark")
            : theme;

    document.documentElement.dataset.theme = activeTheme;

    const metaTheme = document.querySelector(
        'meta[name="theme-color"]'
    );

    if (metaTheme) {

        metaTheme.content =
            activeTheme === "light" ? "#F4F2F8" : "#09090F";

    }

    if (theme === "system" && !window._sketchbookThemeListener) {

        window._sketchbookThemeListener = true;

        window.matchMedia(
            "(prefers-color-scheme: light)"
        ).addEventListener("change", () => {

            if (localStorage.getItem("sketchbook-theme") === "system") {

                applyTheme("system");

            }

        });

    }

}


function applyGalleryLayout(layout) {

    const containers = [
        $("#home-gallery"),
        $("#sketch-gallery")
    ];

    containers.forEach(container => {

        if (!container) return;

        container.classList.toggle(
            "grid-layout",
            layout === "grid"
        );

    });

    $("#gallery-layout-label").textContent =
        layout === "grid" ? "Grid" : "Masonry";

}


/* =====================================================
   STORAGE INFORMATION
===================================================== */

async function updateStorageInfo() {

    try {

        let appStorage = 0;

        sketches.forEach(sketch => {

            if (sketch.image instanceof Blob) {

                appStorage += sketch.image.size;

            }

        });

        inspirations.forEach(item => {

            if (item.image instanceof Blob) {

                appStorage += item.image.size;

            }

        });

        const usedText = formatBytes(appStorage);

        $("#storage-used").textContent =
            `${usedText} used by SKETCHBOOK`;

        if (navigator.storage && navigator.storage.estimate) {

            const estimate = await navigator.storage.estimate();

            const quota = estimate.quota || 0;

            const usage = estimate.usage || 0;

            $("#storage-info").textContent =
                `${usedText} of artwork stored locally`;

            $("#storage-quota").textContent =
                `Browser usage: ${formatBytes(usage)} / ${formatBytes(quota)}`;

            const percentage = quota > 0
                ? Math.min((usage / quota) * 100, 100)
                : 0;

            $("#storage-progress-bar").style.width =
                `${percentage}%`;

        } else {

            $("#storage-info").textContent =
                `${usedText} stored locally`;

            $("#storage-quota").textContent =
                "Browser quota information unavailable";

            $("#storage-progress-bar").style.width = "0%";

        }

    } catch (error) {

        console.error("Storage information error:", error);

        $("#storage-info").textContent =
            "Storage information unavailable";

    }

}


function formatBytes(bytes) {

    if (!bytes || bytes <= 0) return "0 B";

    const units = ["B", "KB", "MB", "GB", "TB"];

    const index = Math.min(
        Math.floor(Math.log(bytes) / Math.log(1024)),
        units.length - 1
    );

    if (index === 0) return `${bytes} B`;

    const value = bytes / Math.pow(1024, index);

    return `${value.toFixed(2)} ${units[index]}`;

}


function updateAboutInfo() {

    const total = sketches.length + inspirations.length;

    $("#about-artwork-count").textContent =
        `${total} saved items`;

}


/* =====================================================
   EXPORT BACKUP
===================================================== */

async function blobToBase64(blob) {

    return new Promise((resolve, reject) => {

        const reader = new FileReader();

        reader.onload = () => {

            const result = reader.result;

            resolve(result.split(",")[1]);

        };

        reader.onerror = () => reject(reader.error);

        reader.readAsDataURL(blob);

    });

}


function sanitizeImageMimeType(mimeType) {

    if (typeof mimeType !== "string") return "image/png";

    const normalized = mimeType.split(";")[0].trim().toLowerCase();

    if (/^image\/(png|jpe?g|webp|gif|bmp|avif)$/.test(normalized)) {
        return normalized;
    }

    return "image/png";

}


async function base64ToBlob(base64, mimeType) {

    const cleanBase64 = base64.replace(/\s+/g, "");
    const binary = atob(cleanBase64);
    const bytes = new Uint8Array(binary.length);

    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }

    return new Blob([bytes], {
        type: sanitizeImageMimeType(mimeType)
    });

}


async function exportData() {

    const exportButton = $("#export-data");

    if (exportButton.disabled) return;

    exportButton.disabled = true;

    try {

        showToast("Preparing backup...");

        const exportedSketches = [];

        const exportedInspirations = [];

        for (const sketch of sketches) {

            if (!(sketch.image instanceof Blob)) continue;

            exportedSketches.push({

                title: sketch.title,

                category: sketch.category,

                date: sketch.date,

                description: sketch.description,

                favorite: sketch.favorite,

                createdAt: sketch.createdAt,

                image: await blobToBase64(sketch.image),

                imageType: sketch.image.type || "image/png"

            });

        }

        for (const item of inspirations) {

            if (!(item.image instanceof Blob)) continue;

            exportedInspirations.push({

                createdAt: item.createdAt,

                image: await blobToBase64(item.image),

                imageType: item.image.type || "image/png"

            });

        }

        const backup = {

            app: "SKETCHBOOK",

            version: "1.1.0",

            exportedAt: new Date().toISOString(),

            preferences: {

                theme: localStorage.getItem("sketchbook-theme") || "dark",

                layout: localStorage.getItem("sketchbook-layout") || "masonry"

            },

            sketches: exportedSketches,

            inspirations: exportedInspirations

        };

        const date = new Date().toISOString().slice(0, 10);

        const fileName = `sketchbook-backup-${date}.json`;

        const jsonContent = JSON.stringify(backup);

        const isCapacitorNative = Boolean(
            window.Capacitor &&
            typeof window.Capacitor.isNativePlatform === "function" &&
            window.Capacitor.isNativePlatform()
        );

        const capPlugins = window.Capacitor && window.Capacitor.Plugins;

        if (isCapacitorNative && capPlugins && capPlugins.Filesystem && capPlugins.Share) {

            const writeResult = await capPlugins.Filesystem.writeFile({
                path: fileName,
                data: jsonContent,
                directory: "CACHE",
                encoding: "utf8"
            });

            await capPlugins.Share.share({
                title: "SKETCHBOOK Backup",
                text: "Backup of your drawings and inspirations",
                url: writeResult.uri,
                dialogTitle: "Save or share SKETCHBOOK backup"
            });

            showToast("Backup ready to save.");

        } else {

            const blob = new Blob(
                [jsonContent],
                { type: "application/json" }
            );

            const url = URL.createObjectURL(blob);

            const link = document.createElement("a");

            link.href = url;

            link.download = fileName;

            document.body.appendChild(link);

            link.click();

            link.remove();

            setTimeout(() => URL.revokeObjectURL(url), 1000);

            showToast("Backup exported successfully.");

        }

    } catch (error) {

        console.error("Export error:", error);

        showToast("Could not export backup.");

    } finally {

        exportButton.disabled = false;

    }

}


/* =====================================================
   VALIDATE BACKUP
===================================================== */

function validateBackup(data) {

    if (!data || typeof data !== "object") {

        throw new Error("Invalid backup.");

    }

    if (data.app !== "SKETCHBOOK") {

        throw new Error("This is not a SKETCHBOOK backup.");

    }

    if (!Array.isArray(data.sketches)) {

        throw new Error("Invalid sketches data.");

    }

    if (!Array.isArray(data.inspirations)) {

        throw new Error("Invalid inspirations data.");

    }

    if (
        data.sketches.length > 5000 ||
        data.inspirations.length > 5000
    ) {

        throw new Error("Backup contains too many items.");

    }

    for (const sketch of data.sketches) {

        if (
            typeof sketch.title !== "string" ||
            typeof sketch.image !== "string" ||
            !sketch.image.trim()
        ) {

            throw new Error("Invalid sketch entry.");

        }

    }

    for (const item of data.inspirations) {

        if (typeof item.image !== "string" || !item.image.trim()) {

            throw new Error("Invalid inspiration entry.");

        }

    }

}


/* =====================================================
   IMPORT BACKUP
===================================================== */

async function importData(event) {

    const file = event.target.files[0];

    if (!file) return;

    event.target.value = "";

    if (file.size > 150 * 1024 * 1024) {

        showToast("Backup must be smaller than 150 MB.");

        return;

    }

    const importButton = $("#import-data");

    importButton.disabled = true;

    try {

        const text = await file.text();

        const backup = JSON.parse(text);

        validateBackup(backup);

        const confirmed = confirm(
            `Import ${backup.sketches.length} sketches and ` +
            `${backup.inspirations.length} inspirations?\n\n` +
            "Existing items will be preserved."
        );

        if (!confirmed) return;

        const restoredSketches = [];

        const restoredInspirations = [];

        for (const sketch of backup.sketches) {

            const safeCategory = ALLOWED_CATEGORIES.has(sketch.category)
                ? sketch.category
                : "other";

            restoredSketches.push({

                title: sketch.title.trim().slice(0, 100) || "Untitled",

                category: safeCategory,

                date: typeof sketch.date === "string" ? sketch.date : "",

                description: typeof sketch.description === "string"
                    ? sketch.description.trim().slice(0, 1000)
                    : "",

                favorite: Boolean(sketch.favorite),

                createdAt: sketch.createdAt || new Date().toISOString(),

                image: await base64ToBlob(
                    sketch.image,
                    sketch.imageType || "image/png"
                )

            });

        }

        for (const item of backup.inspirations) {

            restoredInspirations.push({

                createdAt: item.createdAt || new Date().toISOString(),

                image: await base64ToBlob(
                    item.image,
                    item.imageType || "image/png"
                )

            });

        }

        await restoreBackupTransaction(
            restoredSketches,
            restoredInspirations
        );

        if (backup.preferences) {

            if (["dark", "light", "system"].includes(
                backup.preferences.theme
            )) {

                localStorage.setItem(
                    "sketchbook-theme",
                    backup.preferences.theme
                );

                $("#theme-select").value =
                    backup.preferences.theme;

                applyTheme(backup.preferences.theme);

            }

            if (["masonry", "grid"].includes(
                backup.preferences.layout
            )) {

                localStorage.setItem(
                    "sketchbook-layout",
                    backup.preferences.layout
                );

                $("#gallery-layout").value =
                    backup.preferences.layout;

                applyGalleryLayout(backup.preferences.layout);

            }

        }

        await refreshData();

        showToast("Backup imported successfully.");

    } catch (error) {

        console.error("Import error:", error);

        showToast(error.message || "Could not import backup.");

    } finally {

        importButton.disabled = false;

    }

}


function restoreBackupTransaction(
    restoredSketches,
    restoredInspirations
) {

    return new Promise((resolve, reject) => {

        const transaction = db.transaction(
            ["sketches", "inspirations"],
            "readwrite"
        );

        const sketchStore = transaction.objectStore("sketches");

        const inspirationStore = transaction.objectStore("inspirations");

        restoredSketches.forEach(sketch => {
            sketchStore.add(sketch);
        });

        restoredInspirations.forEach(item => {
            inspirationStore.add(item);
        });

        transaction.oncomplete = () => resolve();

        transaction.onerror = () => reject(transaction.error);

        transaction.onabort = () => reject(
            transaction.error || new Error("Import transaction aborted.")
        );

    });

}


/* =====================================================
   DELETE ALL DATA
===================================================== */

async function clearAllData() {

    const firstConfirmation = confirm(
        "Are you sure you want to delete ALL sketches and inspirations?"
    );

    if (!firstConfirmation) return;

    const secondConfirmation = confirm(
        "This action cannot be undone. Your saved artwork will be permanently deleted."
    );

    if (!secondConfirmation) return;

    try {

        await new Promise((resolve, reject) => {

            const transaction = db.transaction(
                ["sketches", "inspirations"],
                "readwrite"
            );

            transaction.objectStore("sketches").clear();

            transaction.objectStore("inspirations").clear();

            transaction.oncomplete = resolve;

            transaction.onerror = () => reject(transaction.error);

            transaction.onabort = () => reject(transaction.error);

        });

        await refreshData();

        showToast("All data has been deleted.");

    } catch (error) {

        console.error(error);

        showToast("Could not delete data.");

    }

}


/* =====================================================
   UTILITIES
===================================================== */

function createManagedUrl(container, blob) {

    const url = URL.createObjectURL(blob);

    if (!containerUrls.has(container)) {
        containerUrls.set(container, []);
    }

    containerUrls.get(container).push(url);

    return url;

}


function revokeContainerUrls(container) {

    const urls = containerUrls.get(container);

    if (!urls) return;

    urls.forEach(url => URL.revokeObjectURL(url));

    containerUrls.set(container, []);

}


function setElementObjectUrl(element, blob) {

    if (element.dataset.objectUrl) {
        URL.revokeObjectURL(element.dataset.objectUrl);
        delete element.dataset.objectUrl;
    }

    if (blob instanceof Blob) {
        const url = URL.createObjectURL(blob);
        element.dataset.objectUrl = url;
        element.src = url;
    } else {
        element.removeAttribute("src");
    }

}


function formatDate(value) {

    if (!value) return "No date";

    const parsed = /^\d{4}-\d{2}-\d{2}$/.test(value)
        ? new Date(`${value}T00:00:00`)
        : new Date(value);

    if (Number.isNaN(parsed.getTime())) return "No date";

    return parsed.toLocaleDateString(
        "en-US",
        {
            month: "short",
            day: "numeric",
            year: "numeric"
        }
    );

}


function emptyState(title, description) {

    const container = document.createElement("div");

    container.className = "empty-state show";

    const icon = document.createElement("div");

    icon.className = "empty-icon";

    icon.innerHTML = '<i data-lucide="image"></i>';

    const heading = document.createElement("h3");

    heading.textContent = title;

    const paragraph = document.createElement("p");

    paragraph.textContent = description;

    container.append(icon, heading, paragraph);

    return container;

}


function refreshIcons() {

    if (window.lucide) {

        lucide.createIcons();

    }

}


function registerOfflineWorker() {

    const isCapacitorNative = Boolean(
        window.Capacitor &&
        typeof window.Capacitor.isNativePlatform === "function" &&
        window.Capacitor.isNativePlatform()
    );

    if (isCapacitorNative) return;

    if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {

        const register = () => {
            navigator.serviceWorker.register("./sw.js").catch((error) => {
                console.warn("Service worker registration skipped:", error);
            });
        };

        if (document.readyState === "complete") {
            register();
        } else {
            window.addEventListener("load", register, { once: true });
        }

    }

}


/* =====================================================
   TOAST
===================================================== */

let toastTimeout;

function showToast(message) {

    const toast = $("#toast");

    $("#toast-message").textContent = message;

    toast.classList.add("show");

    clearTimeout(toastTimeout);

    toastTimeout = setTimeout(() => {

        toast.classList.remove("show");

    }, 2800);

}