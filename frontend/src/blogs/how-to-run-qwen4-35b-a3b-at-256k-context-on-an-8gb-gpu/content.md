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
- **OS and inference engine**: Ubuntu 26.04.1 LTS with `llama.cpp` (build `b13210`, compiled with CUDA)

You only need `llama.cpp` to follow this guide. If you have not set it up yet, my earlier article on building a [local AI stack on Linux](/blogs/local-ai-stack-on-linux) walks through the installation, along with `llama-swap` as an optional way to manage multiple model profiles.

Memory sizes and speeds throughout this guide are rounded from my measurements and serve as a reference. Your exact numbers will vary slightly depending on your quantization, GPU driver, and `llama.cpp` build.
:::

## How Qwen4 splits memory across GPU, RAM, and SSD

Even though Qwen4-35B-A3B has 55 billion parameters in total (35B in the main model plus a 20B n-gram table), you can still run it with a 256K context window on an 8 GB GPU. This works because the model does not need to fit all of its weights into fast GPU memory at the same time. You can split them across your GPU, RAM, and SSD based on how each part is used.

### Memory layout

Aside from the main weights and the engram table, Qwen4 also includes a built-in Multi-Token Prediction (MTP) head for speculative decoding. When you load the model in `llama.cpp`, you can place each piece where it runs best.

::: image ./2_three_tier_memory_architecture.svg "Diagram showing how Qwen4-35B-A3B splits across 8 GB GPU VRAM, 32 GB system RAM, and an NVMe SSD."
How Qwen4-35B-A3B splits across GPU VRAM, system RAM, and an NVMe SSD.
:::

Here is where each part of the model lives during inference.

- **GPU VRAM**: Holds the core non-MoE layers (embeddings, attention layers, routers, shared experts, and the MTP head), the KV cache, and an optional cache for frequently used experts.
- **System RAM**: Holds the routed experts, where the CPU computes only the active subset needed for each token.
- **NVMe SSD**: Holds the engram table. Memory mapping with lazy loading reads only the rows needed per token from disk, while the operating system caches frequently accessed rows in spare RAM instead of loading the whole table upfront.

### Sparse attention and KV cache math

On a standard Transformer, full attention scales quadratically with sequence length, and every layer stores a growing KV cache. At 256K context, that slows generation down and consumes tens of gigabytes of VRAM. Qwen4 avoids this because 30 of its 40 layers use [Gated DeltaNet linear attention](https://github.com/rasbt/LLMs-from-scratch/blob/main/ch04/08_deltanet/README.md), which maintains a small fixed state regardless of context length.

Only the remaining 10 layers use Qwen Sparse Attention. Each of those layers stores a KV cache alongside a small indexer cache that selects which past tokens to read, and `llama.cpp` quantizes both together when you configure the KV cache format.

Across those 10 sparse attention layers, the combined KV and indexer cache sizes scale as follows.

| Context length | `q8_0` cache | `q4_0` cache |
| -------------- | -----------: | -----------: |
| 64K            |      0.83 GB |      0.44 GB |
| 128K           |      1.66 GB |      0.88 GB |
| 256K           |      3.32 GB |      1.76 GB |
| 512K           |      6.64 GB |      3.52 GB |

Because the 10 sparse attention layers attend to a fixed budget of 2,048 tokens rather than scanning the entire history on every step, generation stays fast deep into a long session.

The table also explains why 256K is the practical ceiling on an 8 GB GPU. On top of the 2.33 GB used by the 4-bit non-MoE weights and DeltaNet states, the temporary compute buffer used for intermediate inference calculations grows with context length from 0.37 GB at 64K to 0.75 GB at 256K and 1.32 GB at 512K.

Adding the weights, cache, and compute buffer together shows why 512K in `q4_0` leaves almost no headroom inside the RTX 4070's 7.62 GB of usable VRAM once CUDA overhead is included.

$$
\begin{aligned}
\text{256K (q4\_0)} &= 2.33 + 1.76 + 0.75 = 4.84\text{ GB} \\
\text{512K (q4\_0)} &= 2.33 + 3.52 + 1.32 = 7.17\text{ GB}
\end{aligned}
$$

With CUDA overhead included, 512K leaves only 0.25 GB free, which is not enough for MTP speculative decoding or GPU MoE caching. At 256K in `q4_0`, you keep 2.57 GB free for CUDA overhead, MTP speculative decoding, GPU MoE caching, and larger micro-batches.

## How to choose a quantization and download the model

With 32 GB of system RAM, 4-bit dynamic quantizations from [Unsloth's Qwen4-35B-A3B GGUF repository](https://huggingface.co/unsloth/Qwen4-35B-A3B-GGUF) give you strong accuracy while leaving enough memory free for the rest of your system.

### Choose a 4-bit quantization

I narrowed the choices down to three 4-bit dynamic quants published by Unsloth.

| Quant        | Total download | Score (diff vs. BF16) | BFCL tool calling |
| ------------ | -------------: | --------------------: | ----------------: |
| `UD-IQ4_XS`  |        32.0 GB |          95.2% (-0.1) |             0.868 |
| `UD-IQ4_NL`  |        33.1 GB |          95.0% (-0.3) |             0.885 |
| `UD-Q4_K_XL` |        36.2 GB |          95.0% (-0.3) |             0.863 |

::: info What is BFCL?
The [Berkeley Function Calling Leaderboard](https://gorilla.cs.berkeley.edu/leaderboard.html) (BFCL) measures how reliably a model selects and formats tool calls. If you plan to use Qwen4 with coding agents or multi-step automation tools, this score matters more than general text quality alone.
:::

I chose `UD-IQ4_NL`. Based on Unsloth's benchmarks, it scored highest among the 4-bit quants on BFCL tool calling (`0.885`) and stayed within `0.3` percentage points of the full BF16 model, while using 3.1 GB less RAM than `UD-Q4_K_XL`. That extra 3.1 GB stays free for your desktop apps and Linux's page cache.

Unsloth also offers a standalone 21.8 GB 8-bit version of the engram table, but their tests show only a small quality improvement when paired with 4-bit quants. Keeping the bundled 11.5 GB engram saves over 10 GB of disk space and puts far less pressure on your RAM cache.

### Download the model files

I store my models in `~/.cache/llama.cpp/`, which is the default folder used by `llama.cpp`, and the commands in this guide follow that path. You can save the files anywhere you like, and you can either grab them with `huggingface-cli` below or download them manually from the Hugging Face repository. Include `mmproj-BF16.gguf` only if you plan to pass images or video to the model.

```bash
huggingface-cli download unsloth/Qwen4-35B-A3B-GGUF \
    --include "UD-IQ4_NL/*" "mmproj-BF16.gguf" \
    --local-dir ~/.cache/llama.cpp/Qwen4-35B-A3B-GGUF
```

Once the download finishes, you will have three files in that directory.

- **`Qwen4-35B-A3B-UD-IQ4_NL-00001-of-00002.gguf`** (21.6 GB): Contains the main model weights.
- **`Qwen4-35B-A3B-UD-IQ4_NL-00002-of-00002.gguf`** (11.5 GB): Holds the engram table, which `llama.cpp` finds automatically in the same folder and loads lazily from disk.
- **`mmproj-BF16.gguf`** (903 MB): Provides the vision projector for multimodal inputs.

## How to tune CPU threads and micro-batch size

Before testing GPU caching or speculative decoding, I set a baseline for the CPU thread count and micro-batch size. Because the routed MoE experts run on the CPU while the attention layers stay on the GPU, those two settings control both your generation speed and how much VRAM remains free for longer context.

### Find the right thread count

My laptop's Intel Core i7-13650HX has 6 performance cores and 8 efficiency cores. To see whether using more threads speeds up the experts offloaded to the CPU, I ran `llama-bench` across 6, 8, 10, 12, and 14 threads with all 40 MoE layers kept in system RAM and the engram table loaded lazily from disk.

```bash
llama-bench \
    --model ~/.cache/llama.cpp/Qwen4-35B-A3B-GGUF/UD-IQ4_NL/Qwen4-35B-A3B-UD-IQ4_NL-00001-of-00002.gguf \
    --n-gpu-layers 99 \
    --n-cpu-moe 40 \
    --flash-attn on \
    --load-mode mmap \
    --lazy-mode on \
    --override-tensor per_layer_token_embd=CPU \
    --cache-type-k q4_0 \
    --cache-type-v q4_0 \
    --threads 6,8,10,12,14 \
    --ubatch-size 512,1024,2048 \
    --n-prompt 2048 \
    --n-gen 128 \
    --repetitions 2
```

Each test evaluates a 2,048-token prompt and generates 128 tokens using a `--ubatch-size` of `512`. In these runs, adding more threads made almost no difference.

| Threads | Prompt speed (t/s) | Decode speed (t/s) |
| ------: | -----------------: | -----------------: |
|       6 |      477.65 ± 9.14 |       29.50 ± 0.16 |
|       8 |      474.99 ± 6.19 |       31.43 ± 0.19 |
|      10 |      469.29 ± 4.54 |       30.38 ± 0.05 |
|      12 |      476.42 ± 7.32 |       31.43 ± 0.11 |
|      14 |  **478.19 ± 5.29** |   **31.69 ± 0.17** |

Across every thread count from 6 to 14, token generation stayed flat around 30 to 32 t/s. More than doubling the thread count across all 8 efficiency cores added only 2.2 t/s over 6 performance-core threads because running the active MoE experts on the CPU is limited by system memory bandwidth rather than core count. Six threads on the performance cores already saturate almost all of that bandwidth without competing with desktop applications, so I kept `--threads 6` for all remaining tests.

### Balance micro-batch speed against VRAM

While thread count made little difference, changing `--ubatch-size` had a major impact on prompt processing speed and VRAM usage. Using `--threads 6` and a 256K context window at `q4_0`, I tested different micro-batch sizes to see how speed and memory trade off.

| Micro-batch |  Prompt speed (t/s) | Decode speed (t/s) |   VRAM used |   Free VRAM |
| ----------: | ------------------: | -----------------: | ----------: | ----------: |
|         512 |      510.04 ± 11.96 |       30.91 ± 0.19 | **5.05 GB** | **2.57 GB** |
|        1024 |      764.10 ± 15.64 |       30.69 ± 0.33 |     5.16 GB |     2.46 GB |
|        2048 | **1,101.17 ± 8.45** |   **31.14 ± 0.40** |     5.45 GB |     2.17 GB |

Doubling `--ubatch-size` from `512` to `1024` lifts prompt processing by 50% for only 0.11 GB of extra VRAM, while raising it to `2048` pushes prompt processing past 1,100 t/s at 5.45 GB of VRAM. Once you add MTP speculative decoding and a GPU MoE cache on real multi-thousand-token prompts, `2048` leaves too little headroom on an 8 GB card. Starting with `--ubatch-size 512` preserves the full 2.57 GB of free VRAM before turning on those features, and `1024` remains viable when there is enough safety margin left.

::: tip Choose between prompt speed and VRAM headroom
If you run short tasks at a smaller `--ctx-size` or skip GPU expert caching, raise `--ubatch-size` to `1024` or `2048` for faster prompt processing. If you want maximum room for MTP speculative decoding and GPU MoE caching at 256K context, start at `--ubatch-size 512` and test `1024` only after measuring peak VRAM.
:::
