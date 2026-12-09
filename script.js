const currentYear = document.querySelector("#current-year");

if (currentYear) {
  currentYear.textContent = String(new Date().getFullYear());
}

const menuButton = document.querySelector(".menu-toggle");
const navigation = document.querySelector(".main-nav");
const header = navigation?.closest(".site-header");

if (menuButton && navigation && header && menuButton.nextElementSibling === navigation &&
    menuButton.getAttribute("aria-controls") === navigation.id) {
  const label = menuButton.querySelector(".sr-only");
  const mobileViewport = window.matchMedia("(max-width: 760px)");

  function setMenuOpen(open) {
    menuButton.setAttribute("aria-expanded", String(open));
    if (label) {
      label.textContent = open ? "Navigation schliessen" : "Navigation öffnen";
    }
    document.body.classList.toggle("menu-open", open);
  }

  const menuIsOpen = () => menuButton.getAttribute("aria-expanded") === "true";
  setMenuOpen(false);

  menuButton.addEventListener("click", () => {
    if (mobileViewport.matches) {
      setMenuOpen(!menuIsOpen());
    }
  });

  navigation.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", (event) => {
      if (!menuIsOpen() || event.defaultPrevented ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      setMenuOpen(false);
      const href = link.getAttribute("href");
      if (href?.startsWith("#")) {
        document.getElementById(href.slice(1))?.focus({ preventScroll: true });
      }
    });
  });

  function closeOnOutsideInteraction(event) {
    if (
      menuIsOpen() &&
      !menuButton.contains(event.target) &&
      !navigation.contains(event.target)
    ) {
      setMenuOpen(false);
    }
  }

  document.addEventListener("click", closeOnOutsideInteraction);
  document.addEventListener("focusin", closeOnOutsideInteraction);

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !event.defaultPrevented && menuIsOpen()) {
      event.preventDefault();
      setMenuOpen(false);
      menuButton.focus();
    }
  });

  header.classList.add("menu-ready");

  mobileViewport.addEventListener("change", () => {
    const toggleHadFocus = document.activeElement === menuButton;
    const navigationHadFocus = navigation.contains(document.activeElement);
    setMenuOpen(false);
    if (mobileViewport.matches && navigationHadFocus) {
      menuButton.focus();
    } else if (!mobileViewport.matches && toggleHadFocus) {
      navigation.querySelector("a[href]")?.focus();
    }
  });
}
