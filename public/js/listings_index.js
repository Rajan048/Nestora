// TAX TOGGLE
const taxSwitch = document.getElementById("taxSwitch");
if (taxSwitch) {
    taxSwitch.addEventListener("change", () => {
        const taxInfo = document.querySelectorAll(".tax-info");
        taxInfo.forEach(info => {
            info.style.display = taxSwitch.checked ? "inline" : "none";
        });
    });

    // Make the entire control clickable without duplicating the change handler
    const taxToggle = taxSwitch.closest(".tax-toggle");
    if (taxToggle) {
        taxToggle.addEventListener("click", (e) => {
            if (e.target.closest("label, input")) return;
            taxSwitch.checked = !taxSwitch.checked;
            taxSwitch.dispatchEvent(new Event("change", { bubbles: true }));
        });
    }
}

// FILTER CLICK
const filters = document.querySelectorAll(".filter");

// Function to apply filter
function applyFilter(selectedFilter) {
    const category = selectedFilter.dataset.category.toLowerCase();

    // Remove active state from all filters
    filters.forEach(f => {
        f.classList.remove("is-active");
        f.setAttribute("aria-pressed", "false");
    });

    // Add active state to selected filter
    selectedFilter.classList.add("is-active");
    selectedFilter.setAttribute("aria-pressed", "true");

    // Get all cards
    const cards = document.querySelectorAll(".listing-card");
    let visibleCount = 0;

    // Filter cards
    cards.forEach(card => {
        const cardCategory = (card.dataset.category || "trending").toLowerCase();
        const cardLink = card.closest('.listing-link');

        if (category === "trending") {
            if (cardLink) cardLink.style.display = "";
            card.style.display = "";
            visibleCount++;
        } else {
            if (category === cardCategory) {
                if (cardLink) cardLink.style.display = "";
                card.style.display = "";
                visibleCount++;
            } else {
                if (cardLink) cardLink.style.display = "none";
                card.style.display = "none";
            }
        }
    });

    console.log(`Filter "${category}" applied: ${visibleCount} listings visible`);
}

// Initialization
window.addEventListener("DOMContentLoaded", () => {
    // Ensure all cards are visible initially
    const cards = document.querySelectorAll(".listing-card");
    cards.forEach(card => {
        const cardLink = card.closest('.listing-link');
        if (cardLink) cardLink.style.display = "";
        card.style.display = "";
    });

    // Apply trending filter by default
    const trendingFilter = document.querySelector('.filter[data-category="trending"]');
    if (trendingFilter) {
        applyFilter(trendingFilter);
    }
});

// Add click event to all filters
filters.forEach(filter => {
    filter.addEventListener("click", () => {
        applyFilter(filter);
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
        // Server gate sets flash + redirectUrl session, then redirects to login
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

