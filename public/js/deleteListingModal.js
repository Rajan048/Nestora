(() => {
  const modal = document.getElementById("deleteListingModal");
  const titleEl = document.getElementById("deleteListingTitle");
  const locationEl = document.getElementById("deleteListingLocation");
  const previewImg = document.getElementById("deleteListingPreviewImg");
  const keepBtn = document.getElementById("keepListingBtn");
  const confirmBtn = document.getElementById("confirmDeleteListingBtn");
  const confirmText = document.getElementById("confirmDeleteListingText");
  const spinner = document.getElementById("deleteListingSpinner");
  const toastContainer = document.getElementById("nestoraToastContainer");

  if (!modal) return;

  let activeListingId = null;
  let activeRedirectUrl = null;
  let isSubmitting = false;

  function showToast(message, type = "success") {
    if (!toastContainer) return;
    const toast = document.createElement("div");
    toast.className = `nestora-toast nestora-toast-${type}`;
    toast.innerHTML = `
      <span class="nestora-toast-dot"></span>
      <span class="nestora-toast-msg"></span>
      <button type="button" class="nestora-toast-close" aria-label="Close notification">&times;</button>
    `;
    toast.querySelector(".nestora-toast-msg").textContent = message;
    toast.querySelector(".nestora-toast-close").addEventListener("click", () => {
      toast.classList.remove("show");
      setTimeout(() => toast.remove(), 220);
    });
    toastContainer.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add("show"));
    setTimeout(() => {
      if (toast.parentNode) {
        toast.classList.remove("show");
        setTimeout(() => toast.remove(), 220);
      }
    }, 4200);
  }

  function setLoading(loading) {
    isSubmitting = loading;
    keepBtn.disabled = loading;
    confirmBtn.disabled = loading;
    spinner.classList.toggle("d-none", !loading);
    confirmText.textContent = loading ? "Deleting..." : "Delete Listing";
  }

  function openModal({ listingId, title, location, imageUrl, redirectAfter }) {
    activeListingId = listingId;
    activeRedirectUrl = redirectAfter || null;
    if (titleEl) titleEl.textContent = title || "Property Listing";
    if (locationEl) {
      locationEl.textContent = location || "";
      locationEl.classList.toggle("d-none", !location);
    }
    if (previewImg) {
      if (imageUrl) {
        previewImg.src = imageUrl;
        previewImg.classList.remove("d-none");
      } else {
        previewImg.src = "";
        previewImg.classList.add("d-none");
      }
    }

    modal.classList.remove("d-none");
    requestAnimationFrame(() => modal.classList.add("is-open"));
    document.body.style.overflow = "hidden";
    if (window.lucide) {
      lucide.createIcons();
    }
  }

  function closeModal() {
    if (isSubmitting) return;
    modal.classList.remove("is-open");
    setTimeout(() => modal.classList.add("d-none"), 180);
    document.body.style.overflow = "";
    activeListingId = null;
    activeRedirectUrl = null;
  }

  document.querySelectorAll("[data-delete-listing]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      openModal({
        listingId: btn.dataset.listingId,
        title: btn.dataset.listingTitle,
        location: btn.dataset.listingLocation,
        imageUrl: btn.dataset.listingImage,
        redirectAfter: btn.dataset.redirectAfter,
      });
    });
  });

  if (keepBtn) keepBtn.addEventListener("click", closeModal);

  modal.addEventListener("click", (e) => {
    if (e.target === modal && !isSubmitting) {
      closeModal();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modal.classList.contains("d-none") && !isSubmitting) {
      closeModal();
    }
  });

  if (confirmBtn) {
    confirmBtn.addEventListener("click", async () => {
      if (!activeListingId || isSubmitting) return;
      const targetId = activeListingId;
      const redirectUrl = activeRedirectUrl;
      setLoading(true);

      try {
        const res = await fetch(`/listings/${encodeURIComponent(targetId)}`, {
          method: "DELETE",
          headers: {
            Accept: "application/json",
            "X-Requested-With": "XMLHttpRequest",
          },
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          throw new Error(data.message || "Could not delete this listing. Please try again.");
        }

        setLoading(false);
        closeModal();
        showToast("Listing deleted successfully.", "success");

        if (redirectUrl) {
          setTimeout(() => {
            window.location.href = redirectUrl;
          }, 600);
          return;
        }

        const cardCol = document.getElementById(`listing-card-${targetId}`);
        if (cardCol) {
          cardCol.remove();
        }

        const remainingCards = document.querySelectorAll("[data-my-listing-card]");
        const emptyState = document.getElementById("myListingsEmptyState");
        const grid = document.getElementById("myListingsGrid");
        if (remainingCards.length === 0 && emptyState && grid) {
          grid.classList.add("d-none");
          emptyState.classList.remove("d-none");
        }
      } catch (err) {
        setLoading(false);
        showToast(err.message || "Failed to delete listing. Please try again.", "error");
      }
    });
  }
})();
