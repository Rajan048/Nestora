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
