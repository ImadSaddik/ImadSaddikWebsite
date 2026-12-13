import MarkdownIt from "markdown-it";
import { describe, it, expect, beforeEach } from "vitest";
import { getMarkdownTransformers } from "../../../vite/markdown/index.js";

describe("tableTransformer", () => {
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

  describe("DataTable component", () => {
    it("should wrap a markdown table in DataTable opening and closing tags", () => {
      const input = "| col1 | col2 |\n| --- | --- |\n| val1 | val2 |";
      const output = markdownItInstance.render(input);
      expect(output).toContain("<DataTable>");
      expect(output).toContain("</DataTable>");
    });

    it("should preserve native thead, tbody, tr, th, and td tags without native table tags", () => {
      const input = "| A | B |\n| --- | --- |\n| 1 | 2 |";
      const output = markdownItInstance.render(input);
      expect(output).not.toContain("<table");
      expect(output).not.toContain("</table>");
      expect(output).toContain("<thead>");
      expect(output).toContain("<tbody>");
      expect(output).toContain("<tr>");
      expect(output).toContain("<th>A</th>");
      expect(output).toContain("<td>1</td>");
    });
  });

  describe("headers and rows", () => {
    it("should render header cells inside thead", () => {
      const input = "| col1 | col2 |\n| --- | --- |\n| val1 | val2 |";
      const output = markdownItInstance.render(input);
      expect(output).toContain("<th>col1</th>");
      expect(output).toContain("<th>col2</th>");
    });

    it("should handle three-column tables", () => {
      const input = "| A | B | C |\n| --- | --- | --- |\n| 1 | 2 | 3 |";
      const output = markdownItInstance.render(input);
      expect(output).toContain("<th>A</th>");
      expect(output).toContain("<th>B</th>");
      expect(output).toContain("<th>C</th>");
      expect(output).toContain("<td>1</td>");
      expect(output).toContain("<td>2</td>");
      expect(output).toContain("<td>3</td>");
    });

    it("should handle a single-column table", () => {
      const input = "| Name |\n| --- |\n| Alice |";
      const output = markdownItInstance.render(input);
      expect(output).toContain("<th>Name</th>");
      expect(output).toContain("<td>Alice</td>");
    });

    it("should handle multiple rows", () => {
      const input = "| Name | Age |\n| --- | --- |\n| Alice | 30 |\n| Bob | 25 |";
      const output = markdownItInstance.render(input);
      expect(output).toContain("<td>Alice</td>");
      expect(output).toContain("<td>30</td>");
      expect(output).toContain("<td>Bob</td>");
      expect(output).toContain("<td>25</td>");
    });

    it("should preserve column alignment styles", () => {
      const input = "| Left | Center | Right |\n| :--- | :---: | ---: |\n| a | b | c |";
      const output = markdownItInstance.render(input);
      expect(output).toContain('<th style="text-align:left">Left</th>');
      expect(output).toContain('<th style="text-align:center">Center</th>');
      expect(output).toContain('<th style="text-align:right">Right</th>');
      expect(output).toContain('<td style="text-align:right">c</td>');
    });
  });

  describe("empty body", () => {
    it("should not render tbody when there are no data rows", () => {
      const input = "| A | B |\n| --- | --- |";
      const output = markdownItInstance.render(input);
      expect(output).toContain("<thead>");
      expect(output).not.toContain("<tbody>");
    });
  });

  describe("cell content edge cases", () => {
    it("should convert straight quotes in cell values to typographic quotes", () => {
      const input = '| col |\n| --- |\n| say "hi" |';
      const output = markdownItInstance.render(input);
      expect(output).toContain("<td>say “hi”</td>");
    });

    it("should render bold markdown syntax in cells as HTML", () => {
      const input = "| col |\n| --- |\n| **bold** |";
      const output = markdownItInstance.render(input);
      expect(output).toContain("<td><strong>bold</strong></td>");
      expect(output).not.toContain("**bold**");
    });

    it("should render inline code components in header and body cells", () => {
      const input = "| Context | `q8_0` KV + indexer cache |\n| --- | ---: |\n| 256K | `~3.32 GiB` |";
      const output = markdownItInstance.render(input);
      expect(output).toContain('<th style="text-align:right"><InlineCode text="q8_0" /> KV + indexer cache</th>');
      expect(output).toContain('<td style="text-align:right"><InlineCode text="~3.32 GiB" /></td>');
    });

    it("should render keyboard, superscript, and inline icon components in cells", () => {
      const input =
        "| Feature | Example |\n| --- | --- |\n| Shortcut | [[Ctrl+C]] |\n| Math | 2^10^ |\n| Icon | ::icon{/src/assets/star.svg}:: |";
      const output = markdownItInstance.render(input);
      expect(output).toContain('<td><KeyboardKey text="Ctrl+C" /></td>');
      expect(output).toContain('<td>2<SuperscriptText text="10" /></td>');
      expect(output).toContain('<td><InlineIcon icon="/src/assets/star.svg" /></td>');
    });
  });

  describe("multiple tables", () => {
    it("should render two tables in the same document independently", () => {
      const input = "| A | B |\n| --- | --- |\n| 1 | 2 |\n\n| X | Y |\n| --- | --- |\n| 3 | 4 |";
      const output = markdownItInstance.render(input);
      expect(output).toContain("<th>A</th>");
      expect(output).toContain("<th>X</th>");
      expect(output).toContain("<td>1</td>");
      expect(output).toContain("<td>3</td>");
      expect(output.match(/<DataTable>/g)).toHaveLength(2);
      expect(output.match(/<\/DataTable>/g)).toHaveLength(2);
    });
  });
});
