import fs from "node:fs";
import path from "node:path";
import MarkdownItContainer from "markdown-it-container";
import {
  MARKDOWN_IT_OPENING_TAG,
  REGEX_FIRST_CAPTURE_GROUP,
  REGEX_SECOND_CAPTURE_GROUP,
  REGEX_THIRD_CAPTURE_GROUP,
} from "../../../src/constants";

const IMAGE_CONTAINER_REGEX = /image\s+(.*?)(?:\s+"(.*?)")?(?:\s+(eager))?\s*$/;

function parseSvgDimensions(content) {
  const widthMatch = content.match(/\bwidth="([\d.]+)(?:px)?"/i);
  const heightMatch = content.match(/\bheight="([\d.]+)(?:px)?"/i);
  if (widthMatch && heightMatch) {
    return {
      width: Math.round(Number(widthMatch[1])),
      height: Math.round(Number(heightMatch[1])),
    };
  }

  const viewBoxMatch = content.match(/\bviewBox="[\d.\s-]+?\s+[\d.\s-]+?\s+([\d.]+)\s+([\d.]+)"/i);
  if (viewBoxMatch) {
    return {
      width: Math.round(Number(viewBoxMatch[1])),
      height: Math.round(Number(viewBoxMatch[2])),
    };
  }

  return null;
}

function parsePngDimensions(buffer) {
  if (buffer.length < 24 || buffer.toString("ascii", 1, 4) !== "PNG") {
    return null;
  }
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
  };
}

function parseWebpDimensions(buffer) {
  if (buffer.length < 30 || buffer.toString("ascii", 0, 4) !== "RIFF" || buffer.toString("ascii", 8, 12) !== "WEBP") {
    return null;
  }

  const chunkType = buffer.toString("ascii", 12, 16);
  if (chunkType === "VP8X") {
    return {
      width: 1 + buffer.readUIntLE(24, 3),
      height: 1 + buffer.readUIntLE(27, 3),
    };
  }
  if (chunkType === "VP8L" && buffer.length >= 25) {
    const bits = buffer.readUInt32LE(21);
    return {
      width: 1 + (bits & 0x3fff),
      height: 1 + ((bits >> 14) & 0x3fff),
    };
  }
  if (chunkType === "VP8 " && buffer.length >= 30) {
    return {
      width: buffer.readUInt16LE(26) & 0x3fff,
      height: buffer.readUInt16LE(28) & 0x3fff,
    };
  }

  return null;
}

function parseJpegDimensions(buffer) {
  let offset = 2;
  while (offset + 9 < buffer.length) {
    if (buffer[offset] !== 0xff) {
      return null;
    }
    const marker = buffer[offset + 1];
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return {
        height: buffer.readUInt16BE(offset + 5),
        width: buffer.readUInt16BE(offset + 7),
      };
    }
    const segmentLength = buffer.readUInt16BE(offset + 2);
    offset += 2 + segmentLength;
  }
  return null;
}

export function readImageDimensions(filePath) {
  if (!fs.existsSync(filePath)) {
    return null;
  }

  const extension = path.extname(filePath).toLowerCase();
  if (extension === ".svg") {
    return parseSvgDimensions(fs.readFileSync(filePath, "utf8").slice(0, 1024));
  }

  const buffer = fs.readFileSync(filePath);
  if (extension === ".png") return parsePngDimensions(buffer);
  if (extension === ".webp") return parseWebpDimensions(buffer);
  if (extension === ".jpg" || extension === ".jpeg") return parseJpegDimensions(buffer);
  return null;
}

function getDimensionAttributes(imageSrc, env) {
  if (!env?.id || !imageSrc.startsWith("./")) {
    return "";
  }

  const cleanSourcePath = env.id.split("?")[0];
  const absoluteImagePath = path.resolve(path.dirname(cleanSourcePath), imageSrc);
  const dimensions = readImageDimensions(absoluteImagePath);
  if (!dimensions?.width || !dimensions?.height) {
    return "";
  }

  return ` width="${dimensions.width}" height="${dimensions.height}"`;
}

export const imageTransformer = (markdownItInstance) => {
  markdownItInstance.use(MarkdownItContainer, "image", {
    validate: (params) => params.trim().match(IMAGE_CONTAINER_REGEX),
    render: (tokens, index, _options, env) => {
      const match = tokens[index].info.trim().match(IMAGE_CONTAINER_REGEX);

      if (tokens[index].nesting === MARKDOWN_IT_OPENING_TAG) {
        const imageSrc = match ? match[REGEX_FIRST_CAPTURE_GROUP].trim() : "";
        const imageAlt = match && match[REGEX_SECOND_CAPTURE_GROUP] ? match[REGEX_SECOND_CAPTURE_GROUP] : "";
        const escapedImageAlt = markdownItInstance.utils.escapeHtml(imageAlt);

        const isEager = Boolean(match && match[REGEX_THIRD_CAPTURE_GROUP]);
        const loading = isEager ? "eager" : "lazy";
        const dimensionAttributes = getDimensionAttributes(imageSrc, env);

        return `<ImageWithCaption image-src="${imageSrc}" image-alt="${escapedImageAlt}" loading="${loading}"${dimensionAttributes}>`;
      } else {
        return "</ImageWithCaption>";
      }
    },
  });
};
