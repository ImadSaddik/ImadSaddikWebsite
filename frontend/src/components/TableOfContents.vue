<template>
  <aside v-if="sections.length > 0" class="toc-desktop" aria-label="Table of contents">
    <div class="toc-content-wrapper">
      <p class="toc-title">On this page</p>
      <ul ref="desktopTocList" class="toc-list">
        <li
          v-for="value in sections"
          :key="value.id"
          class="toc-item"
          :class="{ active: shouldActivateSection(value.y) }"
        >
          <a
            :href="`#${value.id}`"
            class="toc-link"
            :class="[`level-${value.level}`, { active: shouldActivateSection(value.y) }]"
            @click.prevent="handleSectionClick(value.id)"
            >{{ value.text }}</a
          >
        </li>
      </ul>
    </div>
  </aside>
</template>

<script>
// Third-party libraries
import { useThrottleFn } from "@vueuse/core";

// Constants
import { THROTTLE_WAIT_TIME_MILLISECONDS, SCROLL_OFFSET_PIXELS } from "@/constants";

// Composables
import {
  registerTableOfContents,
  updateTableOfContentsSections,
  clearTableOfContents,
  shouldActivateTocSection,
} from "@/composables/useTableOfContents";

export default {
  name: "TableOfContents",
  data() {
    return {
      activeSectionId: null,
      sections: [],
      throttledScrollHandler: null,
    };
  },
  mounted() {
    this.$nextTick(() => {
      this.collectSections();
      registerTableOfContents({
        sections: this.sections,
        selectHandler: (sectionId) => this.handleSectionClick(sectionId),
      });
      this.checkIfURLContainsHash();

      this.throttledScrollHandler = useThrottleFn(
        this.handleScrollEvent,
        THROTTLE_WAIT_TIME_MILLISECONDS,
        true /* trailing */,
        true /* leading */
      );
      window.addEventListener("scroll", this.throttledScrollHandler);
      window.addEventListener("resize", this.handleResize);
    });
  },
  beforeUnmount() {
    if (this.throttledScrollHandler) {
      window.removeEventListener("scroll", this.throttledScrollHandler);
    }
    window.removeEventListener("resize", this.handleResize);
    clearTableOfContents();
  },
  methods: {
    collectSections() {
      const selectors = [
        "h2[id][data-table-of-contents]",
        "h3[id][data-table-of-contents]",
        "h4[id][data-table-of-contents]",
      ];
      const headersNodeList = document.querySelectorAll(selectors.join(", "));

      this.sections = Array.from(headersNodeList).map((headerNode) => {
        const y = this.computeAbsoluteYPosition(headerNode);
        return {
          id: headerNode.id,
          text: headerNode.textContent.trim(),
          level: parseInt(headerNode.tagName.charAt(1)),
          y: parseInt(y, 10),
        };
      });
      updateTableOfContentsSections(this.sections);
    },
    checkIfURLContainsHash() {
      const hash = window.location.hash;
      if (hash) {
        const sectionIdWithoutHash = hash.substring(1);
        this.handleSectionClick(sectionIdWithoutHash);
      }
    },
    handleSectionClick(sectionId) {
      const sectionElement = document.getElementById(sectionId);
      if (!sectionElement) return;

      const y = this.computeAbsoluteYPosition(sectionElement);
      window.scrollTo({
        top: y - SCROLL_OFFSET_PIXELS,
        behavior: "smooth",
      });

      this.activeSectionId = sectionId;
      history.replaceState(null, "", `#${sectionId}`);

      this.scrollToActiveLink();
    },
    computeAbsoluteYPosition(element) {
      const rect = element.getBoundingClientRect();
      return rect.top + window.scrollY;
    },
    handleScrollEvent() {
      this.collectSections();
      this.scrollToActiveLink();
    },
    scrollToActiveLink() {
      this.$nextTick(() => {
        const container = this.$refs.desktopTocList;
        if (!container) return;

        const activeLinks = container.querySelectorAll("a.active");
        const lastActiveLink = activeLinks[activeLinks.length - 1];

        if (lastActiveLink) {
          const containerRect = container.getBoundingClientRect();
          const linkRect = lastActiveLink.getBoundingClientRect();
          const distanceToLink = linkRect.top - containerRect.top;

          container.scrollTo({
            top: container.scrollTop + distanceToLink - containerRect.height / 2 + linkRect.height / 2,
            behavior: "smooth",
          });
        }
      });
    },
    handleResize() {
      this.collectSections();
    },
    shouldActivateSection(sectionYValue) {
      return shouldActivateTocSection(sectionYValue, window.scrollY);
    },
  },
};
</script>

<style scoped>
.toc-desktop {
  --toc-indent-unit: 1rem;

  position: sticky;
  top: calc(var(--navbar-offset) + 8px);
  align-self: start;
  width: 100%;
  max-height: calc(100vh - var(--navbar-offset) - 2rem);
  max-height: calc(100dvh - var(--navbar-offset) - 2rem);
  display: flex;
  flex-direction: column;
  z-index: 2;
}

.toc-content-wrapper {
  display: flex;
  flex-direction: column;
  width: 100%;
  max-height: inherit;
}

.toc-title {
  font-size: 0.75rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--color-text-muted);
  margin: 0 0 var(--gap-sm);
}

.toc-list {
  margin: 0;
  padding: 0;
  overflow-y: auto;
  scrollbar-width: none;
}

.toc-list::-webkit-scrollbar {
  display: none;
}

.toc-item {
  position: relative;
  list-style: none;
  margin: 0;
  line-height: 1.45;
}

.toc-item::before {
  content: "";
  position: absolute;
  top: 0;
  left: 0;
  width: 2px;
  height: 100%;
  background-color: var(--color-border);
  transition: background-color 0.2s ease;
}

.toc-item.active::before {
  background-color: var(--color-primary);
}

@media (hover: hover) {
  .toc-item:hover::before {
    background-color: var(--color-primary);
  }
}

.toc-link {
  display: block;
  width: 100%;
  box-sizing: border-box;
  padding-top: 0.4rem;
  padding-bottom: 0.4rem;
  padding-right: var(--gap-xs);
  font-size: var(--font-size-extra-small);
  color: var(--color-text-muted);
  transition: color 0.2s ease;
}

@media (hover: hover) {
  .toc-link:hover {
    color: var(--color-text-primary);
  }
}

.toc-link.active {
  color: var(--color-primary);
  font-weight: 600;
}

.toc-link.level-2 {
  font-weight: 500;
  color: var(--color-text-secondary);
  padding-left: calc(1 * var(--toc-indent-unit));
}

@media (hover: hover) {
  .toc-link.level-2:hover {
    color: var(--color-text-primary);
  }
}

.toc-link.level-2.active {
  font-weight: 600;
  color: var(--color-primary);
}

.toc-link.level-3 {
  padding-left: calc(2 * var(--toc-indent-unit));
}

.toc-link.level-4 {
  padding-left: calc(3 * var(--toc-indent-unit));
}

@media screen and (max-width: 1100px) {
  .toc-desktop {
    display: none;
  }
}
</style>
