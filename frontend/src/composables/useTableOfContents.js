import { ref } from "vue";
import { SCROLL_OFFSET_PIXELS } from "@/constants";

export const tocSections = ref([]);
export const tocSelectHandler = ref(null);
export const tocScrollY = ref(0);

export function registerTableOfContents({ sections, selectHandler }) {
  tocSections.value = sections;
  tocSelectHandler.value = selectHandler;
  tocScrollY.value = window.scrollY;
}

export function updateTableOfContentsSections(sections) {
  tocSections.value = sections;
  tocScrollY.value = window.scrollY;
}

export function clearTableOfContents() {
  tocSections.value = [];
  tocSelectHandler.value = null;
}

export function shouldActivateTocSection(sectionYValue, scrollY = tocScrollY.value) {
  return sectionYValue - scrollY <= SCROLL_OFFSET_PIXELS + 16;
}
