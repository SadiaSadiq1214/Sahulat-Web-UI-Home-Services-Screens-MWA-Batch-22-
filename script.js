"use strict";

const homeSearch = document.querySelector("#search");
const search = document.querySelector("#provider-search");
const categoryFilter = document.querySelector("#category-filter");
const areaFilter = document.querySelector("#area-filter");
const categoryButtons = document.querySelectorAll("[data-category]");
const providerList = document.querySelector("#provider-list");
const resultCount = document.querySelector("#result-count");
const loadMore = document.querySelector("#load-more");

const dialog = document.querySelector("#provider-dialog");
const dialogTitle = document.querySelector("#dialog-title");
const profilePanel = document.querySelector("#profile-panel");
const bookingForm = document.querySelector("#booking-form");
const bookingArea = bookingForm.elements.area;
const bookingDate = bookingForm.elements.date;
const bookingSlot = bookingForm.elements.slot;
const formError = document.querySelector("#form-error");
const bookingList = document.querySelector("#booking-list");
const bookingTemplate = document.querySelector("#booking-template");
const bookingNotice = document.querySelector("#booking-notice");

const storageKey = "sahulat-bookings";
const bookingStatuses = ["Pending", "Confirmed", "Completed", "Cancelled"];
const pageSize = 9;

let providers = [];
let visibleCount = pageSize;
let providerLoadFailed = false;
let selectedProvider = null;
let bookings = [];

// Read the manually written cards from index.html.
function loadProviders() {
  try {
    const cards = [...providerList.querySelectorAll(".provider-card")];

    if (!cards.length) {
      throw new Error("No provider cards were added to #provider-list.");
    }

    providers = cards.map((card) => ({
      card,
      provider_name: card.querySelector("h3").textContent.trim(),
      category: card.querySelector(".provider-category").textContent.trim(),
      service_name: card.querySelector(".provider-service").textContent.trim(),
      areas: card.querySelector(".provider-areas").textContent
        .split("·")
        .map((area) => area.trim()),
      rating_avg: Number(card.querySelector(".provider-score").textContent),
      verified: Boolean(card.querySelector(".verified:not([hidden])")),
      years_experience: Number(card.dataset.years),
      min_price_pkr: Number(card.dataset.min),
      max_price_pkr: Number(card.dataset.max),
    }));

    const areas = [...new Set(providers.flatMap((provider) => provider.areas))].sort();

    for (const area of areas) {
      areaFilter.add(new Option(area, area));
    }

    const featured = document.querySelector("#featured-list");
    const topProviders = providers
      .filter((provider) => provider.category === "Home Services" && provider.verified)
      .sort((first, second) => second.rating_avg - first.rating_avg)
      .slice(0, 3);

    for (const provider of topProviders) {
      featured.append(createProviderCard(provider));
    }

    renderProviders();
  } catch (error) {
    providerLoadFailed = true;
    resultCount.textContent = "Provider cards could not be loaded.";
    showEmpty(providerList, "Check the provider cards in index.html.");
    console.error(error);
  }
}

for (const button of categoryButtons) {
  const category = button.dataset.category;
  categoryFilter.add(new Option(category, category));
  button.addEventListener("click", () => browseCategory(category));
}

document.querySelector("#browse-home").addEventListener("click", (event) => {
  event.preventDefault();
  browseCategory("Home Services");
});

document.querySelectorAll("[data-footer-category]").forEach((link) => {
  link.addEventListener("click", (event) => {
    event.preventDefault();
    browseCategory(link.dataset.footerCategory);
  });
});

document.querySelector(".footer-top").addEventListener("click", () => {
  document.querySelector(".site-header .brand").focus({ preventScroll: true });
  window.scrollTo({ top: 0 });
});

function browseCategory(category) {
  search.value = "";
  areaFilter.value = "";
  categoryFilter.value = category;
  refreshProviders();
  goTo("providers", "providers-title");
}

// Search and filter the provider cards.
function refreshProviders() {
  visibleCount = pageSize;
  renderProviders();
}

function renderProviders() {
  if (providerLoadFailed) return;

  const query = search.value.trim().toLowerCase();
  const category = categoryFilter.value;
  const area = areaFilter.value;

  const matches = providers.filter((provider) => {
    const searchableText = [
      provider.provider_name,
      provider.service_name,
      provider.category,
      ...provider.areas,
    ].join(" ").toLowerCase();

    return searchableText.includes(query) &&
      (!category || provider.category === category) &&
      (!area || provider.areas.includes(area));
  });

  for (const button of categoryButtons) {
    button.setAttribute("aria-pressed", button.dataset.category === category);
  }

  const shown = matches.slice(0, visibleCount);

  resultCount.textContent = matches.length
    ? `Showing ${shown.length} of ${matches.length} providers`
    : "0 providers found";

  loadMore.hidden = matches.length <= visibleCount;
  providerList.replaceChildren();

  if (shown.length === 0) {
    showEmpty(providerList, "No providers match these filters. Try clearing the search or selecting another area.");
    return;
  }

  for (const provider of shown) {
    providerList.append(createProviderCard(provider));
  }
}

function createProviderCard(provider) {
  const card = provider.card.cloneNode(true);
  const button = card.querySelector("button");

  button.setAttribute("aria-label", `View profile for ${provider.provider_name}`);
  button.addEventListener("click", () => openProfile(provider));

  return card;
}

document.querySelector("#search-form").addEventListener("submit", (event) => {
  event.preventDefault();
  search.value = homeSearch.value;
  categoryFilter.value = "";
  areaFilter.value = "";
  refreshProviders();
  goTo("providers", "providers-title");
});

search.addEventListener("input", refreshProviders);
categoryFilter.addEventListener("change", refreshProviders);
areaFilter.addEventListener("change", refreshProviders);

document.querySelector("#reset-filters").addEventListener("click", () => {
  search.value = "";
  categoryFilter.value = "";
  areaFilter.value = "";
  refreshProviders();
});

loadMore.addEventListener("click", () => {
  const firstNewIndex = visibleCount;
  visibleCount += pageSize;
  renderProviders();
  providerList.querySelectorAll("button")[firstNewIndex]?.focus();
});

// Open the provider profile and booking form.
function openProfile(provider) {
  selectedProvider = provider;
  dialogTitle.textContent = provider.provider_name;
  document.querySelector("#profile-service").textContent = provider.service_name;

  const details = document.querySelector("#profile-details");
  details.replaceChildren();

  const priceMin = provider.min_price_pkr.toLocaleString("en-PK");
  const priceMax = provider.max_price_pkr.toLocaleString("en-PK");
  const profileFields = [
    ["Experience", `${provider.years_experience} years`],
    ["Price range", `PKR ${priceMin} – ${priceMax}`],
    ["Areas served", provider.areas.join(", ")],
    ["Rating", `${provider.rating_avg.toFixed(2)} out of 5`],
  ];

  for (const [label, value] of profileFields) {
    const row = document.createElement("div");
    const term = document.createElement("dt");
    const description = document.createElement("dd");

    term.textContent = label;
    description.textContent = value;
    row.append(term, description);
    details.append(row);
  }

  profilePanel.hidden = false;
  bookingForm.hidden = true;
  dialog.showModal();
  dialogTitle.focus();
}

document.querySelector("#book-now").addEventListener("click", () => {
  bookingForm.reset();
  showFieldErrors({});
  formError.textContent = "";
  bookingDate.min = todayDate();

  bookingArea.replaceChildren(new Option("Select an area", ""));
  for (const area of selectedProvider.areas) {
    bookingArea.add(new Option(area, area));
  }

  dialogTitle.textContent = "Book a service";
  document.querySelector("#booking-provider").textContent =
    `${selectedProvider.service_name} with ${selectedProvider.provider_name}`;

  profilePanel.hidden = true;
  bookingForm.hidden = false;
  bookingForm.elements.name.focus();
});

document.querySelector("#back-to-profile").addEventListener("click", () => {
  dialogTitle.textContent = selectedProvider.provider_name;
  bookingForm.hidden = true;
  profilePanel.hidden = false;
  document.querySelector("#book-now").focus();
});

// Validate and save the booking.
function todayDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function validateBooking(values) {
  const errors = {};
  const phone = values.phone.replace(/[\s-]/g, "");

  if (values.name.length < 2 || values.name.length > 60 || !/\p{L}/u.test(values.name)) {
    errors.name = "Enter a name between 2 and 60 characters.";
  }

  if (!/^(?:03|\+923)\d{9}$/.test(phone)) {
    errors.phone = "Enter a Pakistani mobile number, for example 0300 1234567.";
  }

  if (!selectedProvider.areas.includes(values.area)) {
    errors.area = "Select an area served by this provider.";
  }

  if (!values.date || !bookingDate.validity.valid || values.date < todayDate()) {
    errors.date = "Choose today or a future date.";
  }

  const slot = [...bookingSlot.options].find((option) => option.value === values.slot);

  if (!values.slot || !slot) {
    errors.slot = "Select a time slot.";
  } else if (values.date && new Date(`${values.date}T${values.slot}`) <= new Date()) {
    errors.slot = "Choose a time slot that has not started.";
  }

  if (values.notes.length > 200) {
    errors.notes = "Keep notes within 200 characters.";
  }

  return errors;
}

function showFieldErrors(errors) {
  for (const fieldName of ["name", "phone", "area", "date", "slot", "notes"]) {
    const message = errors[fieldName] || "";
    document.getElementById(`${fieldName}-error`).textContent = message;
    bookingForm.elements[fieldName].setAttribute("aria-invalid", String(Boolean(message)));
  }
}

bookingForm.addEventListener("submit", (event) => {
  event.preventDefault();
  formError.textContent = "";

  const values = Object.fromEntries(new FormData(bookingForm));
  values.name = values.name.trim();
  values.phone = values.phone.trim();
  values.notes = values.notes.trim();

  const errors = validateBooking(values);
  showFieldErrors(errors);

  const firstError = Object.keys(errors)[0];

  if (firstError) {
    bookingForm.elements[firstError].focus();
    return;
  }

  const id = globalThis.crypto?.randomUUID?.() ??
    (Date.now().toString(36) + "-" + Math.random().toString(36).slice(2));

  const newBooking = {
    ...values,
    id,
    providerName: selectedProvider.provider_name,
    service: selectedProvider.service_name,
    timeLabel: bookingSlot.selectedOptions[0].textContent,
    status: "Pending",
  };

  if (!saveBookings([newBooking, ...bookings])) {
    formError.textContent = "Your browser could not save the booking. Check browser storage and try again.";
    return;
  }

  dialog.close();
  showNotice("Booking saved. You can track it below.");
  goTo("bookings", "bookings-title");
});

// Manage bookings saved in this browser.
function readBookings() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch (error) {
    showNotice("Saved bookings could not be loaded in this browser.", true);
    console.error(error);
    return [];
  }
}

function saveBookings(updatedBookings) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(updatedBookings));
    bookings = updatedBookings;
    renderBookings();
    return true;
  } catch (error) {
    console.error(error);
    return false;
  }
}

function renderBookings() {
  bookingList.replaceChildren();

  if (bookings.length === 0) {
    showEmpty(bookingList, "No bookings yet. Open a provider profile to make your first booking.");
    return;
  }

  for (const booking of bookings) {
    const card = bookingTemplate.content.cloneNode(true);
    card.querySelector("h3").textContent = `${booking.service} · ${booking.providerName}`;

    const date = new Date(`${booking.date}T00:00:00`).toLocaleDateString("en-PK", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

    card.querySelector(".booking-info p").textContent =
      `${date} · ${booking.timeLabel} · ${booking.area}`;

    const notes = card.querySelector(".booking-notes");
    notes.textContent = booking.notes;
    notes.hidden = !booking.notes;

    const status = bookingStatuses.includes(booking.status) ? booking.status : "Pending";
    const chip = card.querySelector(".status-chip");
    chip.textContent = status;
    chip.classList.add(status.toLowerCase());

    const cancelButton = card.querySelector(".cancel-booking");
    cancelButton.hidden = status !== "Pending" && status !== "Confirmed";
    cancelButton.setAttribute("aria-label", `Cancel booking for ${booking.service} with ${booking.providerName}`);
    cancelButton.addEventListener("click", () => cancelBooking(booking.id));

    bookingList.append(card);
  }
}

function cancelBooking(bookingId) {
  if (!window.confirm("Cancel this booking?")) return;

  const updatedBookings = bookings.map((booking) =>
    booking.id === bookingId ? { ...booking, status: "Cancelled" } : booking
  );

  if (saveBookings(updatedBookings)) {
    showNotice("Booking cancelled.");
    document.querySelector("#bookings-title").focus();
  } else {
    showNotice("The cancellation could not be saved. Please try again.", true);
  }
}

function showNotice(message, isError = false) {
  bookingNotice.classList.toggle("notice-error", isError);
  bookingNotice.hidden = false;
  bookingNotice.textContent = message;
}

function showEmpty(container, message) {
  const paragraph = document.createElement("p");
  paragraph.className = "empty";
  paragraph.textContent = message;
  container.replaceChildren(paragraph);
}

// Switch between Home, Providers and My bookings.
function showScreen(screenId) {
  const screens = document.querySelectorAll("[data-screen]");
  const screenExists = [...screens].some((screen) => screen.id === screenId);
  const activeScreen = screenExists ? screenId : "home";

  for (const screen of screens) {
    screen.hidden = screen.id !== activeScreen;
  }

  for (const link of document.querySelectorAll(".nav-links a")) {
    if (link.hash === "#" + activeScreen) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  }
}

document.querySelector(".skip-link").addEventListener("click", (event) => {
  event.preventDefault();
  document.getElementById("main").focus();
});

window.addEventListener("hashchange", () => {
  if (dialog.open) dialog.close();
  showScreen(location.hash.slice(1));
  window.scrollTo({ top: 0, behavior: "instant" });
});

function goTo(sectionId, headingId) {
  if (location.hash !== "#" + sectionId) {
    location.hash = sectionId;
  }

  showScreen(sectionId);
  document.getElementById(headingId).focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: "instant" });
}

showScreen(location.hash.slice(1));
bookings = readBookings();
renderBookings();
loadProviders();