<template>
  <section class="navbar-container">
    <div class="expanded-nav-bar">
      <RouterLink class="nav-bar-home" :to="ROUTES.HOME.path">Imad Saddik</RouterLink>

      <nav class="nav-links" aria-label="Main navigation">
        <RouterLink
          v-for="item in navigationBarItems"
          :key="item.key"
          class="expanded-nav-bar-item"
          :class="{
            selected: item.key === visitedPage,
            'nav-cta': item.key === PAGE_KEYS.HIRE_ME,
          }"
          :to="item.path"
        >
          {{ item.name }}
        </RouterLink>
      </nav>

      <div class="mobile-nav-actions">
        <button
          v-if="hasTocSections"
          type="button"
          class="nav-toc-button"
          :class="{ active: isTocOpen }"
          :aria-expanded="isTocOpen"
          aria-controls="navbar-toc-panel"
          aria-label="Toggle table of contents"
          @click="toggleTocMenu"
        >
          <AppIcon name="book-open" class="nav-toc-icon custom-icons" />
          <span class="nav-toc-label">Sections</span>
          <AppIcon name="chevron-down" class="nav-toc-chevron" :class="{ open: isTocOpen }" />
        </button>

        <button
          type="button"
          aria-label="Toggle navigation"
          :aria-expanded="isMenuOpen"
          class="nav-menu"
          :class="{ active: isMenuOpen }"
          @click="toggleNavMenu"
        >
          <AppIcon v-if="!isMenuOpen" name="bars" class="fa-bars custom-icons" />
          <AppIcon v-else name="xmark" class="fa-xmark custom-icons" />
        </button>
      </div>
    </div>

    <div v-if="isMenuOpen" class="collapsed-nav-bar">
      <RouterLink
        v-for="item in navigationBarItems"
        :key="item.key"
        class="collapsed-nav-bar-item"
        :to="item.path"
        @click="isMenuOpen = false"
      >
        <p :class="{ selected: item.key === visitedPage }">
          {{ item.name }}
        </p>
      </RouterLink>
    </div>

    <nav v-if="isTocOpen && hasTocSections" id="navbar-toc-panel" class="navbar-toc-panel" aria-label="On this page">
      <ul class="navbar-toc-list">
        <li
          v-for="section in tocSections"
          :key="section.id"
          class="navbar-toc-item"
          :class="{ active: shouldActivateTocSection(section.y) }"
        >
          <a
            :href="`#${section.id}`"
            class="navbar-toc-link"
            :class="[`level-${section.level}`, { active: shouldActivateTocSection(section.y) }]"
            @click.prevent="handleTocLinkClick(section.id)"
            >{{ section.text }}</a
          >
        </li>
      </ul>
    </nav>
  </section>

  <div v-if="hasOpenPanel" class="navbar-backdrop" aria-hidden="true" @click="closePanels"></div>
</template>

<script>
import { PAGE_KEYS, ROUTES, PAGE_NAMES } from "@/constants";
import { tocSections, tocSelectHandler, shouldActivateTocSection } from "@/composables/useTableOfContents";

export default {
  name: "NavBar",
  props: {
    visitedPage: {
      type: String,
      required: false,
      default: "",
    },
  },
  data() {
    return {
      isMenuOpen: false,
      isTocOpen: false,
      previousBodyOverflowY: "",
      navigationBarItems: [
        { name: PAGE_NAMES[PAGE_KEYS.BLOGS], path: ROUTES.BLOGS_HUB.path, key: PAGE_KEYS.BLOGS },
        { name: PAGE_NAMES[PAGE_KEYS.COURSES], path: ROUTES.COURSES_HUB.path, key: PAGE_KEYS.COURSES },
        { name: PAGE_NAMES[PAGE_KEYS.ASTRONOMY], path: ROUTES.ASTRONOMY_HUB.path, key: PAGE_KEYS.ASTRONOMY },
        { name: PAGE_NAMES[PAGE_KEYS.ABOUT_ME], path: ROUTES.ABOUT_ME.path, key: PAGE_KEYS.ABOUT_ME },
        { name: PAGE_NAMES[PAGE_KEYS.HIRE_ME], path: ROUTES.HIRE_ME.path, key: PAGE_KEYS.HIRE_ME },
      ],

      PAGE_KEYS,
      ROUTES,
    };
  },
  computed: {
    tocSections() {
      return tocSections.value;
    },
    hasTocSections() {
      return this.tocSections.length > 0;
    },
    hasOpenPanel() {
      return this.isMenuOpen || (this.isTocOpen && this.hasTocSections);
    },
  },
  watch: {
    hasTocSections(hasSections) {
      if (!hasSections) {
        this.isTocOpen = false;
      }
    },
    hasOpenPanel(isOpen) {
      this.setBodyScrollLock(isOpen);
    },
  },
  mounted() {
    window.addEventListener("keydown", this.handleKeydown);
  },
  beforeUnmount() {
    window.removeEventListener("keydown", this.handleKeydown);
    this.setBodyScrollLock(false);
  },
  methods: {
    toggleNavMenu() {
      this.isMenuOpen = !this.isMenuOpen;
      if (this.isMenuOpen) {
        this.isTocOpen = false;
      }
    },
    toggleTocMenu() {
      this.isTocOpen = !this.isTocOpen;
      if (this.isTocOpen) {
        this.isMenuOpen = false;
      }
    },
    handleTocLinkClick(sectionId) {
      this.isTocOpen = false;
      if (tocSelectHandler.value) {
        tocSelectHandler.value(sectionId);
      }
    },
    closePanels() {
      this.isMenuOpen = false;
      this.isTocOpen = false;
    },
    handleKeydown(event) {
      if (event.key === "Escape") {
        this.closePanels();
      }
    },
    setBodyScrollLock(locked) {
      if (locked) {
        this.previousBodyOverflowY = document.body.style.overflowY;
        document.body.style.overflowY = "hidden";
      } else {
        document.body.style.overflowY = this.previousBodyOverflowY;
      }
    },
    shouldActivateTocSection,
  },
};
</script>

<style scoped>
.navbar-container {
  position: sticky;
  top: 0;
  z-index: 100;
  width: 100%;
  background-color: var(--color-navbar-background);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--color-border);
}

.expanded-nav-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  max-width: var(--content-max-width);
  margin: 0 auto;
  padding: var(--gap-sm) var(--gap-xl);
}

.nav-links {
  display: flex;
  align-items: center;
  gap: var(--gap-lg);
}

.nav-bar-home {
  font-size: 1.375rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  text-decoration: none;
  color: var(--color-text-primary);
  white-space: nowrap;
  transition: color 0.2s ease;
}

@media (hover: hover) {
  .nav-bar-home:hover {
    color: var(--color-primary);
  }
}

.expanded-nav-bar-item {
  text-decoration: none;
  color: var(--color-text-secondary);
  font-size: var(--font-size-extra-small);
  font-weight: 500;
  padding: 0.45rem 0;
  border-bottom: 2px solid transparent;
  transition:
    color 0.2s ease,
    border-color 0.2s ease,
    background-color 0.2s ease;
}

@media (hover: hover) {
  .expanded-nav-bar-item:hover {
    color: var(--color-text-primary);
  }
}

.expanded-nav-bar-item.selected {
  color: var(--color-primary);
  border-bottom-color: var(--color-primary);
}

.expanded-nav-bar-item.nav-cta {
  color: var(--color-primary);
  border: 1px solid var(--color-primary);
  padding: 0.45rem 1rem;
}

@media (hover: hover) {
  .expanded-nav-bar-item.nav-cta:hover {
    color: var(--color-background);
    background-color: var(--color-primary);
  }
}

.expanded-nav-bar-item.nav-cta.selected {
  color: var(--color-background);
  background-color: var(--color-primary);
  border-color: var(--color-primary);
}

.collapsed-nav-bar-item {
  display: none;
}

.selected {
  color: var(--color-primary);
}

.mobile-nav-actions,
.collapsed-nav-bar,
.navbar-toc-panel,
.navbar-backdrop {
  display: none;
}

.custom-icons {
  color: var(--color-text-primary);
  font-size: 1.25rem;
}

@media screen and (max-width: 1100px) {
  .nav-links {
    display: none;
  }

  .expanded-nav-bar-item {
    display: none;
  }

  .collapsed-nav-bar-item {
    display: block;
    width: 100%;
    text-decoration: none;
    font-size: var(--font-size-small);
    color: var(--color-text-secondary);
    border-bottom: 1px solid var(--color-border);
    transition:
      background-color 0.2s ease,
      color 0.2s ease;
  }

  .collapsed-nav-bar-item:last-child {
    border-bottom: none;
  }

  .collapsed-nav-bar-item p {
    margin: 0;
    padding: var(--gap-sm) var(--gap-lg);
  }

  @media (hover: hover) {
    .collapsed-nav-bar-item:hover {
      background-color: var(--color-surface-hover);
      color: var(--color-text-primary);
    }
  }

  .collapsed-nav-bar-item p.selected {
    color: var(--color-primary);
    border-left: 2px solid var(--color-primary);
  }

  .mobile-nav-actions {
    display: flex;
    align-items: center;
    gap: var(--gap-xs);
  }

  .nav-menu,
  .nav-toc-button {
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    box-sizing: border-box;
    border: 1px solid var(--color-border-hover);
    background-color: var(--color-surface);
    color: var(--color-text-primary);
    font-family: var(--font-family-sans);
    height: 2.75rem;
    transition:
      border-color 0.2s ease,
      background-color 0.2s ease;
  }

  .nav-menu {
    width: 2.75rem;
    padding: 0;
  }

  .nav-toc-button {
    gap: 0.45rem;
    padding: 0 0.8rem;
    white-space: nowrap;
  }

  .nav-toc-icon {
    display: none;
  }

  .nav-toc-label {
    font-size: 0.75rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--color-text-primary);
  }

  .nav-toc-chevron {
    font-size: 0.75rem;
    color: var(--color-text-secondary);
    transition: transform 0.2s ease;
  }

  .nav-toc-chevron.open {
    transform: rotate(180deg);
  }

  .nav-menu.active,
  .nav-toc-button.active {
    border-color: var(--color-primary);
  }

  @media (hover: hover) {
    .nav-menu:hover,
    .nav-toc-button:hover {
      border-color: var(--color-primary);
    }
  }

  .collapsed-nav-bar,
  .navbar-toc-panel {
    position: absolute;
    top: 100%;
    left: 0;
    right: 0;
    max-height: 65vh;
    max-height: 65dvh;
    overflow-y: auto;
    overscroll-behavior: contain;
    background-color: var(--color-surface);
    border-top: 1px solid var(--color-border);
    border-bottom: 1px solid var(--color-border-hover);
    box-shadow: 0 16px 32px rgba(0, 0, 0, 0.55);
  }

  .collapsed-nav-bar {
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  .navbar-toc-panel {
    --toc-indent-unit: 1rem;

    display: block;
    padding: var(--gap-md) var(--gap-lg);
  }

  .navbar-backdrop {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 99;
    background-color: var(--color-background-overlay);
  }

  .navbar-toc-list {
    margin: 0;
    padding: 0;
  }

  .navbar-toc-item {
    position: relative;
    list-style: none;
    margin: 0;
    line-height: 1.45;
  }

  .navbar-toc-item::before {
    content: "";
    position: absolute;
    top: 0;
    left: 0;
    width: 2px;
    height: 100%;
    background-color: var(--color-border);
  }

  .navbar-toc-item.active::before {
    background-color: var(--color-primary);
  }

  .navbar-toc-link {
    display: block;
    padding: 0.45rem 0;
    font-size: var(--font-size-extra-small);
    color: var(--color-text-muted);
    transition: color 0.2s ease;
  }

  @media (hover: hover) {
    .navbar-toc-link:hover {
      color: var(--color-text-primary);
    }
  }

  .navbar-toc-link.level-2 {
    font-weight: 500;
    color: var(--color-text-secondary);
    padding-left: calc(1 * var(--toc-indent-unit));
  }

  .navbar-toc-link.level-3 {
    padding-left: calc(2 * var(--toc-indent-unit));
  }

  .navbar-toc-link.level-4 {
    padding-left: calc(3 * var(--toc-indent-unit));
  }

  .navbar-toc-link.active,
  .navbar-toc-link.level-2.active {
    color: var(--color-primary);
    font-weight: 600;
  }

  .nav-bar-home {
    font-size: 1.25rem;
  }

  .expanded-nav-bar {
    padding: var(--gap-sm) var(--gap-lg);
  }
}

@media screen and (max-width: 768px) {
  .collapsed-nav-bar-item p {
    padding: var(--gap-sm) var(--gap-md);
  }

  .navbar-toc-panel {
    padding: var(--gap-md);
  }

  .expanded-nav-bar {
    padding: 0.85rem var(--gap-md);
  }
}

@media screen and (max-width: 359px) {
  .nav-toc-button {
    width: 2.75rem;
    padding: 0;
  }

  .nav-toc-icon {
    display: inline-block;
  }

  .nav-toc-label,
  .nav-toc-chevron {
    display: none;
  }
}
</style>
