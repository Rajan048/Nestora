// TAX TOGGLE
const taxSwitch = document.getElementById("taxSwitch");
if (taxSwitch) {
    taxSwitch.addEventListener("change", () => {
        const taxInfo = document.querySelectorAll(".tax-info");
        taxInfo.forEach(info => {
            info.style.display = taxSwitch.checked ? "inline" : "none";
        });
    });
}

// FILTER CLICK
const filters = document.querySelectorAll(".filter");

// Function to apply filter
function applyFilter(selectedFilter) {
    const category = selectedFilter.dataset.category.toLowerCase();

    // Remove active state from all filters
    filters.forEach(f => {
        f.style.opacity = "0.7";
        f.style.border = "none";
        f.style.borderRadius = "";
        f.style.padding = "";
    });

    // Add active state to selected filter
    selectedFilter.style.opacity = "1";
    selectedFilter.style.border = "2px solid var(--brand-color-hover, #fe6872)";
    selectedFilter.style.borderRadius = "10px";
    selectedFilter.style.padding = "0.3rem";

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
    btn.style.color = saved ? 'var(--brand-color)' : 'rgba(0,0,0,0.5)';
    btn.style.textShadow = saved ? 'none' : '0px 0px 2px rgba(255, 255, 255, 0.8), 0px 0px 4px rgba(255, 255, 255, 0.3)';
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
        window.location.href = /wishlist/;
        return;
      }

      btn.disabled = true;
      btn.style.opacity = '0.7';
      try {
        const res = await fetch(/wishlist//toggle, {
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

