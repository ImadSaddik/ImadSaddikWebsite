import { MARKDOWN_IT_SELF_CONTAINED_TAG, REGEX_FULL_MATCH, REGEX_FIRST_CAPTURE_GROUP } from "../../../src/constants";

const FONT_AWESOME_REGEX = /^::fa\{(.*?)}::/;
const STYLE_PREFIX_CLASSES = new Set(["fa-solid", "fa-regular", "fa-brands", "fas", "far", "fab"]);

export function fontAwesomeTransformer(markdownItInstance) {
  markdownItInstance.inline.ruler.before("emphasis", "font_awesome", (state, silent) => {
    const substring = state.src.slice(state.pos);
    const match = substring.match(FONT_AWESOME_REGEX);

    if (!match || match.index !== 0) {
      return false;
    }

    // Create the token only when not in 'silent' mode (validation).
    if (!silent) {
      const token = state.push("font_awesome", "AppIcon", MARKDOWN_IT_SELF_CONTAINED_TAG);
      token.attrSet("class", match[REGEX_FIRST_CAPTURE_GROUP]);
    }

    // Push the cursor forward by the length of the matched string.
    state.pos += match[REGEX_FULL_MATCH].length;
    return true;
  });

  markdownItInstance.renderer.rules.font_awesome = (tokens, index) => {
    const token = tokens[index];
    const rawClasses = (token.attrGet("class") || "").trim().split(/\s+/).filter(Boolean);

    if (rawClasses.length === 0) {
      return "";
    }

    const spin = rawClasses.includes("fa-spin");
    const prefixedIconClass = rawClasses.find(
      (cls) => cls.startsWith("fa-") && !STYLE_PREFIX_CLASSES.has(cls) && cls !== "fa-spin"
    );
    const bareIconName = rawClasses.find((cls) => !cls.startsWith("fa-") && !STYLE_PREFIX_CLASSES.has(cls));
    const iconName = prefixedIconClass ? prefixedIconClass.slice(3) : bareIconName || "";

    if (!iconName) {
      return "";
    }

    const spinAttr = spin ? " spin" : "";
    return `<AppIcon name="${iconName}" class="${rawClasses.join(" ")}"${spinAttr} />`;
  };
}
