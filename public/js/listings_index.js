// TAX TOGGLE
const taxSwitch = document.getElementById("taxSwitch");
if (taxSwitch) {
    taxSwitch.addEventListener("change", () => {
        const taxInfo = document.querySelectorAll(".tax-info");
        taxInfo.forEach(info => {
            info.style.display = taxSwitch.checked ? "inline" : "none";
        });
    });

    const taxToggle = taxSwitch.closest(".tax-toggle");
    if (taxToggle) {
        taxToggle.addEventListener("click", (e) => {
            if (e.target.closest("label, input")) return;
            taxSwitch.checked = !taxSwitch.checked;
            taxSwitch.dispatchEvent(new Event("change", { bubbles: true }));
        });
    }
}

// FILTER CLICK & CATEGORY MANAGEMENT
const filters = document.querySelectorAll(".filter");
const listingsContainer = document.querySelector(".row.row-cols-lg-3");

function applyFilter(category, updateUrl = true) {
    const normalizedCategory = (category || "all").toLowerCase().trim();

    // Update active states on filter buttons
    filters.forEach(f => {
        const fCat = (f.dataset.category || "").toLowerCase().trim();
        if (fCat === normalizedCategory) {
            f.classList.add("is-active");
            f.setAttribute("aria-pressed", "true");
        } else {
            f.classList.remove("is-active");
            f.setAttribute("aria-pressed", "false");
        }
    });

    // Filter cards
    const cards = document.querySelectorAll(".listing-card");
    let visibleCount = 0;

    cards.forEach(card => {
        const cardCategory = (card.dataset.category || "trending").toLowerCase().trim();
        const cardLink = card.closest('.listing-link');

        if (normalizedCategory === "all" || normalizedCategory === "all stays" || normalizedCategory === "") {
            if (cardLink) cardLink.style.display = "";
            card.style.display = "";
            visibleCount++;
        } else {
            if (normalizedCategory === cardCategory) {
                if (cardLink) cardLink.style.display = "";
                card.style.display = "";
                visibleCount++;
            } else {
                if (cardLink) cardLink.style.display = "none";
                card.style.display = "none";
            }
        }
    });

    // Handle empty state banner if no listings visible
    let emptyStateEl = document.getElementById("categoryEmptyState");
    if (visibleCount === 0) {
        if (!emptyStateEl && listingsContainer) {
            emptyStateEl = document.createElement("div");
            emptyStateEl.id = "categoryEmptyState";
            emptyStateEl.className = "text-center py-5 my-5 w-100";
            emptyStateEl.innerHTML = `
                <div class="bookings-empty-icon mx-auto mb-3" style="width: 60px; height: 60px; display: flex; align-items: center; justify-content: center; background-color: #f8f9fa; border-radius: 50%; font-size: 1.5rem; color: #dc3545;">
                    <i class="fa-solid fa-house-chimney-crack"></i>
                </div>
                <h3 class="fw-bold mb-2">No properties found</h3>
                <p class="text-muted mx-auto mb-4" style="max-width: 420px;">
                    No properties are currently available in this category. Try selecting another category or view all stays.
                </p>
                <a href="/listings" class="btn btn-danger rounded-pill px-4 py-2 fw-semibold">
                    View All Stays
                </a>
            `;
            listingsContainer.after(emptyStateEl);
        } else if (emptyStateEl) {
            emptyStateEl.style.display = "";
        }
    } else {
        if (emptyStateEl) {
            emptyStateEl.style.display = "none";
        }
    }

    if (updateUrl) {
        const url = new URL(window.location.href);
        if (normalizedCategory === "all" || normalizedCategory === "all stays" || normalizedCategory === "") {
            url.searchParams.delete("category");
        } else {
            url.searchParams.set("category", normalizedCategory);
        }
        window.history.pushState({ category: normalizedCategory }, "", url);
    }

    console.log(`Filter "${normalizedCategory}" applied: ${visibleCount} listings visible`);
}

// Initialization on DOM load
window.addEventListener("DOMContentLoaded", () => {
    const params = new URLSearchParams(window.location.search);
    const initialCategory = params.get("category") || "all";
    applyFilter(initialCategory, false);
});

// Handle browser back/forward buttons
window.addEventListener("popstate", () => {
    const params = new URLSearchParams(window.location.search);
    const category = params.get("category") || "all";
    applyFilter(category, false);
});

// Add click event to all filters
filters.forEach(filter => {
    filter.addEventListener("click", () => {
        const cat = filter.dataset.category;
        applyFilter(cat, true);
    });
});

// Wishlist heart toggle on listing cards (auth + DB-backed)
(() => {
  const buttons = document.querySelectorAll('[data-wishlist-toggle]');
  if (!buttons.length) return;

  const syncHeart = (btn, saved) => {
    btn.dataset.isSaved = String(saved);
    btn.setAttribute('aria-pressed', String(saved));
    btn.setAttribute('aria-label', saved ? 'Remove from wishlist' : 'Save this listing');
    btn.classList.toggle('active', saved);
    const icon = btn.querySelector('i');
    if (icon) {
      icon.classList.toggle('fa-solid', saved);
      icon.classList.toggle('fa-regular', !saved);
    }
  };

  buttons.forEach((btn) => {
    // normalize initial visual state (handles server-rendered active class)
    syncHeart(btn, btn.dataset.isSaved === 'true');

    btn.addEventListener('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (btn.disabled) return;

      const listingId = btn.dataset.listingId;
      const isAuthenticated = btn.dataset.isAuthenticated === 'true';
      if (!isAuthenticated) {
        window.location.href = `/wishlist/${listingId}`;
        return;
      }

      btn.disabled = true;
      btn.style.opacity = '0.7';
      try {
        const res = await fetch(`/wishlist/${listingId}/toggle`, {
          method: 'POST',
          headers: { 'Accept': 'application/json' },
        });
        const data = await res.json().catch(() => ({}));

        if (res.status === 401 && data.redirectUrl) {
          window.location.href = data.redirectUrl;
          return;
        }
        if (!res.ok || !data.ok) {
          throw new Error(data.message || 'Could not update wishlist. Please try again.');
        }

        syncHeart(btn, Boolean(data.saved));
        if (window.nestoraToast) window.nestoraToast(data.message || (data.saved ? 'Saved to your wishlist.' : 'Removed from your wishlist.'), 'success');
      } catch (err) {
        if (window.nestoraToast) window.nestoraToast(err.message || 'Could not update wishlist. Please try again.', 'error');
      } finally {
        btn.disabled = false;
        btn.style.opacity = '';
      }
    });
  });
})();
