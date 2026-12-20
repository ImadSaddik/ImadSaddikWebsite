import MarkdownIt from "markdown-it";
import { describe, it, expect, beforeEach } from "vitest";
import { getMarkdownTransformers } from "../../../vite/markdown/index.js";

describe("fontAwesomeTransformer", () => {
  let markdownItInstance;

  beforeEach(() => {
    markdownItInstance = new MarkdownIt({
      html: true,
      linkify: true,
      typographer: true,
    });

    getMarkdownTransformers().forEach((transformer) => {
      markdownItInstance.use(transformer);
    });
  });

  describe("basic icon", () => {
    it("should transform ::fa{...}:: into an <AppIcon> element", () => {
      const input = "::fa{fa-solid fa-home}::";
      const output = markdownItInstance.render(input);
      expect(output).toContain('<AppIcon name="home" class="fa-solid fa-home" />');
    });

    it("should handle icons with surrounding text", () => {
      const input = "Click the ::fa{fa-solid fa-home}:: icon to go home.";
      const output = markdownItInstance.render(input);
      expect(output).toContain('Click the <AppIcon name="home" class="fa-solid fa-home" /> icon to go home.');
    });
  });

  describe("multiple icons", () => {
    it("should handle two icons in one line", () => {
      const input = "::fa{fa-solid fa-star}:: and ::fa{fa-solid fa-heart}::";
      const output = markdownItInstance.render(input);
      expect(output).toContain('<AppIcon name="star" class="fa-solid fa-star" />');
      expect(output).toContain('<AppIcon name="heart" class="fa-solid fa-heart" />');
    });
  });

  describe("extra modifier classes", () => {
    it("should preserve all classes including size and animation modifiers", () => {
      const input = "::fa{fa-solid fa-home fa-2x fa-spin}::";
      const output = markdownItInstance.render(input);
      expect(output).toContain('<AppIcon name="home" class="fa-solid fa-home fa-2x fa-spin" spin />');
    });
  });

  describe("no transformation", () => {
    it("should not transform when closing :: is missing", () => {
      const input = "::fa{fa-solid fa-home}";
      const output = markdownItInstance.render(input);
      expect(output).not.toContain("<AppIcon");
    });

    it("should not transform when closing brace is missing", () => {
      const input = "::fa{fa-solid fa-home::";
      const output = markdownItInstance.render(input);
      expect(output).not.toContain("<AppIcon");
    });

    it("should not transform an unknown prefix", () => {
      const input = "::icon{fa-solid fa-home}::";
      const output = markdownItInstance.render(input);
      expect(output).not.toContain("<AppIcon");
    });

    it("should render nothing for empty braces", () => {
      const input = "::fa{}::";
      const output = markdownItInstance.render(input);
      expect(output).not.toContain("<AppIcon");
      expect(output).not.toContain("<i ");
    });

    it("should render nothing when only a style prefix is provided", () => {
      const input = "::fa{fa-solid}::";
      const output = markdownItInstance.render(input);
      expect(output).not.toContain("<AppIcon");
    });
  });
});
