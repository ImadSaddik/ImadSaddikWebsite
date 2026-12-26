export const ARTICLE_READ_THRESHOLD = 0.25;
export const MILLISECONDS_PER_MINUTE = 60000;

export const ADMONITION_TYPES = ["tip", "info", "warning", "danger"];

export const DEFAULT_ARTICLE_TITLE = "Imad Saddik - Articles";

export const ARTICLE_TYPES = {
  BLOG: "blog-post",
  COURSE: "course-post",
  ASTRONOMY: "astronomy-post",
};

export const ARTICLE_COUNT_TYPES = {
  VIEW: "view",
  READ: "read",
  CLAPS: "claps",
};

export const ARTICLES_CONTENT_DIR = "articles";

export const DIRECTORY_MAPPING = {
  [ARTICLE_TYPES.BLOG]: "blogs",
  [ARTICLE_TYPES.COURSE]: "courses",
  [ARTICLE_TYPES.ASTRONOMY]: "astronomy",
};

export const ARTICLE_TYPE_OPTIONS = [
  { value: ARTICLE_TYPES.BLOG, label: "Blogs" },
  { value: ARTICLE_TYPES.COURSE, label: "Courses" },
  { value: ARTICLE_TYPES.ASTRONOMY, label: "Astronomy" },
];

export const ARTICLE_TYPE_SINGULAR_LABELS = {
  [ARTICLE_TYPES.BLOG]: "Blog",
  [ARTICLE_TYPES.COURSE]: "Course",
  [ARTICLE_TYPES.ASTRONOMY]: "Astronomy",
};

export const HUB_MAPPING = {
  [ARTICLE_TYPES.BLOG]: { path: `/articles?type=${ARTICLE_TYPES.BLOG}`, name: "blogs section" },
  [ARTICLE_TYPES.COURSE]: { path: `/articles?type=${ARTICLE_TYPES.COURSE}`, name: "courses section" },
  [ARTICLE_TYPES.ASTRONOMY]: { path: `/articles?type=${ARTICLE_TYPES.ASTRONOMY}`, name: "astronomy section" },
};
