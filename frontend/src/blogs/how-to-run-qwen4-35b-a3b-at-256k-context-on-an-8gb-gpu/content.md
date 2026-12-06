---
title: "How to run Qwen4-35B-A3B at 256K context on an 8 GB GPU laptop"
subtitle: "Learn how to balance GPU, RAM, and SSD memory, tune llama.cpp, and avoid hidden bottlenecks for fast local inference."
date: "December 5, 2026"
tags: ["AI", "LLM", "Linux", "Hardware", "llama.cpp"]
---

## Introduction

When Alibaba released [Qwen3.6-35B-A3B](https://huggingface.co/Qwen/Qwen3.6-35B-A3B) as an update to the 3.5 generation, it was an exciting local model. Because it uses a [Mixture of Experts](https://huggingface.co/blog/moe) (MoE) architecture, it ran much faster on my laptop than the 27B dense model from the same family, which ran at only 6 or 7 tokens per second.

I tested Qwen3.6 at both 64K and 256K context windows, and it worked fine for simple prompts. Once I threw real coding tasks with heavy tool calling at it in 4-bit quantization, it struggled. I ended up spending more time correcting the model than getting work done. It sat unused on my laptop for months while I relied on cloud subscriptions, which easily outperform the smaller models my hardware can handle.

When the 3.8 generation arrived, Alibaba only released a [dense 27B model](https://huggingface.co/Qwen/Qwen3.8-27B) without an MoE option, so I skipped it and waited for version 4. Now [Qwen4-35B-A3B](https://huggingface.co/Qwen/Qwen4-35B-A3B) is here, and its benchmark scores are impressive. I wanted to test it myself and see if it could finally handle real work on my laptop, especially since Alibaba's published numbers show it beating the popular Qwen3.8 27B model across almost every coding and agent benchmark.

::: image ./1_qwen4_benchmark_scores.webp "Bar charts comparing Qwen4-35B-A3B against Qwen3.8-Flash-Next, Qwen3.8-27B, and Inkling2 Mini across 12 coding, agent, and reasoning benchmarks."
Official benchmark results published by the Qwen team showing Qwen4-35B-A3B outperforming Qwen3.8-27B across almost every test.
:::

MoE models matter a lot if you do not have a high-end GPU with 16 GB or 32 GB of VRAM. When you are limited to 8 GB of VRAM or less, you do not have the luxury of loading massive dense models, so seeing a strong MoE release like this is exciting.

What makes Qwen4-35B-A3B interesting is how it handles long context and knowledge on modest hardware. The architecture combines linear-attention and sparse-attention layers to scale to large context windows, and it adds a 20B n-gram embedding table that `llama.cpp` can load on demand from an NVMe SSD. Instead of packing everything into a much larger model in memory, the model stores recurring token patterns on disk and looks them up as needed, like checking a reference book in a library.

My goal was to run Qwen4-35B-A3B with a **256K context window** on my 8 GB VRAM laptop. Picking a context size on limited hardware is always a trade-off. You can push up to 512K, but token generation slows down. You can stay at 64K for extra speed, but you hit the context limit quickly when working with large codebases or documents. Targeting 256K hits the sweet spot between generation speed and room for longer sessions.

After tuning the configuration, generation speed reached **36 to 42 t/s** on short-to-medium prompts and stayed above **21 t/s** all the way out to 248K tokens, with prompt processing holding steady at **320 to 360 t/s**. In this guide, I will show you how Qwen4 splits its memory across your GPU, RAM, and SSD, how to find the right configuration for your hardware, and how to navigate the bottlenecks that can slow down long-context inference.

::: info Test setup
All benchmarks in this guide were run on my Linux laptop:

- **GPU**: NVIDIA GeForce RTX 4070 Laptop GPU (8 GB VRAM)
- **CPU**: Intel Core i7-13650HX (14 cores, 6 P-cores and 8 E-cores)
- **RAM**: 32 GB dual-channel DDR5-4800
- **Storage**: 1 TB PCIe Gen4 NVMe SSD
- **OS and inference engine**: Ubuntu 26.04.1 LTS with `llama.cpp` (build `12976`, compiled with CUDA)

You only need `llama.cpp` to follow this guide. If you have not set it up yet, my earlier article on building a [local AI stack on Linux](/blogs/local-ai-stack-on-linux) walks through the installation, along with `llama-swap` as an optional way to manage multiple model profiles.

Memory sizes and speeds throughout this guide are rounded from my measurements and serve as a reference. Your exact numbers will vary slightly depending on your quantization, GPU driver, and `llama.cpp` build.
:::
