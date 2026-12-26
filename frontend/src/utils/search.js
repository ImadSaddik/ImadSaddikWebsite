import fallbackCoverImage from "@/assets/fallbackCoverImage.svg";
import { ARTICLES_CONTENT_DIR, DIRECTORY_MAPPING } from "@/constants";
import { convertUnixTimestampToReadableFormat } from "./formatting";
import { ARTICLE_COVER_IMAGE_REGISTRY } from "@/registries/images.js";

export function getCardsDataFromDocumentHits({ hits, articleType }) {
  return hits.map((hit) => {
    const resolvedArticleType = hit.type || articleType;
    const directory = DIRECTORY_MAPPING[resolvedArticleType];
    const imagePath = `/src/${ARTICLES_CONTENT_DIR}/${directory}/${hit.name}/coverImage.svg`;
    return {
      imageSrc: ARTICLE_COVER_IMAGE_REGISTRY[directory]?.[imagePath] || fallbackCoverImage,
      altText: `Cover image for the ${resolvedArticleType} titled ${hit.title}`,
      title: hit.title,
      creationDate: convertUnixTimestampToReadableFormat(hit.creation_date),
      articleType: resolvedArticleType,
      articleId: hit.name,
      viewCount: hit.view_count,
      readCount: hit.read_count,
      clapsCount: hit.claps_count,
    };
  });
}
