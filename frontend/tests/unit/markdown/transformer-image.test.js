import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import MarkdownIt from "markdown-it";
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { getMarkdownTransformers } from "../../../vite/markdown/index.js";
import { readImageDimensions } from "../../../vite/markdown/transformers/image.js";

function createPngBuffer(width, height) {
  const buffer = Buffer.alloc(24);
  buffer.write("\x89PNG\r\n\x1a\n", 0, "binary");
  buffer.writeUInt32BE(width, 16);
  buffer.writeUInt32BE(height, 20);
  return buffer;
}

function createWebpVp8xBuffer(width, height) {
  const buffer = Buffer.alloc(30);
  buffer.write("RIFF", 0, "ascii");
  buffer.write("WEBP", 8, "ascii");
  buffer.write("VP8X", 12, "ascii");
  buffer.writeUIntLE(width - 1, 24, 3);
  buffer.writeUIntLE(height - 1, 27, 3);
  return buffer;
}

function createWebpVp8lBuffer(width, height) {
  const buffer = Buffer.alloc(30);
  buffer.write("RIFF", 0, "ascii");
  buffer.write("WEBP", 8, "ascii");
  buffer.write("VP8L", 12, "ascii");
  const packedDimensions = ((width - 1) & 0x3fff) | (((height - 1) & 0x3fff) << 14);
  buffer.writeUInt32LE(packedDimensions, 21);
  return buffer;
}

function createWebpVp8Buffer(width, height) {
  const buffer = Buffer.alloc(30);
  buffer.write("RIFF", 0, "ascii");
  buffer.write("WEBP", 8, "ascii");
  buffer.write("VP8 ", 12, "ascii");
  buffer.writeUInt16LE(width & 0x3fff, 26);
  buffer.writeUInt16LE(height & 0x3fff, 28);
  return buffer;
}

function createJpegBuffer(width, height, { marker = 0xc0, prependApp0 = false } = {}) {
  const soi = Buffer.from([0xff, 0xd8]);
  const app0 = prependApp0 ? Buffer.from([0xff, 0xe0, 0x00, 0x04, 0x00, 0x00]) : Buffer.alloc(0);
  const sof = Buffer.alloc(11);
  sof[0] = 0xff;
  sof[1] = marker;
  sof.writeUInt16BE(9, 2);
  sof.writeUInt16BE(height, 5);
  sof.writeUInt16BE(width, 7);
  return Buffer.concat([soi, app0, sof]);
}

describe("imageTransformer", () => {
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

  describe("image with alt text and caption", () => {
    it("should transform ::: image into ImageWithCaption component", () => {
      const input = '::: image ./image.png "alt text"\nMy Caption\n:::';
      const output = markdownItInstance.render(input);
      expect(output).toContain('<ImageWithCaption image-src="./image.png" image-alt="alt text" loading="lazy">');
    });

    it("should set the correct image-src attribute", () => {
      const input = '::: image ./photos/sunset.jpg "A sunset"\nSunset over the hills.\n:::';
      const output = markdownItInstance.render(input);
      expect(output).toContain('image-src="./photos/sunset.jpg"');
    });

    it("should set the correct image-alt attribute", () => {
      const input = '::: image ./landscape.jpg "A beautiful landscape"\nCaption.\n:::';
      const output = markdownItInstance.render(input);
      expect(output).toContain('image-alt="A beautiful landscape"');
    });

    it("should produce a closing ImageWithCaption tag", () => {
      const input = '::: image ./img.png "An image"\nCaption text.\n:::';
      const output = markdownItInstance.render(input);
      expect(output).toContain("</ImageWithCaption>");
    });

    it("should render the caption text as slot content", () => {
      const input = '::: image ./chart.png "Monthly revenue"\nMonthly revenue for Q4.\n:::';
      const output = markdownItInstance.render(input);
      expect(output).toContain("Monthly revenue for Q4.");
    });

    it("should produce an empty image-alt when no alt text is given", () => {
      const input = "::: image ./screenshot.png\nCaption here.\n:::";
      const output = markdownItInstance.render(input);
      expect(output).toContain('image-src="./screenshot.png"');
      expect(output).toContain('image-alt=""');
      expect(output).toContain('loading="lazy"');
    });

    it("should render the component with no slot content when the container body is empty", () => {
      const input = '::: image ./diagram.png "Diagram"\n:::';
      const output = markdownItInstance.render(input);
      expect(output).toContain('<ImageWithCaption image-src="./diagram.png" image-alt="Diagram" loading="lazy">');
      expect(output).toContain("</ImageWithCaption>");
    });

    it("should pass loading='eager' when the optional eager keyword is provided", () => {
      const input = '::: image ./hero.png "Hero diagram" eager\nHero caption.\n:::';
      const output = markdownItInstance.render(input);
      expect(output).toContain('<ImageWithCaption image-src="./hero.png" image-alt="Hero diagram" loading="eager">');
    });

    it("should pass loading='eager' without alt text", () => {
      const input = "::: image ./hero.png eager\nHero caption.\n:::";
      const output = markdownItInstance.render(input);
      expect(output).toContain('<ImageWithCaption image-src="./hero.png" image-alt="" loading="eager">');
    });

    it("should handle double quotes in alt text alongside the eager keyword", () => {
      const input = '::: image ./test.png "Foo "Bar"" eager\nCaption.\n:::';
      const output = markdownItInstance.render(input);
      expect(output).toContain(
        '<ImageWithCaption image-src="./test.png" image-alt="Foo &quot;Bar&quot;" loading="eager">'
      );
    });
  });

  describe("file formats", () => {
    it("should handle .svg files", () => {
      const input = '::: image ./diagram.svg "Architecture diagram"\nCaption.\n:::';
      const output = markdownItInstance.render(input);
      expect(output).toContain('image-src="./diagram.svg"');
    });

    it("should handle .jpg files", () => {
      const input = '::: image ./photo.jpg "A photo"\nCaption.\n:::';
      const output = markdownItInstance.render(input);
      expect(output).toContain('image-src="./photo.jpg"');
    });

    it("should handle .jpeg files", () => {
      const input = '::: image ./photo.jpeg "A photo"\nCaption.\n:::';
      const output = markdownItInstance.render(input);
      expect(output).toContain('image-src="./photo.jpeg"');
    });

    it("should handle .png files", () => {
      const input = '::: image ./screenshot.png "A screenshot"\nCaption.\n:::';
      const output = markdownItInstance.render(input);
      expect(output).toContain('image-src="./screenshot.png"');
    });
  });

  describe("markdown in caption slot", () => {
    it("should render bold text in the caption as <strong>", () => {
      const input = '::: image ./chart.png "Chart"\nRevenue **grew** this quarter.\n:::';
      const output = markdownItInstance.render(input);
      expect(output).toContain("<strong>grew</strong>");
    });

    it("should render inline code in the caption as InlineCode", () => {
      const input = '::: image ./screenshot.png "Screenshot"\nRun `npm install` first.\n:::';
      const output = markdownItInstance.render(input);
      expect(output).toContain('<InlineCode text="npm install" />');
    });

    it("should render links in the caption as <a> tags", () => {
      const input = '::: image ./photo.jpg "Photo"\nCheck out [this link](https://example.com).\n:::';
      const output = markdownItInstance.render(input);
      expect(output).toContain('<a href="https://example.com" target="_blank" rel="noopener noreferrer">this link</a>');
    });

    it("should render superscripts", () => {
      const input = '::: image ./formula.png "Formula"\nE = mc^2^.\n:::';
      const output = markdownItInstance.render(input);
      expect(output).toContain('E = mc<SuperscriptText text="2" />.');
    });

    it("should render inline icons", () => {
      const input =
        '::: image ./icon.png "Icon"\nLook for the star icon ::icon{/src/assets/icons/star.svg}:: in the guide.\n:::';
      const output = markdownItInstance.render(input);
      expect(output).toContain('<InlineIcon icon="/src/assets/icons/star.svg" />');
    });

    it("should render font awesome icons", () => {
      const input =
        '::: image ./icon.png "Icon"\nTo indicate a warning, use the ::fa{exclamation-triangle}:: icon.\n:::';
      const output = markdownItInstance.render(input);
      expect(output).toContain('<AppIcon name="exclamation-triangle" class="exclamation-triangle" />');
    });
  });

  describe("alt text edge cases", () => {
    it("should preserve apostrophes in alt text", () => {
      const input = `::: image ./test.png "It's a diagram"\nCaption.\n:::`;
      const output = markdownItInstance.render(input);
      expect(output).toContain(`image-alt="It's a diagram"`);
    });

    it("should escape ampersands in alt text", () => {
      const input = '::: image ./test.png "Foo & Bar"\nCaption.\n:::';
      const output = markdownItInstance.render(input);
      expect(output).toContain('image-alt="Foo &amp; Bar"');
    });

    it("should escape angle brackets in alt text", () => {
      const input = '::: image ./test.png "Foo < Bar >"\nCaption.\n:::';
      const output = markdownItInstance.render(input);
      expect(output).toContain('image-alt="Foo &lt; Bar &gt;"');
    });

    it("should escape double quotes in alt text", () => {
      const input = '::: image ./test.png "Foo "Bar""\nCaption.\n:::';
      const output = markdownItInstance.render(input);
      expect(output).toContain('image-alt="Foo &quot;Bar&quot;"');
    });
  });

  describe("multiple images", () => {
    it("should render two images in the same document independently", () => {
      const input =
        '::: image ./a.png "First image"\nFirst caption.\n:::\n\n::: image ./b.png "Second image"\nSecond caption.\n:::';
      const output = markdownItInstance.render(input);
      expect(output).toContain('<ImageWithCaption image-src="./a.png" image-alt="First image" loading="lazy">');
      expect(output).toContain('<ImageWithCaption image-src="./b.png" image-alt="Second image" loading="lazy">');
    });
  });

  describe("no transformation", () => {
    it("should not transform when no src is provided", () => {
      const input = "::: image\n:::";
      const output = markdownItInstance.render(input);
      expect(output).not.toContain("<ImageWithCaption");
    });

    it("should not transform an unknown container type", () => {
      const input = '::: img ./photo.png "A photo"\nCaption.\n:::';
      const output = markdownItInstance.render(input);
      expect(output).not.toContain("<ImageWithCaption");
    });
  });

  describe("intrinsic image dimensions", () => {
    let tempDirectory;

    beforeEach(() => {
      tempDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "image-transformer-test-"));
    });

    afterEach(() => {
      fs.rmSync(tempDirectory, { recursive: true, force: true });
    });

    it("should append width and height when env.id resolves a real article image", () => {
      const env = {
        id: `${process.cwd()}/src/articles/blogs/local-ai-stack-on-linux/content.md`,
      };
      const input = '::: image ./2_qwen_benchmark_graph.webp "Benchmark"\nCaption.\n:::';
      const output = markdownItInstance.render(input, env);
      expect(output).toMatch(/width="\d+" height="\d+"/);
    });

    it("should strip query parameters from env.id when resolving local images", () => {
      fs.writeFileSync(path.join(tempDirectory, "sample.png"), createPngBuffer(640, 480));
      const env = {
        id: `${path.join(tempDirectory, "content.md")}?raw`,
      };
      const input = '::: image ./sample.png "Sample"\nCaption.\n:::';
      const output = markdownItInstance.render(input, env);
      expect(output).toContain('width="640" height="480"');
    });

    it("should omit dimensions for non-relative image sources", () => {
      const env = {
        id: path.join(tempDirectory, "content.md"),
      };
      const input = '::: image https://example.com/image.png "External"\nCaption.\n:::';
      const output = markdownItInstance.render(input, env);
      expect(output).not.toContain("width=");
      expect(output).not.toContain("height=");
    });

    it("should omit dimensions when the resolved file is missing or has zero dimensions", () => {
      fs.writeFileSync(path.join(tempDirectory, "zero.png"), createPngBuffer(0, 100));
      const env = {
        id: path.join(tempDirectory, "content.md"),
      };

      const missingOutput = markdownItInstance.render('::: image ./missing.png "Missing"\n:::', env);
      expect(missingOutput).not.toContain("width=");

      const zeroOutput = markdownItInstance.render('::: image ./zero.png "Zero"\n:::', env);
      expect(zeroOutput).not.toContain("width=");
    });
  });
});

describe("readImageDimensions", () => {
  let tempDirectory;

  beforeEach(() => {
    tempDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "image-dimensions-test-"));
  });

  afterEach(() => {
    fs.rmSync(tempDirectory, { recursive: true, force: true });
  });

  function writeFixture(fileName, content) {
    const filePath = path.join(tempDirectory, fileName);
    fs.writeFileSync(filePath, content);
    return filePath;
  }

  it("should return null when the file does not exist", () => {
    expect(readImageDimensions(path.join(tempDirectory, "missing.png"))).toBeNull();
  });

  it("should return null for unsupported file extensions", () => {
    const filePath = writeFixture("animation.gif", Buffer.from("GIF89a"));
    expect(readImageDimensions(filePath)).toBeNull();
  });

  it("should parse SVG dimensions from explicit width and height attributes", () => {
    const filePath = writeFixture(
      "sized.svg",
      '<svg width="320.4px" height="240.6px" xmlns="http://www.w3.org/2000/svg"></svg>'
    );
    expect(readImageDimensions(filePath)).toEqual({ width: 320, height: 241 });
  });

  it("should parse SVG dimensions from viewBox when width and height are absent", () => {
    const filePath = writeFixture(
      "viewbox.svg",
      '<svg viewBox="0 0 800 450.2" xmlns="http://www.w3.org/2000/svg"></svg>'
    );
    expect(readImageDimensions(filePath)).toEqual({ width: 800, height: 450 });
  });

  it("should return null for SVG files without dimensions or viewBox", () => {
    const filePath = writeFixture("empty.svg", '<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    expect(readImageDimensions(filePath)).toBeNull();
  });

  it("should parse valid PNG dimensions and reject invalid PNG buffers", () => {
    const validPath = writeFixture("valid.png", createPngBuffer(1280, 720));
    expect(readImageDimensions(validPath)).toEqual({ width: 1280, height: 720 });

    const invalidPath = writeFixture("invalid.png", Buffer.from("not a png"));
    expect(readImageDimensions(invalidPath)).toBeNull();
  });

  it("should parse WebP VP8X, VP8L, and VP8 chunk dimensions", () => {
    expect(readImageDimensions(writeFixture("vp8x.webp", createWebpVp8xBuffer(1920, 1080)))).toEqual({
      width: 1920,
      height: 1080,
    });
    expect(readImageDimensions(writeFixture("vp8l.webp", createWebpVp8lBuffer(1024, 512)))).toEqual({
      width: 1024,
      height: 512,
    });
    expect(readImageDimensions(writeFixture("vp8.webp", createWebpVp8Buffer(800, 600)))).toEqual({
      width: 800,
      height: 600,
    });
  });

  it("should return null for invalid or unknown WebP chunks", () => {
    const shortPath = writeFixture("short.webp", Buffer.from("RIFF"));
    expect(readImageDimensions(shortPath)).toBeNull();

    const unknownChunkBuffer = Buffer.alloc(30);
    unknownChunkBuffer.write("RIFF", 0, "ascii");
    unknownChunkBuffer.write("WEBP", 8, "ascii");
    unknownChunkBuffer.write("ANIM", 12, "ascii");
    expect(readImageDimensions(writeFixture("unknown.webp", unknownChunkBuffer))).toBeNull();
  });

  it("should parse JPEG dimensions across .jpg and .jpeg files and skip non-SOF segments", () => {
    expect(readImageDimensions(writeFixture("photo.jpg", createJpegBuffer(1600, 900)))).toEqual({
      width: 1600,
      height: 900,
    });
    expect(
      readImageDimensions(
        writeFixture("progressive.jpeg", createJpegBuffer(1200, 800, { marker: 0xc2, prependApp0: true }))
      )
    ).toEqual({
      width: 1200,
      height: 800,
    });
  });

  it("should return null for invalid or truncated JPEG buffers", () => {
    const invalidMarker = Buffer.from([0xff, 0xd8, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]);
    expect(readImageDimensions(writeFixture("bad-marker.jpg", invalidMarker))).toBeNull();

    const withoutSof = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xd9]);
    expect(readImageDimensions(writeFixture("no-sof.jpg", withoutSof))).toBeNull();
  });
});
