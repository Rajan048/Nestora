(() => {
  const btn = document.getElementById("useCurrentLocationBtn");
  const statusEl = document.getElementById("locationStatus");
  const labelEl = document.getElementById("useCurrentLocationLabel");
  const spinnerEl = document.getElementById("useCurrentLocationSpinner");

  if (!btn) return;

  function showStatus(message, type = "info") {
    if (!statusEl) return;
    statusEl.className = `alert alert-${type} py-2 px-3 small mt-2 mb-0`;
    statusEl.textContent = message;
    statusEl.classList.remove("d-none");
  }

  function setLoading(loading) {
    btn.disabled = loading;
    if (spinnerEl) spinnerEl.classList.toggle("d-none", !loading);
    if (labelEl) {
      labelEl.textContent = loading
        ? "Detecting location..."
        : "Use My Current Location";
    }
  }

  btn.addEventListener("click", () => {
    if (!navigator.geolocation) {
      showStatus(
        "Geolocation is not supported by your browser. Please search your address manually.",
        "danger"
      );
      return;
    }

    setLoading(true);
    showStatus("Requesting your current location...", "info");

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;

        try {
          if (typeof window.setSelectedLocation === "function") {
            await window.setSelectedLocation(latitude, longitude, 15, true);
          }
          showStatus(
            "Current location detected! You can drag the marker or search manually to fine-tune.",
            "success"
          );
        } catch (err) {
          showStatus(
            "Location coordinates detected, but we couldn't fetch the street address automatically. You can type it manually.",
            "warning"
          );
        } finally {
          setLoading(false);
        }
      },
      (error) => {
        setLoading(false);
        let msg = "Unable to detect your current location.";
        if (error.code === error.PERMISSION_DENIED) {
          msg =
            "Location permission denied. Please allow location access in your browser or search manually.";
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          msg =
            "Location information is currently unavailable. Please search your address manually.";
        } else if (error.code === error.TIMEOUT) {
          msg = "Location request timed out. Please try again or search manually.";
        }
        showStatus(msg, "danger");
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0,
      }
    );
  });
})();
