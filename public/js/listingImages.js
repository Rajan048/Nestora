(() => {
  const MAX_IMAGES = 4;
  const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
  const ALLOWED_TYPES = new Set([
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
  ]);

  const form = document.getElementById("listingForm");
  const fileInput = document.getElementById("listingImagesInput");
  const previewContainer = document.getElementById("newImagesPreview");
  const errorBox = document.getElementById("imageUploadError");
  const countBadge = document.getElementById("imageCountBadge");

  if (!form || !fileInput || !previewContainer) return;

  let selectedFiles = [];

  function getRemainingExistingCount() {
    const checkboxes = document.querySelectorAll(".delete-image-checkbox");
    let remaining = 0;
    checkboxes.forEach((cb) => {
      if (!cb.checked) remaining += 1;
    });
    return remaining;
  }

  function showError(msg) {
    if (!errorBox) return;
    errorBox.textContent = msg;
    errorBox.classList.remove("d-none");
  }

  function clearError() {
    if (!errorBox) return;
    errorBox.textContent = "";
    errorBox.classList.add("d-none");
  }

  function syncFileInput() {
    const dt = new DataTransfer();
    selectedFiles.forEach((file) => dt.items.add(file));
    fileInput.files = dt.files;
  }

  function updateCountBadge() {
    if (!countBadge) return;
    const total = getRemainingExistingCount() + selectedFiles.length;
    countBadge.textContent = `${total} / ${MAX_IMAGES} images`;
    countBadge.className = `badge rounded-pill ${
      total === 0 || total > MAX_IMAGES ? "text-bg-danger" : "text-bg-dark"
    }`;
  }

  function renderPreviews() {
    previewContainer.innerHTML = "";
    const existingCount = getRemainingExistingCount();

    selectedFiles.forEach((file, index) => {
      const col = document.createElement("div");
      col.className = "col-6 col-sm-3";

      const card = document.createElement("div");
      card.className = "position-relative border rounded-3 overflow-hidden bg-light";
      card.style.height = "130px";

      const img = document.createElement("img");
      img.className = "w-100 h-100 object-fit-cover";
      img.alt = file.name;
      const reader = new FileReader();
      reader.onload = (e) => {
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);

      if (existingCount === 0 && index === 0) {
        const coverBadge = document.createElement("span");
        coverBadge.className = "badge text-bg-danger position-absolute top-0 start-0 m-1";
        coverBadge.textContent = "Cover";
        card.appendChild(coverBadge);
      }

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className =
        "btn btn-sm btn-dark position-absolute top-0 end-0 m-1 rounded-circle d-flex align-items-center justify-content-center";
      removeBtn.style.width = "24px";
      removeBtn.style.height = "24px";
      removeBtn.style.padding = "0";
      removeBtn.setAttribute("aria-label", "Remove image");
      removeBtn.innerHTML = "&times;";
      removeBtn.addEventListener("click", () => {
        selectedFiles.splice(index, 1);
        syncFileInput();
        clearError();
        renderPreviews();
      });

      card.appendChild(img);
      card.appendChild(removeBtn);
      col.appendChild(card);
      previewContainer.appendChild(col);
    });

    updateCountBadge();
  }

  fileInput.addEventListener("change", () => {
    clearError();
    const incoming = Array.from(fileInput.files || []);
    const existingCount = getRemainingExistingCount();
    const errors = [];

    for (const file of incoming) {
      if (!ALLOWED_TYPES.has(file.type)) {
        errors.push(`"${file.name}" is not a supported format (use JPG, JPEG, PNG, or WEBP).`);
        continue;
      }
      if (file.size > MAX_SIZE_BYTES) {
        errors.push(`"${file.name}" exceeds the 5 MB size limit.`);
        continue;
      }
      if (existingCount + selectedFiles.length >= MAX_IMAGES) {
        errors.push(`You can upload a maximum of ${MAX_IMAGES} images per property.`);
        break;
      }
      selectedFiles.push(file);
    }

    if (errors.length > 0) {
      showError(errors[0]);
    }

    syncFileInput();
    renderPreviews();
  });

  // Handle existing image removal toggles on Edit page (with branded confirmation modal)
  document.querySelectorAll(".existing-image-card").forEach((card) => {
    const checkbox = card.querySelector(".delete-image-checkbox");
    const toggleBtn = card.querySelector(".remove-existing-btn");
    const imgEl = card.querySelector("img");
    if (!checkbox || !toggleBtn) return;

    const applyRemovalState = (markRemoved) => {
      checkbox.checked = markRemoved;
      card.classList.toggle("opacity-50", markRemoved);
      toggleBtn.textContent = markRemoved ? "Undo" : "Remove";
      toggleBtn.classList.toggle("btn-outline-danger", !markRemoved);
      toggleBtn.classList.toggle("btn-secondary", markRemoved);

      const total = getRemainingExistingCount() + selectedFiles.length;
      if (total > MAX_IMAGES) {
        showError(`Maximum ${MAX_IMAGES} images allowed. Remove an image before adding more.`);
      }
      renderPreviews();
    };

    toggleBtn.addEventListener("click", () => {
      clearError();

      // Restoring an image (Undo) doesn't need a confirmation dialog
      if (checkbox.checked) {
        applyRemovalState(false);
        return;
      }

      if (typeof window.nestoraConfirm === "function") {
        window.nestoraConfirm({
          title: "Remove this photo?",
          description:
            "This photo will be removed from your property when you save changes. You can still undo before saving.",
          summaryTitle: "Property photo",
          summarySubtitle: "Will be deleted from storage after saving",
          imageUrl: imgEl ? imgEl.src : "",
          cancelLabel: "Keep Photo",
          confirmLabel: "Remove Photo",
          loadingLabel: "Removing...",
          onConfirm: async ({ close, showToast }) => {
            applyRemovalState(true);
            close();
            if (typeof showToast === "function") {
              showToast("Photo marked for removal. Click Save Changes to apply.", "success");
            }
          },
        });
      } else {
        applyRemovalState(true);
      }
    });
  });

  form.addEventListener("submit", (e) => {
    clearError();
    const total = getRemainingExistingCount() + selectedFiles.length;
    if (total < 1) {
      e.preventDefault();
      e.stopPropagation();
      showError("Please upload at least 1 property image (maximum 4).");
      return;
    }
    if (total > MAX_IMAGES) {
      e.preventDefault();
      e.stopPropagation();
      showError(`You can upload a maximum of ${MAX_IMAGES} images per property.`);
    }
  });

  updateCountBadge();
})();
