---
title: "How to run Qwen4-35B-A3B at 256K context on an 8 GB GPU laptop"
subtitle: "Split weights across GPU, RAM, and SSD, tune llama.cpp for speed, and keep Ubuntu from killing your apps during long sessions."
date: "December 13, 2026"
tags: ["AI", "LLM", "Linux", "Hardware", "llama.cpp"]
---

## Introduction

When Alibaba released [Qwen3.6-35B-A3B](https://huggingface.co/Qwen/Qwen3.6-35B-A3B) as an update to the 3.5 generation, it was an exciting local model. Because it uses a [Mixture of Experts](https://huggingface.co/blog/moe) (MoE) architecture, it ran much faster on my laptop than the 27B dense model from the same family, which ran at only 6 or 7 tokens per second.

I tested Qwen3.6 at both 64K and 256K context windows, and it worked fine for simple prompts. Once I threw real coding tasks with heavy tool calling at it in 4-bit quantization, it struggled. I ended up spending more time correcting the model than getting work done. It sat unused on my laptop for months while I relied on cloud subscriptions, which easily outperform the smaller models my hardware can handle.

When the 3.8 generation arrived, Alibaba released [Qwen3.8-Flash-Next](https://qwen.ai/blog?id=qwen3.8-flash-next) alongside a [dense 27B model](https://huggingface.co/Qwen/Qwen3.8-27B). Because Qwen3.8-Flash-Next is a massive 180B-parameter MoE model, there was still no compact MoE option for laptops like mine, so I skipped 3.8 and waited for version 4. Now [Qwen4-35B-A3B](https://huggingface.co/Qwen/Qwen4-35B-A3B) is here, and its benchmark scores are impressive. I wanted to test it myself and see if it could finally handle real work on my laptop, especially since Alibaba's published numbers show it beating the popular Qwen3.8 27B model across almost every coding and agent benchmark.

::: image ./1_qwen4_benchmark_scores.webp "Bar charts comparing Qwen4-35B-A3B against Qwen3.8-Flash-Next, Qwen3.8-27B, and Inkling2 Mini across 12 coding, agent, and reasoning benchmarks."
Official benchmark results published by the Qwen team showing Qwen4-35B-A3B outperforming Qwen3.8-27B across almost every test.
:::

MoE models matter a lot if you do not have a high-end GPU with 16 or 32 GB of VRAM. When you are limited to 8 GB of VRAM or less, you do not have the luxury of loading massive dense models, so seeing a strong MoE release like this is exciting.

What makes Qwen4-35B-A3B interesting is how it handles long context and knowledge on modest hardware. The architecture combines linear-attention and sparse-attention layers to scale to large context windows, and it adds a 20B n-gram embedding table that `llama.cpp` can load on demand from an NVMe SSD. Instead of packing everything into a much larger model in memory, the model stores recurring token patterns on disk and looks them up as needed, like checking a reference book in a library.

My goal was to run Qwen4-35B-A3B with a **256K context window** on my 8 GB VRAM laptop. Picking a context size on limited hardware is always a trade-off. You can push up to 512K, but token generation slows down. You can stay at 64K for extra speed, but you hit the context limit quickly when working with large codebases or documents. Targeting 256K hits the sweet spot between generation speed and enough context for longer sessions.

After tuning the configuration, generation speed reached **41 to 42 t/s** on prompts up to 64K tokens and stayed above **34 t/s** all the way out to 248K tokens, with prompt processing holding steady at **470 to 495 t/s**. In this guide, I will show you how Qwen4 splits its memory across your GPU, RAM, and SSD, how to find the right configuration for your hardware, and how to navigate the bottlenecks that can slow down long-context inference. If you want the commands right away, you can jump straight to the [final server configurations](#final-server-configurations).

::: info Test setup
All benchmarks in this guide were run on my Linux laptop:

- **GPU**: NVIDIA GeForce RTX 4070 Laptop GPU (8 GB VRAM)
- **CPU**: Intel Core i7-13650HX (14 cores, 6 P-cores and 8 E-cores)
- **RAM**: 32 GB dual-channel DDR5-4800
- **Storage**: 1 TB PCIe Gen4 NVMe SSD
- **OS and inference engine**: Ubuntu 26.04.1 LTS with `llama.cpp` (build `b13210`, compiled with CUDA)

You only need `llama.cpp` to follow this guide. If you have not set it up yet, my earlier article on building a [local AI stack on Linux](/blogs/local-ai-stack-on-linux) walks through the installation, along with `llama-swap` as an optional way to manage multiple model profiles.

Memory sizes and speeds throughout this guide are rounded from my measurements and serve as a reference. Your exact numbers will vary slightly depending on your hardware, the quantization you choose, and your `llama.cpp` build.
:::

## How Qwen4 splits memory across GPU, RAM, and SSD

Even though Qwen4-35B-A3B has 57B parameters in total (35B in the main model, 20B in the n-gram table, plus a 2B MTP head), you can still run it with a 256K context window on an 8 GB GPU. This works because the model does not need to fit all of its weights into GPU memory at the same time. You can split the model across your GPU, RAM, and SSD based on how each part is used.

### Memory layout

Aside from the main weights and the n-gram table, Qwen4 also includes a built-in [Multi-Token Prediction](https://sebastianraschka.com/llm-architecture-gallery/mtp/) (MTP) head for speculative decoding. When you load the model in `llama.cpp`, you can place each piece where it runs best.

Here is where each part of the model lives during inference.

- **GPU VRAM**: Holds the core non-MoE layers (token embeddings, attention layers, routers, shared experts, and the MTP head), the KV cache, and an optional cache for frequently used experts.
- **System RAM**: Holds the routed experts, where the CPU computes only the experts selected for each token.
- **NVMe SSD**: Holds the n-gram table. Memory mapping with lazy loading reads only the rows needed per token from disk, while the operating system caches frequently accessed rows in spare RAM instead of loading the whole table upfront.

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

Because the 10 sparse attention layers attend to a fixed budget of roughly 2,048 tokens rather than attending to the entire history on every step, generation stays fast deep into a long session.

The table also explains why 256K is the practical ceiling on an 8 GB GPU. On top of the 2.33 GB used by the 4-bit non-MoE weights and DeltaNet states, the temporary compute buffer used for intermediate inference calculations grows with context length from 0.37 GB at 64K to 0.75 GB at 256K and 1.32 GB at 512K.

Adding the weights, cache, and compute buffer together shows why 512K in `q4_0` leaves almost no headroom inside the RTX 4070's 7.62 GB of usable VRAM once CUDA overhead is included.

$$
\begin{aligned}
\text{256K (q4\_0)} &= 2.33 + 1.76 + 0.75 = 4.84\text{ GB} \\
\text{512K (q4\_0)} &= 2.33 + 3.52 + 1.32 = 7.17\text{ GB}
\end{aligned}
$$

With CUDA overhead included, 512K leaves only 0.25 GB free, which is not enough for MTP speculative decoding or GPU MoE caching. Under the same conditions, 256K in `q4_0` still leaves 2.57 GB free for MTP speculative decoding, GPU MoE caching, and larger micro-batches.

## How to choose a quantization and download the model

With 32 GB of system RAM, 4-bit dynamic quantizations from [Unsloth's Qwen4-35B-A3B GGUF repository](https://huggingface.co/unsloth/Qwen4-35B-A3B-GGUF) give you strong accuracy while leaving enough memory free for the rest of your system.

### Choose a 4-bit quantization

I narrowed the choices down to three 4-bit dynamic quants published by Unsloth.

| Quant        | Total download | Score (diff vs. BF16) | BFCL tool calling |
| ------------ | -------------: | --------------------: | ----------------: |
| `UD-IQ4_XS`  |    **32.0 GB** |      **95.2% (-0.1)** |             0.868 |
| `UD-IQ4_NL`  |        33.1 GB |          95.0% (-0.3) |         **0.885** |
| `UD-Q4_K_XL` |        36.2 GB |          95.0% (-0.3) |             0.863 |

::: info What is BFCL?
The [Berkeley Function Calling Leaderboard](https://gorilla.cs.berkeley.edu/leaderboard.html) (BFCL) measures how reliably a model selects and formats tool calls. If you plan to run Qwen4 inside an [agent harness](https://en.wikipedia.org/wiki/Agent_harness) or an automated workflow, this score matters more than general text quality alone.
:::

I chose `UD-IQ4_NL`. Based on Unsloth's benchmarks, it scored highest among the 4-bit quants on BFCL tool calling (`0.885`) and stayed within `0.3` percentage points of the full BF16 model, while using 3.1 GB less RAM than `UD-Q4_K_XL`. That extra 3.1 GB stays free for your desktop apps and Linux's page cache.

Unsloth also offers a standalone 21.8 GB 8-bit version of the n-gram table, but their tests show only a small quality improvement when paired with 4-bit quants. Keeping the bundled 11.5 GB n-gram table saves over 10 GB of disk space and puts far less pressure on your RAM cache.

### Download the model files

I store my models in `~/.cache/llama.cpp/`, which is the default folder used by `llama.cpp`, and the commands in this guide follow that path. You can save the files anywhere you like, and you can either grab them with [huggingface-cli](https://huggingface.co/docs/huggingface_hub/en/guides/cli) below or download them manually from the Hugging Face repository. Include `mmproj-BF16.gguf` only if you plan to pass images or video to the model.

```bash
huggingface-cli download unsloth/Qwen4-35B-A3B-GGUF \
    --include "UD-IQ4_NL/*" "mmproj-BF16.gguf" \
    --local-dir ~/.cache/llama.cpp/Qwen4-35B-A3B-GGUF
```

Once the download finishes, you will have three files across that directory (the two model shards inside `UD-IQ4_NL/` and the vision projector at the top level).

- **`Qwen4-35B-A3B-UD-IQ4_NL-00001-of-00002.gguf`** (21.6 GB): Contains the main model weights.
- **`Qwen4-35B-A3B-UD-IQ4_NL-00002-of-00002.gguf`** (11.5 GB): Holds the n-gram table, which `llama.cpp` finds automatically in the same folder and loads lazily from disk.
- **`mmproj-BF16.gguf`** (903 MB): Provides the vision projector for multimodal inputs.

## How to tune CPU threads and micro-batch size

Before testing GPU caching or speculative decoding, I set a baseline for the CPU thread count and micro-batch size. Because the routed MoE experts run on the CPU while the attention layers stay on the GPU, those two settings control both your generation speed and how much VRAM remains free for longer context.

### Find the right thread count

My laptop's Intel Core i7-13650HX has 6 performance cores and 8 efficiency cores. To see whether using more threads speeds up the experts offloaded to the CPU, I ran `llama-bench` across 6, 8, 10, 12, and 14 threads with all 40 MoE layers kept in system RAM and the n-gram table loaded lazily from disk.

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

Doubling `--ubatch-size` from `512` to `1024` lifts prompt processing by 50% for only 0.11 GB of extra VRAM, while raising it to `2048` pushes prompt processing past 1,100 t/s at 5.45 GB of VRAM. Once you add MTP speculative decoding and a GPU MoE cache on longer prompts, `2048` leaves too little free memory on an 8 GB card. Starting with `--ubatch-size 512` preserves all 2.57 GB of free VRAM before turning on MTP or GPU caching, and `1024` remains viable when enough safety margin stays free.

::: tip Choose between prompt speed and free VRAM
If you run short tasks at a smaller `--ctx-size` or skip GPU expert caching, raise `--ubatch-size` to `1024` or `2048` for faster prompt processing. If you need as much free VRAM as possible for MTP speculative decoding and GPU MoE caching at 256K context, start at `--ubatch-size 512` and try `1024` only after measuring VRAM usage.
:::

## How to tune MTP speculative decoding and GPU MoE caching

After settling on `--threads 6` and `--ubatch-size 512`, you are left with 2.57 GB of free VRAM on an 8 GB GPU. You can spend that headroom on Multi-Token Prediction (MTP) speculative decoding and GPU MoE expert caching to push token generation faster. Since both features pull from the same memory budget, I tested them in `llama-cli` while sampling live VRAM and GPU utilization with `nvidia-smi`.

### Enable MTP speculative decoding

Mainstream Qwen4 GGUFs from Unsloth and [ggml-org](https://huggingface.co/ggml-org) include a built-in MTP head in the main model file so that you can enable speculative decoding without downloading a separate draft model. To get a clean baseline without random sampling noise, I ran a coding task with temperature set to zero at 256K `q4_0`, without GPU MoE caching.

```bash
llama-cli \
    --model ~/.cache/llama.cpp/Qwen4-35B-A3B-GGUF/UD-IQ4_NL/Qwen4-35B-A3B-UD-IQ4_NL-00001-of-00002.gguf \
    --n-gpu-layers 99 \
    --cpu-moe \
    --load-mode mmap \
    --lazy-mode on \
    --override-tensor per_layer_token_embd=CPU \
    --flash-attn on \
    --cache-type-k q4_0 \
    --cache-type-v q4_0 \
    --ctx-size 262144 \
    --ubatch-size 512 \
    --batch-size 2048 \
    --threads 6 \
    --temp 0.0 \
    --spec-type draft-mtp \
    --spec-draft-n-max 2
```

Comparing runs without MTP against drafting 1, 2, or 3 tokens per step shows both the speed gain and the extra VRAM cost.

| Draft tokens | Decode speed (t/s) |   Peak VRAM |
| -----------: | -----------------: | ----------: |
|      MTP off |               30.6 | **5.05 GB** |
|            1 |           **38.7** |     6.08 GB |
|            2 |               36.8 |     6.08 GB |
|            3 |               34.3 |     6.08 GB |

Enabling MTP adds 1.03 GB of VRAM for its own draft context and compute buffers. Without GPU MoE caching, drafting 1 token lifted decode from 30.6 t/s to 38.7 t/s, while drafting 2 or 3 tokens slowed down.

When a whole model fits on a GPU, verifying several draft tokens in one batch adds little overhead because weights stay in fast VRAM. When the routed experts live in system RAM instead, each extra draft token in the batch can activate different experts and force the CPU to pull more weights across the slower DDR5 memory bus.

That balance flips once you turn on GPU MoE caching in the next step. Keeping hot experts in VRAM makes verifying a larger batch cheaper, which is why the command above sets `--spec-draft-n-max 2`.

### Turn on GPU MoE caching without slowing down

`llama.cpp` provides `--moe-cache-mib` to keep frequently used routed experts on the GPU instead of reading them from system RAM. When I turned it on with default settings, generation speed dropped nearly in half until I set `--moe-cache-cpu-share` to run missed experts on the CPU.

| GPU cache (MiB) |   CPU fallback | Decode speed (t/s) |   Peak VRAM | Avg / peak GPU util |
| --------------: | -------------: | -----------------: | ----------: | ------------------: |
|               0 |              - |               36.8 | **6.08 GB** |           35% / 88% |
|             512 | 0.00 (default) |               20.1 |     6.57 GB |           88% / 98% |
|             512 |           1.00 |           **43.0** |     6.58 GB |           40% / 67% |

A 512 MiB cache holds only a small share of the routed experts. Because `--moe-cache-cpu-share` defaults to `0.00`, every cache miss forces `llama.cpp` to upload the missed expert over PCIe to the GPU and evict another one, which saturates the bus and spikes GPU utilization to 88%.

Setting `--moe-cache-cpu-share 1.0` keeps cache hits on the GPU and lets the CPU compute every cache miss in place from system RAM. That single flag flipped GPU MoE caching from a 45% slowdown (`20.1 t/s`) into a clear gain (`43.0 t/s`).

It also shows why high GPU utilization can be misleading. With default settings, utilization sat at 88% because the GPU stayed busy [thrashing](<https://en.wikipedia.org/wiki/Thrashing_(computer_science)>) over PCIe, whereas CPU fallback dropped utilization to 40% while more than doubling generation speed.

With hot experts cached in VRAM, drafting 2 tokens beats drafting 1 token on both short tasks (43.0 vs. 39.7 t/s) and 16K prompts (41.2 vs. 39.0 t/s) for the same VRAM footprint.

### Find the safe VRAM ceiling with a 16K-token stress test

On a short task generating 512 tokens, pushing `--moe-cache-mib` up to `1280` ran fine at 42.2 t/s and 7.34 GB of VRAM. Short tasks do not expose the peak allocations that appear under heavier prompts.

I used a 16K-token prompt because it triggers realistic memory allocations during prompt processing and still keeps all 10 test runs fast enough to finish. Running every configuration past 200K tokens would take hours, so I tested different GPU cache sizes across micro-batch sizes `512`, `1024`, and `2048` with `--spec-draft-n-max 2` and `--moe-cache-cpu-share 1.0` turned on. Once this quick test rules out the settings that crash or slow down, I test how the best setup scales all the way to 248K tokens in the next section.

| Micro-batch | GPU cache (MiB) | Prompt speed (t/s) | Decode speed (t/s) |   Peak VRAM |
| ----------: | --------------: | -----------------: | -----------------: | ----------: |
|         512 |               0 |              285.9 |               37.7 | **6.11 GB** |
|         512 |             512 |              295.3 |               41.2 |     6.59 GB |
|         512 |             768 |              298.8 |               41.9 |     6.84 GB |
|         512 |            1280 |              303.0 |               42.5 |     7.36 GB |
|         512 |            1536 |              306.5 |           **42.9** |     7.61 GB |
|         512 |            1664 |                  - |                  - |     7.62 GB |
|        1024 |             512 |              491.2 |               42.3 |     6.96 GB |
|        1024 |            1024 |              495.5 |               38.1 |     7.44 GB |
|        2048 |             256 |          **755.3** |               38.1 |     7.51 GB |
|        2048 |             512 |                  - |                  - |     7.61 GB |

A `-` in a speed column means that run ran out of GPU VRAM and crashed.

Two things stand out from these 16K-token results. First, pushing right up against the RTX 4070's 7.62 GB usable limit either causes a crash or slows down generation as VRAM fills up. Runs crashed at a micro-batch size of `512` with `1664` MiB of cache, and at `2048` with `512` MiB of cache. Even when a run finished, squeezing a `1024` MiB cache into a `1024` micro-batch dropped decode speed from 42.3 t/s down to 38.1 t/s.

Second, because `llama.cpp` keeps the compute buffer small enough, I was able to pair `--ubatch-size 1024` with `--moe-cache-mib 512` at 6.96 GB of VRAM. That setup still leaves 0.66 GB of safety margin below the limit, holds 42.3 t/s generation speed, and raises prompt processing from 295.3 t/s to 491.2 t/s compared to keeping `--ubatch-size` at `512`.

## How speed scales to 256K tokens

So far, the tuning tests gave me a balanced setup to work with. At 256K context with a `q4_0` cache, that means `--threads 6`, `--ubatch-size 1024`, `--moe-cache-mib 512` with `--moe-cache-cpu-share 1.0`, and `--spec-draft-n-max 2`. It fits inside 8 GB of VRAM and delivers fast prompt processing and generation on a 16K-token prompt.

Now I want to see how this setup holds up under heavier workloads. First, I will measure how speed and VRAM change as the context fills up toward the 256K limit. After that, I will tune a faster 128K profile and check how much headroom you need when working with images and video.

### Measure speed as the context fills up

At 16K tokens, the 256K `q4_0` setup above reached 491.2 t/s for prompt processing and 42.3 t/s for decode while VRAM usage peaked at 6.96 GB. To see whether those speeds hold up in longer sessions, I tested prompts at 64K, 128K, and 248K tokens and stopped short of the 256K limit so that the model still had room to reply.

| Context depth | Prompt speed (t/s) | Decode speed (t/s) |   Peak VRAM |
| ------------: | -----------------: | -----------------: | ----------: |
|    64K tokens |          **495.1** |           **41.1** | **6.96 GB** |
|   128K tokens |              487.5 |               38.2 |     6.98 GB |
|   248K tokens |              473.9 |               34.9 |     7.04 GB |

As the prompt grew from 16K to 248K tokens, VRAM usage only increased by 0.08 GB to 7.04 GB, which leaves 0.58 GB below the 7.62 GB limit. Prompt processing stayed steady between 473.9 t/s and 495.1 t/s, while generation speed gradually dropped from 42.3 t/s at 16K tokens to 34.9 t/s at 248K tokens as the context filled up.

Even though Qwen Sparse Attention only reads roughly 2,048 tokens per step across its 10 sparse layers, the learned indexer still has to scan and score every 4-token block in the prefix as the context grows. That extra scoring work slows generation down over long sessions, and if you push to 512K or 1M tokens on a GPU with more VRAM, expect that speed to keep trending downward.

### Tune a faster 128K profile

When your session fits inside 128K tokens, cutting the context window in half shrinks the compute and MTP draft buffers. That lets you upgrade to a `q8_0` cache and still free up 0.91 GB of VRAM compared to 256K `q4_0`. I tested whether raising `--moe-cache-mib` to `1024` or bumping `--ubatch-size` to `2048` works better on a 16K-token prompt with `--spec-draft-n-max 2` turned on.

| Micro-batch | GPU cache (MiB) | Prompt speed (t/s) | Decode speed (t/s) |   Peak VRAM |
| ----------: | --------------: | -----------------: | -----------------: | ----------: |
|        1024 |             512 |              494.5 |               41.9 | **6.05 GB** |
|        1024 |            1024 |              504.1 |           **42.4** |     6.54 GB |
|        2048 |             512 |          **788.5** |               39.9 |     6.56 GB |

Looking at the last two rows, both upgraded setups use almost the same VRAM at 6.54 GB and 6.56 GB, so choosing between them comes down to how well your agent harness keeps its prompt cache warm. When a harness keeps the prompt prefix stable across turns, `llama-server` reuses the KV cache and only evaluates new tokens, which makes the 42.4 t/s decode speed of `--ubatch-size 1024` and `--moe-cache-mib 1024` pay off across multi-step tool calls.

When a harness breaks the prefix cache between turns, prompt processing matters far more than a 2.5 t/s difference in decode speed. On a 60,000-token cold prompt, jumping from 504.1 t/s to 788.5 t/s with `--ubatch-size 2048` and `--moe-cache-mib 512` cuts your wait from 119 seconds down to 76 seconds. Losing 2.5 t/s on generation only adds 1.5 seconds per 1,000 output tokens, so you would need over 29,000 generated tokens without a cache miss to erase those 43 seconds saved up front.

Like in the 256K tests, I also checked how `--ubatch-size 1024` and `--moe-cache-mib 1024` scale near the top of the 128K window. On a 120K-token prompt, prompt speed stayed at 497.5 t/s while decode dropped to 38.3 t/s, and VRAM usage peaked at 6.57 GB.

### Adapt the parameters for multimodal inputs

When you pass images through the `mmproj-BF16.gguf` vision projector, your VRAM budget changes because encoding images loads the projector weights and needs extra memory to run it. When I kept MTP speculative decoding turned on at 256K `q4_0` with one `1920x1280` image, VRAM usage climbed to 7.61 GB and the run crashed out of memory.

To find settings that handle images as inputs reliably, I tested both the 128K `q8_0` and 256K `q4_0` profiles on a 16K-token prompt along with that same `1920x1280` image, with GPU MoE caching turned off.

| Context | Micro-batch | MTP | Prompt speed (t/s) | Decode speed (t/s) |   Peak VRAM |
| ------: | ----------: | --: | -----------------: | -----------------: | ----------: |
|    128K |         512 |  On |              295.0 |           **39.2** |     6.99 GB |
|    128K |        1024 |  On |          **467.1** |               36.4 |     7.22 GB |
|    256K |         512 | Off |              304.6 |               29.2 | **6.24 GB** |

At 128K context with MTP turned on, setting `--ubatch-size` to `512` generated tokens faster than `1024` and kept VRAM usage well below the 7.62 GB limit at 6.99 GB. When I turned on a `512` MiB GPU MoE cache here, a single-image run pushed VRAM usage to 7.48 GB and left almost no room for multi-image prompts.

At 256K context, turning MTP off drops memory usage to 6.24 GB while running at 304.6 t/s for prompt processing and 29.2 t/s for decode. With 1.38 GB of free VRAM remaining, you can pass multiple images as inputs without running close to the memory limit.

## How to stop Ubuntu from killing desktop apps

While running long-context benchmarks on a 32 GB laptop, Ubuntu forced background desktop apps to close even though `free -h` still showed over 20 GB of available memory.

Ubuntu defaults to `vm.swappiness=60` and a 4 GB `/swap.img` file. When `llama.cpp` maps 33.1 GB of model and n-gram files alongside an active desktop session, Linux moves idle application pages to swap so that it can keep more model pages warm in RAM cache. Once that 4 GB swap file crosses 90% usage, Ubuntu's `systemd-oomd` service steps in and terminates background applications.

I fixed this behavior with two changes before considering a RAM upgrade. First, I lowered `vm.swappiness` from `60` to `10` so that Linux drops cold file cache pages before pushing application memory into swap. Second, I expanded `/swap.img` from 4 GB to 16 GB so that several gigabytes of swapped idle pages stay well below the 90% limit.

```bash
# Lower swappiness right away and keep it across reboots
sudo sysctl -w vm.swappiness=10
echo "vm.swappiness=10" | sudo tee /etc/sysctl.d/99-swappiness.conf

# Resize /swap.img from 4 GB to 16 GB
sudo swapoff /swap.img
sudo fallocate -l 16G /swap.img
sudo chmod 600 /swap.img
sudo mkswap /swap.img
sudo swapon /swap.img
```

I checked `/etc/fstab` and confirmed that Ubuntu mounts `/swap.img` by file path rather than by UUID so that the larger swap file persists across reboots. After applying both changes, I checked memory usage during the 248K-token runs and saw `systemd-oomd` stop killing apps.

```bash
free -h
```

```output
               total        used        free      shared  buff/cache   available
Mem:            30Gi       7.0Gi       1.7Gi       1.1Gi        23Gi        23Gi
Swap:           15Gi       7.1Gi       8.9Gi
```

::: info Should you upgrade from 32 GB to 64 GB of RAM?
Before buying new memory sticks, check whether your machine runs single-channel or dual-channel memory with `sudo dmidecode -t memory | grep -E "Size:|Locator:|Speed:"`. My laptop already runs dual-channel 2x16 GB DDR5-4800, which is the fastest memory speed the CPU supports.

Moving to 2x32 GB DDR5-4800 keeps the exact same memory bandwidth, which means CPU MoE generation speed stays unchanged. Upgrading to 64 GB only makes sense if you run heavy Docker stacks or multiple IDEs alongside Qwen4, or if you plan to run larger models later.
:::

## Final server configurations

In day-to-day coding, I ended up keeping two vision-enabled `llama-server` profiles instead of text-only setups. Even when most of your work is code, being able to drop in a screenshot of a UI layout or an error message without restarting the server is worth the small VRAM tradeoff.

I set `--parallel 1` because I am the only person using this machine and I do not run multiple agents at the same time on an 8 GB GPU. If you plan to handle more than one request in parallel, keep a close eye on VRAM and tighten `--ctx-size`, MTP, or GPU caching to stay under the limit. Both profiles also use `--threads 6` from the baseline tests along with Qwen4's recommended sampling flags for thinking mode.

### Daily fast profile at 128K context

This is my default setup for everyday work under 128K tokens. It keeps `q8_0` cache precision, enables MTP speculative decoding for fast generation, and leaves enough VRAM for images.

```bash
llama-server \
    --model ~/.cache/llama.cpp/Qwen4-35B-A3B-GGUF/UD-IQ4_NL/Qwen4-35B-A3B-UD-IQ4_NL-00001-of-00002.gguf \
    --mmproj ~/.cache/llama.cpp/Qwen4-35B-A3B-GGUF/mmproj-BF16.gguf \
    --n-gpu-layers 99 \
    --cpu-moe \
    --load-mode mmap \
    --lazy-mode on \
    --override-tensor per_layer_token_embd=CPU \
    --flash-attn on \
    --cache-type-k q8_0 \
    --cache-type-v q8_0 \
    --ctx-size 131072 \
    --batch-size 2048 \
    --ubatch-size 512 \
    --threads 6 \
    --parallel 1 \
    --spec-type draft-mtp \
    --spec-draft-n-max 2 \
    --jinja \
    --reasoning on \
    --reasoning-effort high \
    --temp 1.0 \
    --top-p 0.95 \
    --top-k 20 \
    --min-p 0.0 \
    --presence-penalty 0.0 \
    --port 8080
```

### Long-context profile at 256K context

When a session grows past 128K tokens, I switch to this 256K profile with `q4_0` cache and MTP turned off so that images still fit safely in 8 GB of VRAM.

```bash
llama-server \
    --model ~/.cache/llama.cpp/Qwen4-35B-A3B-GGUF/UD-IQ4_NL/Qwen4-35B-A3B-UD-IQ4_NL-00001-of-00002.gguf \
    --mmproj ~/.cache/llama.cpp/Qwen4-35B-A3B-GGUF/mmproj-BF16.gguf \
    --n-gpu-layers 99 \
    --cpu-moe \
    --load-mode mmap \
    --lazy-mode on \
    --override-tensor per_layer_token_embd=CPU \
    --flash-attn on \
    --cache-type-k q4_0 \
    --cache-type-v q4_0 \
    --ctx-size 262144 \
    --batch-size 2048 \
    --ubatch-size 512 \
    --threads 6 \
    --parallel 1 \
    --jinja \
    --reasoning on \
    --reasoning-effort high \
    --temp 1.0 \
    --top-p 0.95 \
    --top-k 20 \
    --min-p 0.0 \
    --presence-penalty 0.0 \
    --port 8080
```

### Switch to text-only setups

If you never pass images or video to the model, remove the `--mmproj` flag from either command and spend that recovered VRAM on speed instead:

- **128K text-only:** Raise `--ubatch-size` to `1024` and add `--moe-cache-mib 1024 --moe-cache-cpu-share 1.0` for maximum generation speed, or raise `--ubatch-size` to `2048` with `--moe-cache-mib 512 --moe-cache-cpu-share 1.0` for faster cold prompt processing.
- **256K text-only:** Raise `--ubatch-size` to `1024` and add `--spec-type draft-mtp --spec-draft-n-max 2 --moe-cache-mib 512 --moe-cache-cpu-share 1.0` to get fast speculative decoding across the full 256K window.

## Conclusion

Seeing the Qwen team release Qwen4-35B-A3B was genuinely exciting for anyone running local models on modest hardware. Instead of sticking with slow dense models when you only have 8 GB of VRAM, this MoE design paired with an n-gram table makes a capable coding model practical on a regular laptop.

Getting to reliable daily profiles meant working through each bottleneck in order. First, the model splits naturally across GPU VRAM, system RAM, and SSD storage, and a 4-bit quantization like `UD-IQ4_NL` fits comfortably inside 32 GB of RAM. From there, I matched CPU threads to the performance cores, balanced micro-batch size against free VRAM, and unlocked faster generation by pairing MTP speculative decoding with GPU MoE caching.

Once those pieces worked on 16K-token tests, I checked how speed scales toward 256K tokens, adapted the settings for images and video, and tuned Ubuntu's swap configuration so that background apps stay alive during long sessions.

If you tune Qwen4-35B-A3B on similar hardware, keep four rules in mind:

- **Match CPU threads to performance cores:** Six threads saturate dual-channel DDR5 memory bandwidth without fighting background desktop apps.
- **Keep `--moe-cache-cpu-share 1.0` with `--moe-cache-mib`:** Letting the CPU compute cache misses directly from system RAM avoids saturating PCIe transfers.
- **Drop `--mmproj` when you do not need images:** Reclaiming projector VRAM lets you enable MTP speculative decoding at 256K context or raise `--ubatch-size` for faster prompt processing.
- **Tune swap before buying RAM:** Lowering `vm.swappiness` to `10` and expanding `/swap.img` to 16 GB stops `systemd-oomd` from closing desktop apps when mapping 33.1 GB of model weights.
