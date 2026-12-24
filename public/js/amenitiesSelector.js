(() => {
  const cards = document.querySelectorAll(".amenity-checkbox-card");
  if (!cards.length) return;

  const counter = document.querySelector(".amenity-selected-count");

  const syncUI = () => {
    let selected = 0;
    cards.forEach((card) => {
      const input = card.querySelector(".amenity-checkbox-input");
      if (!input) return;
      card.classList.toggle("active", input.checked);
      if (input.checked) selected += 1;
    });
    if (counter) {
      counter.textContent = `${selected} selected`;
    }
  };

  cards.forEach((card) => {
    const input = card.querySelector(".amenity-checkbox-input");
    if (input) {
      input.addEventListener("change", syncUI);
    }
  });

  syncUI();
})();
