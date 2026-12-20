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

      <div role="button" aria-label="Toggle navigation" class="nav-menu" @click="isMenuOpen = !isMenuOpen">
        <AppIcon v-if="!isMenuOpen" name="bars" class="fa-bars custom-icons" />
        <AppIcon v-else name="xmark" class="fa-xmark custom-icons" />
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
  </section>
</template>

<script>
import { PAGE_KEYS, ROUTES, PAGE_NAMES } from "@/constants";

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

.collapsed-nav-bar {
  display: flex;
  flex-direction: column;
  align-items: center;
  border-top: 1px solid var(--color-border);
  background-color: var(--color-surface);
}

.nav-bar-home {
  font-size: 1.375rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  text-decoration: none;
  color: var(--color-text-primary);
  transition: color 0.2s ease;
}

.nav-bar-home:hover {
  color: var(--color-primary);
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

.expanded-nav-bar-item:hover {
  color: var(--color-text-primary);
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

.expanded-nav-bar-item.nav-cta:hover {
  color: var(--color-background);
  background-color: var(--color-primary);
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

.nav-menu {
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

  .collapsed-nav-bar-item:hover {
    background-color: var(--color-surface-hover);
    color: var(--color-text-primary);
  }

  .collapsed-nav-bar-item p.selected {
    color: var(--color-primary);
    border-left: 2px solid var(--color-primary);
  }

  .nav-menu {
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    padding: 0.5rem;
    border: 1px solid var(--color-border-hover);
    background-color: var(--color-surface);
    width: 2rem;
    height: 2rem;
    transition: border-color 0.2s ease;
  }

  .nav-menu:hover {
    border-color: var(--color-primary);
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

  .expanded-nav-bar {
    padding: 0.85rem var(--gap-md);
  }
}
</style>
