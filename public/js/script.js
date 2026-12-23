(() => {
  'use strict';

  // Fetch all the forms we want to apply custom Bootstrap validation styles to
  const forms = document.querySelectorAll('.needs-validation');

  // Loop over them and prevent submission
  Array.from(forms).forEach((form) => {
    form.addEventListener("submit", (event) => {
      if (!form.checkValidity()) {
        event.preventDefault();
        event.stopPropagation();
      }

      form.classList.add("was-validated");
    }, false);
  });

  // Toggle password visibility for inputs with [data-toggle-password]
  document.querySelectorAll('[data-toggle-password]').forEach((toggleBtn) => {
    toggleBtn.addEventListener('click', () => {
      const targetId = toggleBtn.getAttribute('data-toggle-password');
      const passwordInput = document.getElementById(targetId);
      const icon = toggleBtn.querySelector('i');
      if (!passwordInput) return;

      const isHidden = passwordInput.type === 'password';
      passwordInput.type = isHidden ? 'text' : 'password';
      toggleBtn.setAttribute('aria-pressed', String(isHidden));
      toggleBtn.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password');

      if (icon) {
        icon.classList.toggle('fa-eye', !isHidden);
        icon.classList.toggle('fa-eye-slash', isHidden);
      }
    });
  });

  // Profile Dropdown Menu (click outside + Escape key)
  const profileBtn = document.getElementById('profileMenuBtn');
  const profileMenu = document.getElementById('profileDropdownMenu');
  const profileContainer = document.getElementById('profileDropdownContainer');

  if (profileBtn && profileMenu && profileContainer) {
    const closeMenu = () => {
      profileMenu.classList.remove('show');
      profileBtn.setAttribute('aria-expanded', 'false');
    };

    const toggleMenu = () => {
      const isOpen = profileMenu.classList.toggle('show');
      profileBtn.setAttribute('aria-expanded', String(isOpen));
      if (isOpen && window.bootstrap?.Collapse) {
        const navCollapse = document.getElementById('navbarNavAltMarkup');
        if (navCollapse?.classList.contains('show')) {
          window.bootstrap.Collapse.getOrCreateInstance(navCollapse).hide();
        }
      }
    };

    profileBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleMenu();
    });

    document.addEventListener('click', (e) => {
      if (!profileContainer.contains(e.target)) {
        closeMenu();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeMenu();
      }
    });
  }

  // Navbar Search Clear Button
  const searchInput = document.getElementById('navbarSearchInput');
  const searchClearBtn = document.getElementById('searchClearBtn');
  if (searchInput && searchClearBtn) {
    const syncClearBtn = () => {
      searchClearBtn.classList.toggle('is-visible', searchInput.value.trim().length > 0);
    };
    syncClearBtn();
    searchInput.addEventListener('input', syncClearBtn);
    searchClearBtn.addEventListener('click', () => {
      searchInput.value = '';
      syncClearBtn();
      searchInput.focus();
    });
  }

  // Dynamic Mode Switching (instant UI badge update + session-persisted redirect)
  document.querySelectorAll('[data-mode-switch-form]').forEach((form) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const targetMode = form.querySelector('input[name="mode"]')?.value === 'host' ? 'host' : 'guest';
      const navBadge = document.getElementById('navbarModeBadge');
      const dropBadge = document.getElementById('dropdownModeBadge');
      const submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;

      if (navBadge) {
        navBadge.textContent = targetMode === 'host' ? 'Host' : 'Guest';
        navBadge.className = `mode-pill ${targetMode === 'host' ? 'mode-pill-host' : 'mode-pill-guest'} d-none d-xl-inline-block`;
      }
      if (dropBadge) {
        dropBadge.textContent = targetMode === 'host' ? 'Host Mode' : 'Guest Mode';
        dropBadge.className = `mode-pill ${targetMode === 'host' ? 'mode-pill-host' : 'mode-pill-guest'}`;
      }

      try {
        const res = await fetch('/account/switch-mode', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            Accept: 'application/json',
          },
          body: new URLSearchParams({ mode: targetMode }).toString(),
        });
        const data = await res.json();
        window.location.href = data.redirectUrl || (targetMode === 'host' ? '/account/host-dashboard' : '/listings');
      } catch (_) {
        form.submit();
      }
    });
  });

  // Profile avatar upload / remove (Profile Settings page)
  const avatarFileInput = document.getElementById('avatarFileInput');
  const chooseAvatarBtn = document.getElementById('chooseAvatarBtn');
  const chooseAvatarBtnText = document.getElementById('chooseAvatarBtnText');
  const uploadAvatarBtn = document.getElementById('uploadAvatarBtn');
  const uploadAvatarSpinner = document.getElementById('uploadAvatarSpinner');
  const removeAvatarBtn = document.getElementById('removeAvatarBtn');
  const cancelAvatarSelectionBtn = document.getElementById('cancelAvatarSelectionBtn');
  const avatarPreview = document.getElementById('profileAvatarPreview');
  const avatarFallback = document.getElementById('profileAvatarFallback');
  const avatarFeedback = document.getElementById('avatarUploadFeedback');
  const avatarProgressWrap = document.getElementById('avatarProgressWrap');
  const avatarProgressBar = document.getElementById('avatarProgressBar');
  const avatarProgressPercent = document.getElementById('avatarProgressPercent');
  const avatarProgressLabel = document.getElementById('avatarProgressLabel');
  const avatarSelectedMeta = document.getElementById('avatarSelectedMeta');
  const avatarSelectedName = document.getElementById('avatarSelectedName');
  const avatarSelectedSize = document.getElementById('avatarSelectedSize');

  if (avatarFileInput && chooseAvatarBtn && uploadAvatarBtn && avatarPreview) {
    const MAX_AVATAR_SIZE = 5 * 1024 * 1024;
    const ALLOWED_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
    let selectedFile = null;
    let previewObjectUrl = null;
    let isUploading = false;
    const originalAvatarSrc = avatarPreview.getAttribute('src') || '';

    const formatBytes = (bytes) => {
      if (!bytes && bytes !== 0) return '';
      if (bytes < 1024) return `${bytes} B`;
      if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
      return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    };

    const showFeedback = (message, type = 'info') => {
      if (!avatarFeedback) return;
      avatarFeedback.className = `small mt-3 alert alert-${type} py-2 px-3 mb-0`;
      avatarFeedback.textContent = message;
      avatarFeedback.classList.remove('d-none');
    };

    const clearFeedback = () => {
      if (!avatarFeedback) return;
      avatarFeedback.className = 'small mt-3 d-none';
      avatarFeedback.textContent = '';
    };

    const setProgress = (percent, label = 'Uploading...') => {
      if (!avatarProgressWrap || !avatarProgressBar || !avatarProgressPercent) return;
      avatarProgressWrap.classList.remove('d-none');
      avatarProgressBar.style.width = `${percent}%`;
      avatarProgressBar.setAttribute('aria-valuenow', String(percent));
      avatarProgressPercent.textContent = `${Math.round(percent)}%`;
      if (avatarProgressLabel) avatarProgressLabel.textContent = label;
    };

    const hideProgress = () => {
      if (!avatarProgressWrap || !avatarProgressBar || !avatarProgressPercent) return;
      avatarProgressWrap.classList.add('d-none');
      avatarProgressBar.style.width = '0%';
      avatarProgressPercent.textContent = '0%';
      if (avatarProgressLabel) avatarProgressLabel.textContent = 'Uploading...';
    };

    const setAvatarEverywhere = (url) => {
      const hasUrl = Boolean(url);

      // Profile page preview
      if (hasUrl) {
        avatarPreview.src = url;
        avatarPreview.classList.remove('d-none');
        if (avatarFallback) avatarFallback.classList.add('d-none');
      } else {
        avatarPreview.removeAttribute('src');
        avatarPreview.classList.add('d-none');
        if (avatarFallback) avatarFallback.classList.remove('d-none');
      }

      // Navbar trigger
      const navImg = document.getElementById('navbarAvatarImg');
      const navIcon = document.getElementById('navbarAvatarIcon');
      if (navImg && navIcon) {
        if (hasUrl) {
          navImg.src = url;
          navImg.classList.remove('d-none');
          navIcon.classList.add('d-none');
        } else {
          navImg.removeAttribute('src');
          navImg.classList.add('d-none');
          navIcon.classList.remove('d-none');
        }
      }

      // Dropdown avatar
      const dropImg = document.getElementById('dropdownAvatarImg');
      const dropFallback = document.getElementById('dropdownAvatarFallback');
      if (dropImg && dropFallback) {
        if (hasUrl) {
          dropImg.src = url;
          dropImg.classList.remove('d-none');
          dropFallback.classList.add('d-none');
        } else {
          dropImg.removeAttribute('src');
          dropImg.classList.add('d-none');
          dropFallback.classList.remove('d-none');
        }
      }

      // Refresh lucide icons (for showing the icon after removal)
      if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons();
      }
    };

    const setUploadingState = (uploading) => {
      isUploading = uploading;
      chooseAvatarBtn.disabled = uploading;
      uploadAvatarBtn.disabled = uploading || !selectedFile;
      if (removeAvatarBtn) removeAvatarBtn.disabled = uploading;
      if (cancelAvatarSelectionBtn) cancelAvatarSelectionBtn.disabled = uploading;
      avatarFileInput.disabled = uploading;
      if (uploadAvatarSpinner) uploadAvatarSpinner.classList.toggle('d-none', !uploading);
      uploadAvatarBtn.querySelector('span:not(.spinner-border)')?.classList?.add?.('d-none'); // no-op safety
      // Keep button label stable
      const labelNode = Array.from(uploadAvatarBtn.childNodes).find(n => n.nodeType === Node.TEXT_NODE && n.textContent.trim());
      if (labelNode) labelNode.textContent = uploading ? ' Uploading...' : ' Upload Photo';
      else {
        // fallback: ensure text exists
        if (!uploading && !uploadAvatarBtn.textContent.includes('Upload Photo')) {
          uploadAvatarBtn.append(document.createTextNode(' Upload Photo'));
        }
      }
    };

    const resetSelection = ({ restorePreview = true } = {}) => {
      if (previewObjectUrl) {
        URL.revokeObjectURL(previewObjectUrl);
        previewObjectUrl = null;
      }
      selectedFile = null;
      avatarFileInput.value = '';
      if (avatarSelectedMeta) avatarSelectedMeta.classList.add('d-none');
      uploadAvatarBtn.disabled = true;
      hideProgress();

      if (restorePreview) {
        if (originalAvatarSrc) {
          setAvatarEverywhere(originalAvatarSrc);
        } else {
          setAvatarEverywhere('');
        }
      }
    };

    const validateFile = (file) => {
      if (!file) return 'Please choose an image to upload.';
      const type = (file.type || '').toLowerCase();
      const name = (file.name || '').toLowerCase();
      const extOk = /\.(jpg|jpeg|png|webp)$/.test(name);
      if (!ALLOWED_TYPES.has(type) && !extOk) {
        return 'Only JPG, JPEG, PNG, and WEBP images are allowed.';
      }
      if (file.size > MAX_AVATAR_SIZE) {
        return 'Profile picture must be 5 MB or smaller.';
      }
      return null;
    };

    chooseAvatarBtn.addEventListener('click', () => {
      if (isUploading) return;
      avatarFileInput.click();
    });

    avatarFileInput.addEventListener('change', () => {
      clearFeedback();
      const file = avatarFileInput.files && avatarFileInput.files[0];
      if (!file) {
        resetSelection({ restorePreview: true });
        return;
      }

      const errMsg = validateFile(file);
      if (errMsg) {
        resetSelection({ restorePreview: true });
        showFeedback(errMsg, 'danger');
        return;
      }

      selectedFile = file;
      if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
      previewObjectUrl = URL.createObjectURL(file);
      // Show local preview immediately (before upload)
      avatarPreview.src = previewObjectUrl;
      avatarPreview.classList.remove('d-none');
      if (avatarFallback) avatarFallback.classList.add('d-none');

      if (avatarSelectedName) avatarSelectedName.textContent = file.name;
      if (avatarSelectedSize) avatarSelectedSize.textContent = formatBytes(file.size);
      if (avatarSelectedMeta) avatarSelectedMeta.classList.remove('d-none');
      uploadAvatarBtn.disabled = false;
      showFeedback('Preview ready. Click "Upload Photo" to save your new profile picture.', 'info');
    });

    cancelAvatarSelectionBtn?.addEventListener('click', () => {
      if (isUploading) return;
      clearFeedback();
      resetSelection({ restorePreview: true });
    });

    uploadAvatarBtn.addEventListener('click', async () => {
      if (isUploading) return;
      clearFeedback();

      const errMsg = validateFile(selectedFile);
      if (errMsg) {
        showFeedback(errMsg, 'danger');
        return;
      }

      const formData = new FormData();
      formData.append('avatar', selectedFile);

      setUploadingState(true);
      setProgress(5, 'Preparing upload...');

      try {
        const result = await new Promise((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('POST', '/account/profile/avatar');
          xhr.setRequestHeader('Accept', 'application/json');

          xhr.upload.addEventListener('progress', (e) => {
            if (!e.lengthComputable) return;
            const percent = Math.max(5, Math.min(95, (e.loaded / e.total) * 100));
            setProgress(percent, 'Uploading photo...');
          });

          xhr.addEventListener('load', () => {
            let data = null;
            try {
              data = JSON.parse(xhr.responseText || '{}');
            } catch (_) {
              data = { ok: false, message: 'Unexpected server response. Please try again.' };
            }
            if (xhr.status >= 200 && xhr.status < 300 && data.ok) {
              resolve(data);
            } else {
              const error = new Error(data.message || 'Upload failed. Please try again.');
              error.status = xhr.status;
              reject(error);
            }
          });

          xhr.addEventListener('error', () => reject(new Error('Network error during upload. Please try again.')));
          xhr.addEventListener('abort', () => reject(new Error('Upload was cancelled.')));

          xhr.send(formData);
          setProgress(10, 'Uploading photo...');
        });

        setProgress(100, 'Upload complete');
        const newUrl = result.avatar || '';
        setAvatarEverywhere(newUrl);

        // Update "original" so cancel/reset after success keeps new avatar
        if (newUrl) {
          avatarPreview.setAttribute('src', newUrl);
        }

        // Update button labels / visibility
        if (chooseAvatarBtnText) chooseAvatarBtnText.textContent = newUrl ? 'Change Photo' : 'Choose Image';
        if (removeAvatarBtn) removeAvatarBtn.classList.toggle('d-none', !newUrl);

        // Clear selection but keep the newly uploaded avatar shown
        selectedFile = null;
        if (previewObjectUrl) {
          URL.revokeObjectURL(previewObjectUrl);
          previewObjectUrl = null;
        }
        avatarFileInput.value = '';
        if (avatarSelectedMeta) avatarSelectedMeta.classList.add('d-none');

        showFeedback(result.message || 'Profile picture updated successfully.', 'success');
      } catch (err) {
        console.error('Avatar upload failed:', err);
        showFeedback(err.message || 'Could not upload profile picture. Please try again.', 'danger');
        // Restore previous avatar preview
        if (originalAvatarSrc) {
          setAvatarEverywhere(originalAvatarSrc);
        } else {
          // if no original avatar existed, keep selected preview so user can retry? better keep preview
          // but ensure UI state still makes sense
          if (selectedFile && previewObjectUrl) {
            avatarPreview.src = previewObjectUrl;
            avatarPreview.classList.remove('d-none');
            if (avatarFallback) avatarFallback.classList.add('d-none');
          } else {
            setAvatarEverywhere('');
          }
        }
      } finally {
        setUploadingState(false);
        hideProgress();
        uploadAvatarBtn.disabled = !selectedFile;
      }
    });

    const performAvatarRemoval = async () => {
      clearFeedback();
      setUploadingState(true);
      setProgress(15, 'Removing photo...');

      try {
        const res = await fetch('/account/profile/avatar', {
          method: 'DELETE',
          headers: { Accept: 'application/json' },
        });
        const data = await res.json().catch(() => ({ ok: false, message: 'Unexpected server response.' }));
        if (!res.ok || !data.ok) {
          throw new Error(data.message || 'Could not remove profile picture.');
        }

        setProgress(100, 'Removed');
        setAvatarEverywhere('');
        if (chooseAvatarBtnText) chooseAvatarBtnText.textContent = 'Choose Image';
        removeAvatarBtn.classList.add('d-none');
        resetSelection({ restorePreview: false });
        avatarPreview.removeAttribute('src');
        avatarPreview.classList.add('d-none');
        if (avatarFallback) avatarFallback.classList.remove('d-none');
        // Update original state so future cancels don't restore deleted avatar
        avatarPreview.dataset.avatarRemoved = 'true';
        avatarPreview.setAttribute('src', '');
        showFeedback(data.message || 'Profile picture removed.', 'success');
        return data;
      } catch (err) {
        console.error('Avatar remove failed:', err);
        showFeedback(err.message || 'Could not remove profile picture. Please try again.', 'danger');
        throw err;
      } finally {
        setUploadingState(false);
        hideProgress();
        uploadAvatarBtn.disabled = !selectedFile;
      }
    };

    removeAvatarBtn?.addEventListener('click', () => {
      if (isUploading) return;
      if (typeof window.nestoraConfirm !== 'function') {
        // Fallback (should not happen): keep no-op safety
        if (window.confirm('Remove your profile picture?')) {
          performAvatarRemoval().catch(() => {});
        }
        return;
      }

      window.nestoraConfirm({
        title: 'Remove Profile Picture?',
        description: 'Are you sure you want to remove your profile picture? Your default avatar will be displayed instead.',
        cancelLabel: 'Cancel',
        confirmLabel: 'Remove Photo',
        loadingLabel: 'Removing...',
        onConfirm: async ({ close, showToast }) => {
          try {
            const data = await performAvatarRemoval();
            close();
            if (typeof showToast === 'function') {
              showToast((data && data.message) || 'Profile picture removed.', 'success');
            }
          } catch (err) {
            // performAvatarRemoval already shows inline feedback and preserves avatar
            throw err;
          }
        },
      });
    });
  }
})();
