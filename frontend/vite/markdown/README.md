# Markdown transformers

[This directory](./transformers/) contains the custom logic that converts standard Markdown into `Vue.js` components for my articles.

I built a custom pipeline to render Markdown through my own Vue components. This allows my website to feel unique and avoids the limitations of standard static site generators.

## How it works

The transformation is powered by [unplugin-vue-markdown](https://github.com/unplugin/unplugin-vue-markdown). When Vite processes a `.md` file, it passes it through [markdown-it](https://github.com/markdown-it/markdown-it), which is configured using the transformers found in [index.js](./index.js).

Each transformer targets a specific Markdown element (like headers, links, or custom containers) and replaces it with a Vue component or enhanced HTML.

## Custom syntax & components

Here are the custom extensions I've added to standard Markdown to support my website's unique features.

### YouTube player

To embed a YouTube video with a responsive player, use the `::: youtube` container.

Syntax and example:

```markdown
::: youtube [URL]
:::

::: youtube [https://www.youtube.com/embed/7G9q_5q82hY](https://www.youtube.com/embed/7G9q_5q82hY)
:::
```

> [!NOTE]
> You can wrap the URL in Markdown link syntax to satisfy linters, or just use a bare URL. The transformer handles both.

### Videos with captions

For local video files (like `.mp4`), use the `::: video` container to embed the file alongside a caption. Videos include default playback controls by default. To make a short clip auto-play on a loop (like a GIF), append the optional `loop` keyword.

Syntax and example:

```markdown
::: video [path] "[caption]" [loop]
:::

<!-- Standard click-to-play video with controls -->

::: video ./timelapse.mp4 "A beautiful time-lapse of the night sky."
:::

<!-- Looping video with controls -->

::: video ./demo.mp4 "A short UI demo" loop
:::
```

> [!NOTE]
> The file path must be **relative to the current Markdown file** (e.g., `./video.mp4` for a file in the same directory). The transformer automatically handles the import.

### Images with captions

Because standard Markdown does not support image captions, use this format instead. Images default to `loading="lazy"` so off-screen assets defer loading; append the optional `eager` keyword for above-the-fold images.

Syntax and example:

```markdown
::: image [path] "[alt text]" [eager]
Caption goes here.
:::

::: image ./image.png "This is an alt text"
This is the caption that appears below the image.
:::

<!-- Above-the-fold image loaded eagerly -->

::: image ./hero.png "Above-the-fold illustration" eager
This image loads eagerly.
:::
```

### Admonitions (Alerts)

Use custom containers to highlight important information like tips, warnings, or info blocks. You can also specify an optional custom title, which supports inline Markdown (such as inline code).

Syntax and example:

```markdown
::: [type] [optional title]
Content goes here.
:::

::: tip
This is a helpful tip!
:::

::: info Why `/usr/local/bin` instead of `~/.local/bin`?
Admonition titles support inline code and other formatting.
:::
```

> [!NOTE]
> The full list of supported types is defined in [ADMONITION_TYPES](../../src/constants/content.js#L4). You can add new types by updating that list and creating a corresponding CSS class.

### Nesting containers

To nest custom containers inside one another (such as an image inside an admonition), use more colons (for example, four colons `::::`) for the outer container. This ensures the parser does not treat the inner container's closing fence as the end of the outer container.

Syntax and example:

```markdown
:::: tip
Content before the nested element.

::: image ./example.png "Example alt text"
Image caption goes here.
:::
::::
```

### Superscript

To write superscript text, surround the text with carets (`^`).

Syntax and example:

```markdown
^text^

The formula is 1 \* 0.99^407^ = 0.016.
```

### Inline icons

You can embed icons directly in your text using the `::icon{file-path}::` syntax. This adds visual cues without breaking the flow of your writing.

Example:

```markdown
Look for the star icon ::icon{/src/assets/icons/star.svg}:: in the guide.
```

### Font awesome icons

To easily include any [Font Awesome](https://fontawesome.com/) icon in your content, use the `::fa{icon-name}::` syntax.

Example:

```markdown
To indicate a warning, use the ::fa{exclamation-triangle}:: icon.
```

### Keyboard keys

To display keyboard keys or key combinations formatted as realistic keycaps using the native `<kbd>` HTML element, enclose the key or shortcut in double brackets (`[[key]]`).

Syntax and example:

```markdown
[[key]]

Press [[F12]] to open developer tools.

Use [[Ctrl+Shift+P]] (or [[Cmd+Shift+P]] on macOS) to access the command palette.

Press [[Ctrl+C]] to exit.
```

### Links

The links transformer automatically adds `target="_blank"` and `rel="noopener noreferrer"` to all external links so they open securely in a new tab.

Example:

```markdown
[imadsaddik.com](https://imadsaddik.com)
```

Transforms into:

```html
<a href="https://imadsaddik.com" target="_blank" rel="noopener noreferrer">imadsaddik.com</a>
```

### Ordered and unordered lists

The syntax is the same as standard Markdown, but the transformer uses custom Vue components (`UnorderedList`, `OrderedList`, `UnorderedItem`, and `OrderedItem`) to render them with custom styles.

Examples:

```markdown
1. First ordered item
2. Second ordered item

- First unordered item
- Second unordered item
```
