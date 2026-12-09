const currentYear = document.querySelector("#current-year");

if (currentYear) {
  currentYear.textContent = String(new Date().getFullYear());
}

const menuButton = document.querySelector(".menu-toggle");
const navigation = document.querySelector(".main-nav");

if (menuButton && navigation) {
  const label = menuButton.querySelector(".sr-only");

  function setMenuOpen(open) {
    menuButton.setAttribute("aria-expanded", String(open));
    if (label) {
      label.textContent = open ? "Navigation schliessen" : "Navigation öffnen";
    }
    navigation.classList.toggle("is-open", open);
    document.body.classList.toggle("menu-open", open);
  }

  menuButton.addEventListener("click", () => {
    setMenuOpen(menuButton.getAttribute("aria-expanded") !== "true");
  });

  navigation.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => setMenuOpen(false));
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 760) {
      setMenuOpen(false);
    }
  });
}
