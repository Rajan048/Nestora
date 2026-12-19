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
})();
