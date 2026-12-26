<template>
  <section class="image-with-caption-container">
    <figure>
      <img
        :src="imageSrc"
        :alt="imageAlt"
        :width="width"
        :height="height"
        :loading="loading"
        :fetchpriority="fetchpriority"
        :decoding="decoding"
        @click="handleImageClick"
      />
      <figcaption class="image-caption">
        <slot></slot>
      </figcaption>
    </figure>
  </section>
</template>

<script>
export default {
  name: "ImageWithCaption",
  inject: ["openImageModal"],
  props: {
    imageSrc: {
      type: String,
      required: true,
    },
    imageAlt: {
      type: String,
      required: true,
    },
    width: {
      type: [Number, String],
      default: undefined,
    },
    height: {
      type: [Number, String],
      default: undefined,
    },
    loading: {
      type: String,
      default: "lazy",
      validator: (value) => ["lazy", "eager"].includes(value),
    },
    fetchpriority: {
      type: String,
      default: "auto",
      validator: (value) => ["high", "low", "auto"].includes(value),
    },
  },
  computed: {
    decoding() {
      return this.loading === "eager" ? "sync" : "async";
    },
  },
  methods: {
    handleImageClick(event) {
      this.openImageModal(event);
    },
  },
};
</script>

<style scoped>
.image-with-caption-container {
  margin: var(--gap-md) 0;
}

figure {
  margin: 0;
}

img {
  width: 100%;
  height: auto;
  cursor: zoom-in;
}

.image-caption {
  text-align: center;
  color: var(--color-text-secondary);
  font-size: var(--font-size-small);
  margin-top: var(--gap-xs);
}
</style>
