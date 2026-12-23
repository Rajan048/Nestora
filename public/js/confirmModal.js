(() => {
  const modal = document.getElementById("nestoraConfirmModal");
  const titleEl = document.getElementById("nestoraConfirmTitle");
  const descEl = document.getElementById("nestoraConfirmDesc");
  const summaryEl = document.getElementById("nestoraConfirmSummary");
  const previewImg = document.getElementById("nestoraConfirmPreviewImg");
  const summaryTitleEl = document.getElementById("nestoraConfirmSummaryTitle");
  const summarySubEl = document.getElementById("nestoraConfirmSummarySubtitle");
  const cancelBtn = document.getElementById("nestoraConfirmCancelBtn");
  const actionBtn = document.getElementById("nestoraConfirmActionBtn");
  const actionText = document.getElementById("nestoraConfirmActionText");
  const spinner = document.getElementById("nestoraConfirmSpinner");

  let isSubmitting = false;
  let currentHandler = null;
  let currentLoadingLabel = "Deleting...";
  let currentConfirmLabel = "Delete";

  function showToast(message, type = "success") {
    const container = document.getElementById("nestoraToastContainer");
    if (!container) return;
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
    container.appendChild(toast);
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
    if (cancelBtn) cancelBtn.disabled = loading;
    if (actionBtn) actionBtn.disabled = loading;
    if (spinner) spinner.classList.toggle("d-none", !loading);
    if (actionText) {
      actionText.textContent = loading ? currentLoadingLabel : currentConfirmLabel;
    }
  }

  let lastFocusedEl = null;

  function getFocusableElements() {
    if (!modal) return [];
    return Array.from(
      modal.querySelectorAll(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    ).filter((el) => el.offsetParent !== null || modal === el);
  }

  function closeModal(force = false) {
    if ((!force && isSubmitting) || !modal) return;
    modal.classList.remove("is-open");
    setTimeout(() => modal.classList.add("d-none"), 180);
    document.body.style.overflow = "";
    currentHandler = null;
    if (lastFocusedEl && typeof lastFocusedEl.focus === "function") {
      setTimeout(() => {
        try { lastFocusedEl.focus(); } catch (_) {}
      }, 0);
    }
  }

  function openConfirmModal(options = {}) {
    if (!modal) return;
    const {
      title = "Are you sure?",
      description = "This action cannot be undone.",
      summaryTitle = "",
      summarySubtitle = "",
      imageUrl = "",
      cancelLabel = "Cancel",
      confirmLabel = "Delete",
      loadingLabel = "Deleting...",
      onConfirm = null,
    } = options;

    currentConfirmLabel = confirmLabel;
    currentLoadingLabel = loadingLabel;
    currentHandler = typeof onConfirm === "function" ? onConfirm : null;

    if (titleEl) titleEl.textContent = title;
    if (descEl) descEl.textContent = description;
    if (cancelBtn) cancelBtn.textContent = cancelLabel;
    if (actionText) actionText.textContent = confirmLabel;

    const hasSummary = Boolean(summaryTitle || summarySubtitle || imageUrl);
    if (summaryEl) {
      summaryEl.classList.toggle("d-none", !hasSummary);
      if (summaryTitleEl) summaryTitleEl.textContent = summaryTitle;
      if (summarySubEl) {
        summarySubEl.textContent = summarySubtitle;
        summarySubEl.classList.toggle("d-none", !summarySubtitle);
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
    }

    lastFocusedEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setLoading(false);
    modal.classList.remove("d-none");
    requestAnimationFrame(() => {
      modal.classList.add("is-open");
      const focusTarget = cancelBtn || actionBtn || modal.querySelector(".nestora-modal-dialog");
      if (focusTarget && typeof focusTarget.focus === "function") focusTarget.focus();
    });
    document.body.style.overflow = "hidden";
    if (window.lucide) {
      lucide.createIcons();
    }
  }

  if (modal) {
    if (cancelBtn) cancelBtn.addEventListener("click", () => closeModal(false));
    modal.addEventListener("click", (e) => {
      if (e.target === modal && !isSubmitting) {
        closeModal(false);
      }
    });
    document.addEventListener("keydown", (e) => {
      if (modal.classList.contains("d-none")) return;
      if (e.key === "Escape" && !isSubmitting) {
        e.preventDefault();
        closeModal(false);
        return;
      }
      if (e.key === "Tab") {
        const focusables = getFocusableElements();
        if (focusables.length === 0) {
          e.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;
        if (e.shiftKey) {
          if (active === first || !modal.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });
    if (actionBtn) {
      actionBtn.addEventListener("click", async () => {
        if (isSubmitting || !currentHandler) return;
        setLoading(true);
        try {
          await currentHandler({
            close: (opts = {}) => {
              const force = !!opts.force;
              setLoading(false);
              closeModal(force);
            },
            showToast,
          });
          // If handler resolved without closing, unlock the modal.
          if (isSubmitting) setLoading(false);
        } catch (err) {
          setLoading(false);
          // Keep modal open so user can retry/cancel; show toast for clarity.
          showToast(err?.message || "Action failed. Please try again.", "error");
        }
      });
    }
  }

  window.nestoraToast = showToast;
  window.nestoraConfirm = openConfirmModal;

  // Bind review deletion buttons
  document.querySelectorAll("[data-delete-review]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      const listingId = btn.dataset.listingId;
      const reviewId = btn.dataset.reviewId;
      const excerpt = btn.dataset.reviewExcerpt || "";

      openConfirmModal({
        title: "Delete this review?",
        description: "Are you sure you want to delete your review? This action cannot be undone.",
        summaryTitle: excerpt ? `"${excerpt}"` : "Your review",
        summarySubtitle: "Will be permanently removed from this listing",
        cancelLabel: "Keep Review",
        confirmLabel: "Delete Review",
        loadingLabel: "Deleting...",
        onConfirm: async ({ close, showToast: toast }) => {
          const res = await fetch(
            `/listings/${encodeURIComponent(listingId)}/reviews/${encodeURIComponent(reviewId)}`,
            {
              method: "DELETE",
              headers: {
                Accept: "application/json",
                "X-Requested-With": "XMLHttpRequest",
              },
            }
          );
          const data = await res.json().catch(() => ({}));
          if (!res.ok || !data.ok) {
            throw new Error(data.message || "Could not delete review.");
          }
          close();
          const cardCol = btn.closest("[data-review-card]");
          if (cardCol) cardCol.remove();

          const countEl = document.getElementById("reviewsCount");
          if (countEl) {
            const current = Math.max(0, (parseInt(countEl.textContent, 10) || 0) - 1);
            countEl.textContent = String(current);
          }
          toast("Review deleted successfully.", "success");
        },
      });
    });
  });
})();
