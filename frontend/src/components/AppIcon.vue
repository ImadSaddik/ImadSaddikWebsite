<template>
  <component
    :is="iconComponent"
    v-if="iconComponent"
    class="app-icon"
    :class="{ 'app-icon-spin': spin }"
    aria-hidden="true"
  />
</template>

<script>
import IconArrowDown from "~icons/fa7-solid/arrow-down";
import IconArrowUp from "~icons/fa7-solid/arrow-up";
import IconBars from "~icons/fa7-solid/bars";
import IconBolt from "~icons/fa7-solid/bolt";
import IconBookOpen from "~icons/fa7-solid/book-open";
import IconCartShopping from "~icons/fa7-solid/cart-shopping";
import IconCheck from "~icons/fa7-solid/check";
import IconChevronDown from "~icons/fa7-solid/chevron-down";
import IconChevronUp from "~icons/fa7-solid/chevron-up";
import IconCircleCheck from "~icons/fa7-solid/circle-check";
import IconCircleExclamation from "~icons/fa7-solid/circle-exclamation";
import IconCircleInfo from "~icons/fa7-solid/circle-info";
import IconCircleNotch from "~icons/fa7-solid/circle-notch";
import IconClipboard from "~icons/fa7-regular/clipboard";
import IconCopy from "~icons/fa7-solid/copy";
import IconEye from "~icons/fa7-solid/eye";
import IconFileLines from "~icons/fa7-solid/file-lines";
import IconFilter from "~icons/fa7-solid/filter";
import IconGear from "~icons/fa7-solid/gear";
import IconHandsClapping from "~icons/fa7-solid/hands-clapping";
import IconMagnifyingGlass from "~icons/fa7-solid/magnifying-glass";
import IconPaperPlane from "~icons/fa7-solid/paper-plane";
import IconPenToSquare from "~icons/fa7-solid/pen-to-square";
import IconTriangleExclamation from "~icons/fa7-solid/triangle-exclamation";
import IconUpload from "~icons/fa7-solid/upload";
import IconWrench from "~icons/fa7-solid/wrench";
import IconXmark from "~icons/fa7-solid/xmark";

const ICON_MAP = {
  "arrow-down": IconArrowDown,
  "arrow-up": IconArrowUp,
  bars: IconBars,
  bolt: IconBolt,
  "book-open": IconBookOpen,
  "cart-shopping": IconCartShopping,
  check: IconCheck,
  "check-circle": IconCircleCheck,
  "chevron-down": IconChevronDown,
  "chevron-up": IconChevronUp,
  "circle-check": IconCircleCheck,
  "circle-exclamation": IconCircleExclamation,
  "circle-info": IconCircleInfo,
  "circle-notch": IconCircleNotch,
  clipboard: IconClipboard,
  close: IconXmark,
  copy: IconCopy,
  edit: IconPenToSquare,
  "exclamation-circle": IconCircleExclamation,
  "exclamation-triangle": IconTriangleExclamation,
  eye: IconEye,
  "file-lines": IconFileLines,
  filter: IconFilter,
  gear: IconGear,
  "hands-clapping": IconHandsClapping,
  "info-circle": IconCircleInfo,
  "magnifying-glass": IconMagnifyingGlass,
  "paper-plane": IconPaperPlane,
  "pen-to-square": IconPenToSquare,
  search: IconMagnifyingGlass,
  times: IconXmark,
  "triangle-exclamation": IconTriangleExclamation,
  upload: IconUpload,
  wrench: IconWrench,
  xmark: IconXmark,
};

export default {
  name: "AppIcon",
  props: {
    name: {
      type: String,
      required: true,
    },
    spin: {
      type: Boolean,
      default: false,
    },
  },
  computed: {
    iconComponent() {
      return ICON_MAP[this.name] || null;
    },
  },
};
</script>

<style scoped>
.app-icon {
  display: inline-block;
  width: 1em;
  height: 1em;
  vertical-align: -0.125em;
  flex-shrink: 0;
}

.app-icon-spin {
  animation: app-icon-spin 1s linear infinite;
}

@keyframes app-icon-spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
</style>
