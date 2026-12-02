---
title: "Edge AI and TinyML, Explained: How a Neural Network Fits on a Chip With 256 KB of Memory"
category: Machine Learning
tags: [Edge AI, TinyML, Quantization, Microcontrollers, LiteRT, Embedded ML]
excerpt: "Your phone listens for its wake word all day without sending a second of audio to the cloud. The trick is a tiny neural network on a low-power chip. How edge AI and TinyML work, one animated figure at a time: why run models on devices, what a microcontroller can hold, int8 quantization, depthwise separable convolutions, always-on cascades, and a real model squeezed into 41 KB."
description: "A visual, step-by-step introduction to edge AI and TinyML: cloud versus edge versus microcontrollers, the reasons to run AI on devices, flash, SRAM and the tensor arena, the TinyML workflow, int8 quantization with scales and zero points, integer-only inference, the energy cost of arithmetic and memory, depthwise separable convolutions, pruning and distillation, always-on cascades and battery budgets, a tested TensorFlow and LiteRT example measured under LiteRT for Microcontrollers, and the 2026 toolchain."
image: https://images.unsplash.com/photo-1592659762303-90081d34b277?q=80&w=1600&auto=format&fit=crop
image_alt: "A dark circuit board with gold contact pads around an empty chip footprint: a small square waiting for a tiny processor"
math: true
---

Say "Hey Siri" across the room and an iPhone wakes up. It was listening the whole time, but it was not streaming your living room to a data centre. That would drain the battery in hours, use mobile data all day and send everything you say to a server. Instead, as Apple's engineers have described, a small, low-power helper chip called the Always On Processor has access to the microphone and runs a small neural network whose only job is to notice the trigger phrase. Only when it fires does the phone wake its main processor and start doing anything expensive.

That is **edge AI**: running a model on the device where the data is produced, instead of sending the data somewhere else to be processed. It covers your phone blurring the background of a video call, a car spotting a pedestrian, and a factory camera checking welds without an internet connection.

At the far end of edge AI sits **TinyML**: machine learning on **microcontrollers**, the cheap, low-power chips inside washing machines, fitness bands, smoke alarms and remote controls. These chips have a few hundred kilobytes of memory, run on milliwatts and cost a few dollars. A modern AI accelerator in a data centre has about 300,000 times more memory than the board this post is built around. And yet a well-designed neural network can recognise a spoken word, a gesture, a failing motor or a person in a camera frame on one of these chips, for months on a small battery.

This post explains how. It starts with where models can run and why you would bother moving them out of the cloud, then opens up a microcontroller to see what it can hold. From there it covers the full workflow and the main ways to make a model small: quantization, efficient layers, pruning and distillation. Then it shows the always-on cascade behind every wake word, and finally trains a real model, squeezes it to 41 KB and measures it under the same interpreter that runs on the chip.

You do not need to know anything about embedded systems to follow along. If you have trained a neural network in Python, you have enough. Figures animate when they scroll into view: hover them for details and use **replay** to watch again. Figures with step buttons underneath walk through a process; press **play**, or click the steps at your own pace. Every number about the example model comes from actually running the code in section 8 with TensorFlow 2.22 and LiteRT 2.4.1, and from running the converted model under LiteRT for Microcontrollers, the same C++ interpreter that runs on the chip, compiled for a laptop.
{: .callout}

## 1. Cloud, edge and tiny: where a model can run

The same neural network can run in very different places. At one end is a rack of GPUs in a data centre; at the other is a chip smaller than your fingernail. In between are laptops, phones, single-board computers such as the Raspberry Pi, and "edge servers" that sit in a shop or a factory rather than in a cloud region.

What changes along the way is how much the model is allowed to use: memory, compute and, above all, power. Here is the memory alone, on a logarithmic scale where each grid line is ten times the one before:

{::nomarkdown}
<figure class="viz" id="fig-memory">
<div class="viz-head"><span class="viz-label">FIG. 1 // HOW MUCH MEMORY A MODEL GETS</span></div>
<div class="viz-scroll">
<svg viewBox="0 0 760 340" role="img" aria-labelledby="fig-memory-t fig-memory-d">
<title id="fig-memory-t">Working memory available on different devices, logarithmic scale</title>
<desc id="fig-memory-d">A data-centre GPU, the NVIDIA H100, has 80 GB of memory. A typical laptop has 16 GB, a phone 8 GB and the 8 GB model of the Raspberry Pi 5 8 GB. Microcontrollers have far less: the STM32N6 has 4.2 MB of on-chip RAM, the ESP32-S3 512 KB and the Arduino Nano 33 BLE Sense 256 KB. The GPU has about 300,000 times the memory of the Arduino.</desc>
<rect class="win0" x="300" y="22" width="126.7" height="282"/>
<text class="tm ta" x="306" y="14">TINYML</text>
<line class="grid-strong" x1="300" y1="22" x2="300" y2="304"/>
<line class="grid" x1="363.3" y1="22" x2="363.3" y2="304"/>
<line class="grid" x1="426.7" y1="22" x2="426.7" y2="304"/>
<line class="grid" x1="490" y1="22" x2="490" y2="304"/>
<line class="grid" x1="553.3" y1="22" x2="553.3" y2="304"/>
<line class="grid" x1="616.7" y1="22" x2="616.7" y2="304"/>
<line class="grid" x1="680" y1="22" x2="680" y2="304"/>
<text class="axis" x="300" y="322" text-anchor="middle">100 KB</text>
<text class="axis" x="363.3" y="322" text-anchor="middle">1 MB</text>
<text class="axis" x="426.7" y="322" text-anchor="middle">10 MB</text>
<text class="axis" x="490" y="322" text-anchor="middle">100 MB</text>
<text class="axis" x="553.3" y="322" text-anchor="middle">1 GB</text>
<text class="axis" x="616.7" y="322" text-anchor="middle">10 GB</text>
<text class="axis" x="680" y="322" text-anchor="middle">100 GB</text>
<g class="row" tabindex="0" data-tip="80 GB" data-tip-sub="NVIDIA H100 (SXM): HBM3 memory, up to 700 W" aria-label="Data-centre GPU, 80 GB"><rect class="hit" x="12" y="24" width="736" height="36"/><text class="t" x="20" y="40">Data-centre GPU</text><text class="t2" x="20" y="56">NVIDIA H100 · up to 700 W</text><rect class="hn a-grow" x="300" y="32" width="373.9" height="20" rx="3" style="--d:0.10s"/><text class="axis" x="681.9" y="47" style="fill:var(--text-primary)">80 GB</text></g>
<g class="row" tabindex="0" data-tip="16 GB" data-tip-sub="a typical laptop, tens of watts" aria-label="Laptop, 16 GB"><rect class="hit" x="12" y="64" width="736" height="36"/><text class="t" x="20" y="80">Laptop</text><text class="t2" x="20" y="96">typical RAM · tens of watts</text><rect class="hn a-grow" x="300" y="72" width="331.6" height="20" rx="3" style="--d:0.22s"/><text class="axis" x="639.6" y="87" style="fill:var(--text-primary)">16 GB</text></g>
<g class="row" tabindex="0" data-tip="8 GB" data-tip-sub="a typical phone, a few watts" aria-label="Smartphone, 8 GB"><rect class="hit" x="12" y="104" width="736" height="36"/><text class="t" x="20" y="120">Smartphone</text><text class="t2" x="20" y="136">typical RAM · a few watts</text><rect class="hn a-grow" x="300" y="112" width="312.5" height="20" rx="3" style="--d:0.34s"/><text class="axis" x="620.5" y="127" style="fill:var(--text-primary)">8 GB</text></g>
<g class="row" tabindex="0" data-tip="8 GB" data-tip-sub="Raspberry Pi 5, 8 GB model: a Linux computer for a few watts" aria-label="Raspberry Pi 5, 8 GB"><rect class="hit" x="12" y="144" width="736" height="36"/><text class="t" x="20" y="160">Raspberry Pi 5</text><text class="t2" x="20" y="176">single-board computer · a few watts</text><rect class="hn a-grow" x="300" y="152" width="312.5" height="20" rx="3" style="--d:0.46s"/><text class="axis" x="620.5" y="167" style="fill:var(--text-primary)">8 GB</text></g>
<g class="row" tabindex="0" data-tip="4.2 MB" data-tip-sub="STM32N6: on-chip RAM, with a built-in neural accelerator" aria-label="STM32N6, 4.2 MB"><rect class="hit" x="12" y="184" width="736" height="36"/><text class="t" x="20" y="200">STM32N6</text><text class="t2" x="20" y="216">microcontroller with an NPU</text><rect class="s1 a-grow" x="300" y="192" width="102.8" height="20" rx="3" style="--d:0.58s"/><text class="axis" x="410.8" y="207" style="fill:var(--text-primary)">4.2 MB</text></g>
<g class="row" tabindex="0" data-tip="512 KB" data-tip-sub="ESP32-S3: SRAM on a Wi-Fi microcontroller" aria-label="ESP32-S3, 512 KB"><rect class="hit" x="12" y="224" width="736" height="36"/><text class="t" x="20" y="240">ESP32-S3</text><text class="t2" x="20" y="256">Wi-Fi microcontroller</text><rect class="s1 a-grow" x="300" y="232" width="45.6" height="20" rx="3" style="--d:0.70s"/><text class="axis" x="353.6" y="247" style="fill:var(--text-primary)">512 KB</text></g>
<g class="row" tabindex="0" data-tip="256 KB" data-tip-sub="Arduino Nano 33 BLE Sense: nRF52840, runs on milliwatts" aria-label="Arduino Nano 33 BLE Sense, 256 KB"><rect class="hit" x="12" y="264" width="736" height="36"/><text class="t" x="20" y="280">Arduino Nano 33 BLE Sense</text><text class="t2" x="20" y="296">nRF52840 · milliwatts</text><rect class="s1 a-grow" x="300" y="272" width="26.5" height="20" rx="3" style="--d:0.82s"/><text class="axis" x="334.5" y="287" style="fill:var(--text-primary)">256 KB</text></g>
</svg>
</div>
<figcaption>Working memory (RAM) on seven devices, on a log scale. The amber bars are microcontrollers, the territory of TinyML. Power follows the same pattern: hundreds of watts at the top, milliwatts at the bottom. Hover a bar for details.</figcaption>
</figure>
{:/nomarkdown}

The words people use for these places overlap, but a useful split is:

- **Cloud AI**: the model runs in a data centre. Your device sends the data over the network and gets an answer back. This is how most chat assistants work.
- **Edge AI**: the model runs on or near the device that produces the data: a phone, a laptop, a camera, a car, a box on a factory wall. The data does not leave the building.
- **TinyML**: the smallest kind of edge AI. The model runs on a microcontroller, usually with no operating system, using kilobytes of memory and milliwatts of power.

The jump from a phone to a microcontroller is bigger than it looks. A phone has gigabytes of memory, an operating system and often a dedicated neural processing unit (NPU). A microcontroller may have 256 KB of RAM in total, shared by your program, the sensor buffers and the model. That is less memory than this web page uses in your browser.

<div class="key-idea">
  <span class="key-label">In one sentence</span>
  <p>Edge AI moves the model to the data instead of moving the data to the model, and TinyML pushes that idea all the way down to chips that cost a few dollars and run for months on a battery.</p>
</div>

## 2. Why not just send everything to the cloud?

The cloud has enormous models and no battery to worry about, so why squeeze a model onto a device at all? Engineers in this field often answer with an acronym, **BLERP**, popularised by Jeff Bier of the Edge AI and Vision Alliance:

<div class="icon-grid">
  <div class="icon-card">{% include icon.html name="network" %}<strong>Bandwidth</strong><span>A camera produces megabytes per second. Sending all of it costs data and radio time; sending only "person at the door, 07:42" costs almost nothing.</span></div>
  <div class="icon-card">{% include icon.html name="clock" %}<strong>Latency</strong><span>A round trip to a data centre takes tens to hundreds of milliseconds. A car braking or a robot arm stopping cannot wait for the network.</span></div>
  <div class="icon-card">{% include icon.html name="calculator" %}<strong>Economics</strong><span>Cloud inference is billed per request, forever. Inference on a chip you already paid for costs nothing per prediction.</span></div>
  <div class="icon-card">{% include icon.html name="wifi-off" %}<strong>Reliability</strong><span>A device in a field, a mine, a ship or a village with patchy coverage keeps working when the connection drops.</span></div>
  <div class="icon-card">{% include icon.html name="lock" %}<strong>Privacy</strong><span>Audio, video and health data that never leave the device cannot leak from a server, and are easier to handle under data protection rules.</span></div>
  <div class="icon-card">{% include icon.html name="battery" %}<strong>Energy</strong><span>Not in the acronym, but central to TinyML: switching on a radio to transmit typically costs far more energy than computing an answer locally.</span></div>
</div>

The last point deserves a closer look. Many sensors produce far more data than anyone could ever transmit or store, and most of it is thrown away unread. Pete Warden, one of the people who started TinyML at Google, made this argument in 2018: the cheapest way to use sensor data is to interpret it right where it is captured and send only the conclusion. A vibration sensor on a motor does not need to upload a waveform every second. It needs to say, once, "this bearing sounds like it is failing".

None of this means the cloud is going away. Training still happens on big machines, and the hardest questions still go to the biggest models. In practice the two work together: a small model on the device handles the common case and decides when something is worth sending upstream. Section 7 shows this pattern, called a **cascade**, in detail.

## 3. Meet the microcontroller

A **microcontroller** (MCU) is a whole small computer on one chip: a processor core, memory and the circuits that talk to sensors, buttons and radios. Billions are made every year. The ones used for TinyML are usually 32-bit Arm Cortex-M cores (or similar RISC-V and Xtensa cores) running at tens to hundreds of megahertz.

Here are a few boards people actually use to learn and build TinyML:

{::nomarkdown}
<div class="table-wrap">
  <table>
    <thead>
      <tr><th>Board</th><th>Processor</th><th>RAM</th><th>Flash</th><th>Good for</th></tr>
    </thead>
    <tbody>
      <tr><td>Arduino Nano 33 BLE Sense</td><td>Cortex-M4F, 64 MHz</td><td>256 KB</td><td>1 MB</td><td>Learning: microphone and motion sensors built in</td></tr>
      <tr><td>Raspberry Pi Pico 2</td><td>2 × Cortex-M33, 150 MHz</td><td>520 KB</td><td>4 MB</td><td>Cheap experiments with your own sensors</td></tr>
      <tr><td>ESP32-S3 boards</td><td>2 × Xtensa LX7, 240 MHz</td><td>512 KB + PSRAM</td><td>4–16 MB</td><td>Camera projects, Wi-Fi devices</td></tr>
      <tr><td>STM32N6 boards</td><td>Cortex-M55, 800 MHz + NPU</td><td>4.2 MB</td><td>external</td><td>Real-time vision</td></tr>
    </tbody>
  </table>
</div>
{:/nomarkdown}

Two kinds of memory matter, and the difference shapes everything about TinyML:

- **Flash** is like a tiny SSD. It keeps its contents with the power off, it is relatively large (usually 1 to 16 MB) and it is slow to write but fine to read. Your program lives here, and so do the model's **weights**, because they never change after training.
- **SRAM** is the working memory. It is fast, it loses everything when the power goes, and it is small: typically 256 KB to 1 MB. The model's **activations**, the intermediate results that flow from layer to layer during one prediction, live here, along with everything else your program is doing.

There is also no operating system to lean on in most TinyML projects: no files, no processes, often no `malloc`. The inference library is handed one fixed block of SRAM, called the **tensor arena**, at start-up, and it must fit every activation of the model into that block for the whole life of the device. Here is what that looks like at scale on a 256 KB board, with the real numbers from the model built in section 8:

{::nomarkdown}
<figure class="viz" id="fig-mcu">
<div class="viz-head"><span class="viz-label">FIG. 2 // INSIDE A 256 KB MICROCONTROLLER</span></div>
<div class="viz-scroll">
<svg viewBox="0 0 760 316" role="img" aria-labelledby="fig-mcu-t fig-mcu-d">
<title id="fig-mcu-t">Flash and SRAM on an Arduino Nano 33 BLE Sense, drawn to scale</title>
<desc id="fig-mcu-d">Flash, 1 MB, holds the program and the model: the int8 digit model from this post takes 41 KB of it. SRAM, 256 KB, holds the tensor arena: the model needs 16.7 KB of it. Below, drawn to the same scale, a single 224 by 224 colour photo stored as float32 takes 588 KB, more than twice the entire SRAM.</desc>
<g class="a-in" style="--d:0.05s"><text class="tm ta" x="40" y="28">FLASH · 1 MB · KEEPS ITS CONTENTS WITHOUT POWER</text><rect class="n" x="40" y="38" width="614.4" height="34" rx="6"/><text class="t2" x="78" y="60">program code, the inference library, free space</text></g>
<g class="a-in" style="--d:0.35s" tabindex="0" data-tip="Model: 41,456 bytes" data-tip-sub="the int8 digit model from section 8, read straight from flash" aria-label="Model weights in flash, 41 KB"><rect class="s1" x="40" y="38" width="24.3" height="34" rx="3"/><line class="ln" x1="52" y1="72" x2="52" y2="88"/><text class="t" x="40" y="104">The model: 41 KB, int8</text></g>
<g class="a-in" style="--d:0.65s"><text class="tm ta" x="40" y="146">SRAM · 256 KB · WORKING MEMORY, LOST WITHOUT POWER</text><rect class="n" x="40" y="156" width="153.6" height="34" rx="6"/><text class="t2" x="58" y="178">stack, buffers, …</text></g>
<g class="a-in" style="--d:0.95s" tabindex="0" data-tip="Tensor arena: 16,704 bytes" data-tip-sub="measured under LiteRT for Microcontrollers: 9,408 for activations, 7,296 for bookkeeping" aria-label="Tensor arena in SRAM, 16.7 KB"><rect class="s1" x="40" y="156" width="9.8" height="34" rx="3"/><line class="ln" x1="45" y1="190" x2="45" y2="206"/><text class="t" x="40" y="222">The tensor arena: 16.7 KB</text></g>
<g class="a-in" style="--d:1.35s"><text class="tm" x="40" y="258" style="fill:#e0736d">ONE 224 × 224 COLOUR PHOTO AS FLOAT32 · 588 KB</text><rect class="bad-dot" x="40" y="268" width="352.8" height="22" rx="4" style="stroke-width:1.2"/><line class="cut" x1="193.6" y1="152" x2="193.6" y2="194"/><line class="cut" x1="193.6" y1="264" x2="193.6" y2="296"/><text class="t2" x="200" y="306">SRAM ends here</text><text class="t2" x="406" y="284">2.3 times the whole SRAM, before the model does anything</text></g>
</svg>
</div>
<figcaption>Flash and SRAM on a 256 KB board, drawn to scale. The weights sit in flash and are read in place; only the activations need SRAM. A single ordinary photo, stored the way a desktop pipeline would store it, does not fit at all.</figcaption>
</figure>
{:/nomarkdown}

That last bar explains why TinyML models look the way they do. They take small inputs (a 96 × 96 greyscale frame instead of a 224 × 224 colour photo, one second of audio turned into a small spectrogram), they store numbers in 8 bits instead of 32, and they are designed so that the activations alive at any one moment stay small.

<div class="key-idea">
  <span class="key-label">Remember</span>
  <p>On a microcontroller, weights live in flash and activations live in SRAM. The model's file size and its peak working memory are two different limits, and you have to fit both.</p>
</div>

## 4. The TinyML workflow, from data to device

A microcontroller cannot train a neural network of any useful size. (Research systems such as MCUNet's tiny training engine can fine-tune parts of a network in 256 KB, but that is the exception.) So the work splits in two: everything heavy happens on your computer or in the cloud, and the device only runs the finished, shrunken model. Step through the six stages:

{::nomarkdown}
<figure class="viz viz-steps" id="fig-flow" data-dur="4200">
<div class="viz-head"><span class="viz-label">FIG. 3 // FROM DATA TO DEVICE IN SIX STEPS</span></div>
<div class="viz-scroll">
<svg viewBox="0 0 760 236" role="img" aria-labelledby="fig-flow-t fig-flow-d">
<title id="fig-flow-t">The TinyML workflow</title>
<desc id="fig-flow-d">Six stages in a row. On your computer: collect data, train a float32 model, shrink it with quantization, convert it to a LiteRT flatbuffer and a C array. On the device: deploy it in the firmware, and measure accuracy, speed, memory and energy on the real board, then loop back to collecting more data.</desc>
<defs><marker id="fig-flow-a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M0 1L9 5L0 9z" fill="#d4a03c"/></marker><marker id="fig-flow-m" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M0 1L9 5L0 9z" fill="#6f675a"/></marker></defs>
<text class="tm ta" x="8" y="22">ON YOUR COMPUTER</text>
<line class="guide" x1="8" y1="32" x2="502" y2="32"/>
<text class="tm ta" x="520" y="22">ON THE DEVICE</text>
<line class="guide" x1="520" y1="32" x2="758" y2="32"/>
<rect class="n" x="8" y="46" width="110" height="76" rx="10"/><rect class="n-acc is-off" x="8" y="46" width="110" height="76" rx="10" data-on="0"/><text class="tm" x="20" y="66">01</text><text class="t" x="20" y="88">Collect</text><text class="t2" x="20" y="106">labelled data</text>
<line class="ln" x1="118" y1="84" x2="134" y2="84" marker-end="url(#fig-flow-m)"/>
<rect class="n" x="136" y="46" width="110" height="76" rx="10"/><rect class="n-acc is-off" x="136" y="46" width="110" height="76" rx="10" data-on="1"/><text class="tm" x="148" y="66">02</text><text class="t" x="148" y="88">Train</text><text class="t2" x="148" y="106">float32, full size</text>
<line class="ln" x1="246" y1="84" x2="262" y2="84" marker-end="url(#fig-flow-m)"/>
<rect class="n" x="264" y="46" width="110" height="76" rx="10"/><rect class="n-acc is-off" x="264" y="46" width="110" height="76" rx="10" data-on="2"/><text class="tm" x="276" y="66">03</text><text class="t" x="276" y="88">Shrink</text><text class="t2" x="276" y="106">quantize to int8</text>
<line class="ln" x1="374" y1="84" x2="390" y2="84" marker-end="url(#fig-flow-m)"/>
<rect class="n" x="392" y="46" width="110" height="76" rx="10"/><rect class="n-acc is-off" x="392" y="46" width="110" height="76" rx="10" data-on="3"/><text class="tm" x="404" y="66">04</text><text class="t" x="404" y="88">Convert</text><text class="t2" x="404" y="106">.tflite → C array</text>
<line class="ln" x1="502" y1="84" x2="518" y2="84" marker-end="url(#fig-flow-m)"/>
<rect class="n" x="520" y="46" width="110" height="76" rx="10"/><rect class="n-acc is-off" x="520" y="46" width="110" height="76" rx="10" data-on="4"/><text class="tm" x="532" y="66">05</text><text class="t" x="532" y="88">Deploy</text><text class="t2" x="532" y="106">build and flash</text>
<line class="ln" x1="630" y1="84" x2="646" y2="84" marker-end="url(#fig-flow-m)"/>
<rect class="n" x="648" y="46" width="110" height="76" rx="10"/><rect class="n-acc" x="648" y="46" width="110" height="76" rx="10" data-on="5"/><text class="tm" x="660" y="66">06</text><text class="t" x="660" y="88">Measure</text><text class="t2" x="660" y="106">on the real board</text>
<path class="flow" d="M703 122 V140 H63 V128" marker-end="url(#fig-flow-a)" data-on="5"/>
<text class="tm ta" x="8" y="176">WHAT YOU HAVE AFTER THIS STEP</text>
<text class="t" x="8" y="200" data-text="[&quot;60,000 labelled images of handwritten digits&quot;, &quot;digits.keras: 19,786 parameters, 98.30% test accuracy&quot;, &quot;int8 weights and activations, calibrated on 500 images&quot;, &quot;digits_int8.tflite, 41,456 bytes, written out as a C array&quot;, &quot;firmware holding the model, the runtime and a 16.7 KB arena&quot;, &quot;accuracy, speed, memory and energy, measured on the board&quot;]">accuracy, speed, memory and energy, measured on the board</text>
<text class="t2" x="8" y="220" data-text="[&quot;For a real product: your own sensor, your own conditions, your own labels&quot;, &quot;Float32 weights, trained in about seven minutes on a laptop CPU&quot;, &quot;Test accuracy after quantization: 98.28%&quot;, &quot;The array is compiled into the program and stored in flash&quot;, &quot;No operating system, no files, no memory allocated at run time&quot;, &quot;Then collect the cases it gets wrong, and go round again&quot;]">Then collect the cases it gets wrong, and go round again</text>
</svg>
</div>
<div class="viz-ctl" role="group" aria-label="Workflow steps"><button type="button" data-go="0" data-note="Collect data from the sensor the device will actually use, in the conditions it will actually see. A keyword spotter trained on studio recordings will struggle next to a ceiling fan. This step decides more about the final accuracy than any model trick." aria-pressed="false">1 · Collect</button><button type="button" data-go="1" data-note="Train an ordinary float32 model with Keras or PyTorch on your laptop or in the cloud. Choose an architecture that is already small, because the following steps can shrink a model by about four times, not a hundred." aria-pressed="false">2 · Train</button><button type="button" data-go="2" data-note="Shrink the model, mainly by quantizing its weights and activations from 32-bit floats to 8-bit integers. A few hundred real inputs are used to measure the range of every activation. Section 5 shows exactly how." aria-pressed="false">3 · Shrink</button><button type="button" data-go="3" data-note="Convert the model into a LiteRT flatbuffer: one file holding the graph, the weights and the quantization parameters. Then dump its bytes as a C array, because the device has no file system to load it from." aria-pressed="false">4 · Convert</button><button type="button" data-go="4" data-note="Compile the array into your firmware next to the inference library, and flash it onto the board. At start-up the interpreter plans every activation into one fixed block of SRAM, the tensor arena." aria-pressed="false">5 · Deploy</button><button type="button" data-go="5" data-note="Measure on the real board: accuracy on real inputs, time per inference, peak memory and energy. The numbers on your laptop are only an estimate. What you learn here sends you back to step 1." aria-pressed="true">6 · Measure</button></div>
<p class="viz-note" aria-live="polite">Measure on the real board: accuracy on real inputs, time per inference, peak memory and energy. The numbers on your laptop are only an estimate. What you learn here sends you back to step 1.</p>
<figcaption>The TinyML workflow. The first four steps happen on an ordinary computer; only the finished model goes to the device. The text under the boxes shows what each step produced for the model in section 8.</figcaption>
</figure>
{:/nomarkdown}

Notice where the hard limits bite. Steps 1 and 2 are ordinary machine learning, and everything you know about good datasets, honest validation splits and strong baselines still applies. Step 3 is where TinyML differs from the rest of deep learning, so the next two sections are about it.

## 5. Shrinking a model, part 1: quantization

A freshly trained network stores every weight as a 32-bit floating-point number (**float32**). That is four bytes per weight, and the precision is far more than the network needs. **Quantization** stores the same numbers as 8-bit integers (**int8**) instead: one byte each, four times smaller, and much cheaper to compute with.

### The idea: relabel the number line

An int8 can only hold the 256 whole numbers from −128 to 127. To use them for real-valued weights, you pick the range of values you need to cover, cut it into 255 equal steps and give each step a whole number. Two numbers describe the mapping:

- the **scale** $$s$$: how much one integer step is worth in real terms;
- the **zero point** $$z$$: the integer that stands for the real value 0.

Every real value $$x$$ is then stored as an integer $$q$$, and read back as:

$$x \approx s\,(q - z), \qquad q = \operatorname{round}(x / s) + z$$

This is called **affine** (or asymmetric) quantization. Here it is in a few lines of NumPy, on eight made-up weights:

```python
import numpy as np

# Eight float32 weights, the kind a trained layer might hold
w = np.array([-0.73, -0.41, -0.08, 0.05, 0.19, 0.33, 0.58, 0.96], dtype=np.float32)

def quant_params(lo, hi, qmin=-128, qmax=127):
    lo, hi = min(lo, 0.0), max(hi, 0.0)          # the range must contain 0
    scale = (hi - lo) / (qmax - qmin)            # real-valued size of one integer step
    zero_point = int(round(qmin - lo / scale))   # the integer that stands for 0.0
    return scale, zero_point

def quantize(x, scale, zp):
    return np.clip(np.round(x / scale) + zp, -128, 127).astype(np.int8)

def dequantize(q, scale, zp):
    return scale * (q.astype(np.int32) - zp)

scale, zp = quant_params(w.min(), w.max())
q = quantize(w, scale, zp)
w_hat = dequantize(q, scale, zp)

print(f"scale = {scale:.6f}   zero_point = {zp}")
for x, qi, xh in zip(w, q, w_hat):
    print(f"{x:6.2f} -> {qi:5d} -> {xh:8.5f}   error {xh - x:+.5f}")
print(f"max error = {np.abs(w_hat - w).max():.5f}  (half a step = {scale / 2:.5f})")
```

```text
scale = 0.006627   zero_point = -18
 -0.73 ->  -128 -> -0.72902   error +0.00098
 -0.41 ->   -80 -> -0.41090   error -0.00090
 -0.08 ->   -30 -> -0.07953   error +0.00047
  0.05 ->   -10 ->  0.05302   error +0.00302
  0.19 ->    11 ->  0.19220   error +0.00220
  0.33 ->    32 ->  0.33137   error +0.00137
  0.58 ->    70 ->  0.58322   error +0.00322
  0.96 ->   127 ->  0.96098   error +0.00098
max error = 0.00322  (half a step = 0.00331)
```

The same thing as a picture, one step at a time:

{::nomarkdown}
<figure class="viz viz-steps" id="fig-quant" data-dur="4200">
<div class="viz-head"><span class="viz-label">FIG. 4 // FROM FLOAT32 TO INT8</span></div>
<div class="viz-scroll">
<svg viewBox="0 0 760 400" role="img" aria-labelledby="fig-quant-t fig-quant-d">
<title id="fig-quant-t">Quantizing eight weights to int8</title>
<desc id="fig-quant-d">Eight float weights between minus 0.73 and 0.96 sit on a real number line. Their range, 1.69 wide, is cut into 255 steps of 0.00663. Each weight is mapped to the nearest whole number between minus 128 and 127; the real value 0 becomes the integer minus 18, the zero point. Zooming in near 0.05 shows that it snaps to the integer minus 10, which stands for 0.05302, an error of 0.003, less than half a step.</desc>
<defs><marker id="fig-quant-a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M0 1L9 5L0 9z" fill="#d4a03c"/></marker></defs>
<text class="tm ta" x="60" y="30">FLOAT32 · ANY REAL NUMBER · 4 BYTES EACH</text>
<line class="ln" x1="60" y1="100" x2="700" y2="100"/>
<line class="ln" x1="166.7" y1="96" x2="166.7" y2="104"/><text class="axis" x="166.7" y="120" text-anchor="middle">−0.5</text>
<line class="ln" x1="344.4" y1="96" x2="344.4" y2="104"/><text class="axis" x="344.4" y="120" text-anchor="middle">0</text>
<line class="ln" x1="522.2" y1="96" x2="522.2" y2="104"/><text class="axis" x="522.2" y="120" text-anchor="middle">0.5</text>
<g data-on="2+"><line class="guide" x1="84.9" y1="100" x2="85.2" y2="236"/><line class="guide" x1="198.7" y1="100" x2="198.4" y2="236"/><line class="guide" x1="316" y1="100" x2="316.2" y2="236"/><line class="guide" x1="362.2" y1="100" x2="363.3" y2="236"/><line class="guide" x1="412" y1="100" x2="412.8" y2="236"/><line class="guide" x1="461.8" y1="100" x2="462.3" y2="236"/><line class="guide" x1="550.7" y1="100" x2="551.8" y2="236"/><line class="guide" x1="685.7" y1="100" x2="686.1" y2="236"/></g>
<circle class="dot" cx="84.9" cy="100" r="5"/><text class="tk" x="84.9" y="84" text-anchor="middle">−0.73</text>
<circle class="dot" cx="198.7" cy="100" r="5"/><text class="tk" x="198.7" y="84" text-anchor="middle">−0.41</text>
<circle class="dot" cx="316" cy="100" r="5"/><text class="tk" x="316" y="84" text-anchor="middle">−0.08</text>
<circle class="dot" cx="362.2" cy="100" r="5"/><text class="tk" x="362.2" y="84" text-anchor="middle">0.05</text>
<circle class="dot" cx="412" cy="100" r="5"/><text class="tk" x="412" y="84" text-anchor="middle">0.19</text>
<circle class="dot" cx="461.8" cy="100" r="5"/><text class="tk" x="461.8" y="84" text-anchor="middle">0.33</text>
<circle class="dot" cx="550.7" cy="100" r="5"/><text class="tk" x="550.7" y="84" text-anchor="middle">0.58</text>
<circle class="dot" cx="685.7" cy="100" r="5"/><text class="tk" x="685.7" y="84" text-anchor="middle">0.96</text>
<g data-on="1+"><line class="hop" x1="84.9" y1="146" x2="685.7" y2="146" style="stroke-width:1.6"/><line class="hop" x1="84.9" y1="140" x2="84.9" y2="152" style="stroke-width:1.6"/><line class="hop" x1="685.7" y1="140" x2="685.7" y2="152" style="stroke-width:1.6"/><text class="t2" x="84.9" y="168">min −0.73</text><text class="t2" x="685.7" y="168" text-anchor="end">max 0.96</text><text class="t2 strong" x="385" y="168" text-anchor="middle">1.69 wide ÷ 255 steps → scale = 0.00663</text></g>
<g data-on="2+"><text class="tm ta" x="60" y="204">INT8 · 256 WHOLE NUMBERS · 1 BYTE EACH</text><text class="t2" x="700" y="204" text-anchor="end">x ≈ 0.00663 × (q + 18)</text><line class="ln" x1="60" y1="236" x2="700" y2="236"/>
<line class="ln" x1="85.2" y1="232" x2="85.2" y2="240"/><text class="axis" x="85.2" y="256" text-anchor="middle">−128</text>
<line class="ln" x1="236" y1="232" x2="236" y2="240"/><text class="axis" x="236" y="256" text-anchor="middle">−64</text>
<line class="ln" x1="387" y1="232" x2="387" y2="240"/><text class="axis" x="387" y="256" text-anchor="middle">0</text>
<line class="ln" x1="537.9" y1="232" x2="537.9" y2="240"/><text class="axis" x="537.9" y="256" text-anchor="middle">64</text>
<line class="ln" x1="686.1" y1="232" x2="686.1" y2="240"/><text class="axis" x="686.1" y="256" text-anchor="middle">127</text>
<circle class="q" cx="344.4" cy="236" r="4"/><text class="tm ta" x="344.4" y="274" text-anchor="middle">zero point −18 = 0.0</text>
<text class="tk" x="85.2" y="226" text-anchor="middle">−128</text><text class="tk" x="198.4" y="226" text-anchor="middle">−80</text><text class="tk" x="316.2" y="226" text-anchor="middle">−30</text><text class="tk" x="363.3" y="226" text-anchor="middle">−10</text><text class="tk" x="412.8" y="226" text-anchor="middle">11</text><text class="tk" x="462.3" y="226" text-anchor="middle">32</text><text class="tk" x="551.8" y="226" text-anchor="middle">70</text><text class="tk" x="686.1" y="226" text-anchor="middle">127</text></g>
<g data-on="3"><text class="t" x="60" y="316">Zoom in near 0.05</text><text class="t2" x="60" y="336">0.05 sits between two grid points.</text><text class="t2" x="60" y="354">It snaps to q = −10, which stands for 0.05302.</text><text class="t2" x="60" y="372">Error +0.0030: never more than half a step.</text>
<rect class="n" x="380" y="292" width="340" height="96" rx="10"/>
<line class="ln" x1="400" y1="352" x2="700" y2="352"/>
<line class="ln" x1="468.8" y1="346" x2="468.8" y2="358"/><text class="axis" x="468.8" y="376" text-anchor="middle">q = −11</text>
<line class="ln" x1="540.2" y1="346" x2="540.2" y2="358" style="stroke:#e8b84e;stroke-width:2"/><text class="axis" x="540.2" y="376" text-anchor="middle" style="fill:var(--text-primary)">−10</text>
<line class="ln" x1="611.6" y1="346" x2="611.6" y2="358"/><text class="axis" x="611.6" y="376" text-anchor="middle">−9</text>
<circle class="dot" cx="507.7" cy="330" r="5"/><text class="tk" x="507.7" y="314" text-anchor="middle">0.05</text>
<path class="drop" d="M512 333 Q530 338 538 347" marker-end="url(#fig-quant-a)"/>
<text class="tk dim" x="694" y="314" text-anchor="end">one step = 0.00663</text></g>
</svg>
</div>
<div class="viz-ctl" role="group" aria-label="Quantization steps"><button type="button" data-go="0" data-note="A layer's weights are ordinary real numbers. These eight span from −0.73 to 0.96, and each one takes four bytes as a float32." aria-pressed="false">1 · Float weights</button><button type="button" data-go="1" data-note="Find the range to cover: from the smallest to the largest value, stretched if needed so that it includes zero. Cut it into 255 equal steps. Each step is the scale: here 0.00663." aria-pressed="false">2 · Pick the range</button><button type="button" data-go="2" data-note="Give every step a whole number from −128 to 127, and store each weight as the nearest one. Zero lands exactly on the integer −18, the zero point, so a real 0 (from padding or a ReLU) is represented with no error at all." aria-pressed="false">3 · Map to integers</button><button type="button" data-go="3" data-note="Reading a weight back gives the centre of its step, not the original value. The rounding error is at most half a step, 0.0033 here. Neural networks are trained with noise far bigger than that, which is why they barely notice." aria-pressed="true">4 · Round trip</button></div>
<p class="viz-note" aria-live="polite">Reading a weight back gives the centre of its step, not the original value. The rounding error is at most half a step, 0.0033 here. Neural networks are trained with noise far bigger than that, which is why they barely notice.</p>
<figcaption>Quantization is a change of ruler: the same number line, labelled with 256 whole numbers instead of all the real ones. Integers are drawn at the position of the value they stand for, so the dashed lines are almost vertical; the rounding only shows when you zoom in.</figcaption>
</figure>
{:/nomarkdown}

Why is the error harmless? A trained network is robust to small perturbations of its weights; it has to be, because training itself is noisy. A change of at most half a step, 0.0033 on weights that range over 1.7, is well inside what the network tolerates. Section 8 measures it on a real model: accuracy goes from 98.30% to 98.28%.

### Doing the arithmetic in integers

Saving memory is only half the benefit. The bigger win on a microcontroller is that the whole network can run with **integer arithmetic only**, a technique described by Jacob and colleagues at Google in 2018 and used by every major TinyML runtime today.

Take one output of a layer: a dot product between activations $$a$$ and weights $$w$$. Write both as integers with their scales, and the scales come out of the sum:

$$\sum_i a_i w_i \;\approx\; s_a s_w \sum_i (q_{a,i} - z_a)(q_{w,i} - z_w)$$

The sum on the right uses only small integers. The chip multiplies pairs of int8 values and adds the results into a 32-bit integer **accumulator**, which is big enough that it never overflows for layers of realistic size. Only at the end is the total multiplied by the combined scale and rounded back to int8 for the next layer (this is called **requantization**, and runtimes do even that step with integer tricks, a fixed-point multiply and a bit shift). Here is a 64-element dot product done both ways:

```python
rng = np.random.default_rng(0)
a = rng.uniform(0, 1, 64).astype(np.float32)         # activations, e.g. after ReLU
b = rng.normal(0, 0.3, 64).astype(np.float32)        # weights
sa, za = quant_params(a.min(), a.max())
sb = np.abs(b).max() / 127; zb = 0                   # weights: symmetric, zero point 0
qa, qb = quantize(a, sa, za), quantize(b, sb, zb)
acc = np.sum((qa.astype(np.int32) - za) * qb.astype(np.int32))   # pure integer arithmetic
print(f"float dot = {float(a @ b):.5f}   int8 dot = {sa * sb * acc:.5f}   int32 accumulator = {acc}")
```

```text
float dot = 1.10791   int8 dot = 1.11942   int32 accumulator = 53854
```

Production runtimes add three refinements to this basic recipe:

- **Weights are symmetric and per-channel.** Weights are spread roughly evenly around zero, so they use a zero point of 0 (which removes some arithmetic), and each output channel of a layer gets its own scale, so a channel with small weights is not forced onto a grid sized for a channel with big ones. That is the `sb` line above, done once per channel.
- **Activations are asymmetric and per-tensor.** Activations after a ReLU are never negative, so a symmetric range would waste half the integers on values that never occur. Their range is measured by running a few hundred real inputs through the float model, a step called **calibration**. The data used for it is the **representative dataset**.
- **Biases stay in 32 bits.** They are added straight into the int32 accumulator, with a scale of $$s_a s_w$$. There are few of them, so this costs almost nothing.

### Why fewer bits save so much energy

On a microcontroller, energy is often the hardest limit of all, and quantization helps here for two reasons. Integer arithmetic is cheaper than floating point, and smaller numbers mean fewer bytes to move. The second effect is the bigger one. These are the classic energy figures for a 45 nm chip, measured by Mark Horowitz and reproduced in the EIE paper by Han and colleagues:

{::nomarkdown}
<figure class="viz" id="fig-energy">
<div class="viz-head"><span class="viz-label">FIG. 5 // WHAT ONE OPERATION COSTS IN ENERGY</span></div>
<div class="viz-scroll">
<svg viewBox="0 0 760 296" role="img" aria-labelledby="fig-energy-t fig-energy-d">
<title id="fig-energy-t">Energy per operation in a 45 nm process, logarithmic scale</title>
<desc id="fig-energy-d">Adding two 32-bit integers costs 0.1 picojoules. Adding two 32-bit floats costs 0.9, multiplying two 32-bit integers 3.1 and two 32-bit floats 3.7. Reading 32 bits from a 32 KB on-chip SRAM costs 5 picojoules. Reading 32 bits from off-chip DRAM costs 640 picojoules, 6,400 times an integer add.</desc>
<line class="grid-strong" x1="300" y1="22" x2="300" y2="262"/>
<line class="grid" x1="380" y1="22" x2="380" y2="262"/>
<line class="grid" x1="460" y1="22" x2="460" y2="262"/>
<line class="grid" x1="540" y1="22" x2="540" y2="262"/>
<line class="grid" x1="620" y1="22" x2="620" y2="262"/>
<line class="grid" x1="700" y1="22" x2="700" y2="262"/>
<text class="axis" x="300" y="280" text-anchor="middle">0.01</text>
<text class="axis" x="380" y="280" text-anchor="middle">0.1</text>
<text class="axis" x="460" y="280" text-anchor="middle">1</text>
<text class="axis" x="540" y="280" text-anchor="middle">10</text>
<text class="axis" x="620" y="280" text-anchor="middle">100</text>
<text class="axis" x="700" y="280" text-anchor="middle">1,000 pJ</text>
<g class="row" tabindex="0" data-tip="0.1 pJ" data-tip-sub="relative cost 1" aria-label="32-bit integer add, 0.1 picojoules"><rect class="hit" x="12" y="24" width="736" height="36"/><text class="t" x="20" y="40">Add two 32-bit integers</text><text class="t2" x="20" y="56">arithmetic</text><rect class="hn a-grow" x="300" y="32" width="80" height="20" rx="3" style="--d:0.10s"/><text class="axis" x="388" y="47" style="fill:var(--text-primary)">0.1 pJ</text></g>
<g class="row" tabindex="0" data-tip="0.9 pJ" data-tip-sub="relative cost 9" aria-label="32-bit float add, 0.9 picojoules"><rect class="hit" x="12" y="64" width="736" height="36"/><text class="t" x="20" y="80">Add two 32-bit floats</text><text class="t2" x="20" y="96">arithmetic</text><rect class="hn a-grow" x="300" y="72" width="156.3" height="20" rx="3" style="--d:0.25s"/><text class="axis" x="464.3" y="87" style="fill:var(--text-primary)">0.9 pJ</text></g>
<g class="row" tabindex="0" data-tip="3.1 pJ" data-tip-sub="relative cost 31" aria-label="32-bit integer multiply, 3.1 picojoules"><rect class="hit" x="12" y="104" width="736" height="36"/><text class="t" x="20" y="120">Multiply two 32-bit integers</text><text class="t2" x="20" y="136">arithmetic</text><rect class="hn a-grow" x="300" y="112" width="199.3" height="20" rx="3" style="--d:0.40s"/><text class="axis" x="507.3" y="127" style="fill:var(--text-primary)">3.1 pJ</text></g>
<g class="row" tabindex="0" data-tip="3.7 pJ" data-tip-sub="relative cost 37" aria-label="32-bit float multiply, 3.7 picojoules"><rect class="hit" x="12" y="144" width="736" height="36"/><text class="t" x="20" y="160">Multiply two 32-bit floats</text><text class="t2" x="20" y="176">arithmetic</text><rect class="hn a-grow" x="300" y="152" width="205.5" height="20" rx="3" style="--d:0.55s"/><text class="axis" x="513.5" y="167" style="fill:var(--text-primary)">3.7 pJ</text></g>
<g class="row" tabindex="0" data-tip="5 pJ" data-tip-sub="relative cost 50" aria-label="Read 32 bits from on-chip SRAM, 5 picojoules"><rect class="hit" x="12" y="184" width="736" height="36"/><text class="t" x="20" y="200">Read 32 bits from on-chip SRAM</text><text class="t2" x="20" y="216">a 32 KB memory next to the core</text><rect class="s1 a-grow" x="300" y="192" width="215.9" height="20" rx="3" style="--d:0.70s"/><text class="axis" x="523.9" y="207" style="fill:var(--text-primary)">5 pJ</text></g>
<g class="row" tabindex="0" data-tip="640 pJ" data-tip-sub="relative cost 6,400" aria-label="Read 32 bits from off-chip DRAM, 640 picojoules"><rect class="hit" x="12" y="224" width="736" height="36"/><text class="t" x="20" y="240">Read 32 bits from off-chip DRAM</text><text class="t2" x="20" y="256">a separate memory chip</text><rect class="s1 a-grow" x="300" y="232" width="384.5" height="20" rx="3" style="--d:0.85s"/><text class="axis" x="692.5" y="247" style="fill:var(--text-primary)">640 pJ</text></g>
</svg>
</div>
<figcaption>Energy per operation in a 45 nm process, on a log scale (Horowitz, 2014, as tabulated by Han et al., 2016). Grey bars are arithmetic, amber bars are memory reads. Fetching a number from off-chip memory costs thousands of times more than doing arithmetic on it.</figcaption>
</figure>
{:/nomarkdown}

Moving data costs far more than computing with it. A model whose weights are a quarter of the size moves a quarter of the bytes, and a model small enough to stay in on-chip memory never pays the off-chip price at all. Most microcontrollers have no external DRAM, which is one reason they are so frugal, and also why a model either fits in their memory or does not run.

### Two ways to quantize, and a few variants

- **Post-training quantization (PTQ)** converts an already trained float model, using the representative dataset to calibrate. It takes seconds and is usually enough for int8: the accuracy loss is typically a fraction of a percentage point. It is what section 8 uses.
- **Quantization-aware training (QAT)** simulates the rounding during training, so the network learns weights that survive it. It costs another round of training, and it is worth it when PTQ loses too much accuracy, for very small models, or for going below 8 bits.

The LiteRT converter, which turns TensorFlow and Keras models into the format TinyML runtimes read, offers several levels:

{::nomarkdown}
<div class="table-wrap">
  <table>
    <thead>
      <tr><th>Option</th><th>Weights</th><th>Activations</th><th>Runs on a plain microcontroller?</th></tr>
    </thead>
    <tbody>
      <tr><td>No quantization</td><td>float32</td><td>float32</td><td>Only if it has a floating-point unit, slowly</td></tr>
      <tr><td>float16</td><td>float16</td><td>float32</td><td>No: weights are expanded back to float32; meant for phone GPUs</td></tr>
      <tr><td>Dynamic range</td><td>int8</td><td>float32</td><td>No: mixes float and integer arithmetic</td></tr>
      <tr><td>Full integer</td><td>int8</td><td>int8</td><td>Yes: the standard for TinyML and for NPUs</td></tr>
    </tbody>
  </table>
</div>
{:/nomarkdown}

Below 8 bits, research and phone deployments go much further: large language models on phones commonly use 4-bit weights, and Apple's 2025 report on its on-device foundation model describes compressing roughly 3 billion parameters to about 2 bits per weight with quantization-aware training. On microcontrollers, int8 is still the standard, because that is what the hardware's SIMD instructions and NPUs are built to accelerate.

## 6. Shrinking a model, part 2: efficient layers, pruning and distillation

Quantization gives you a factor of about four. Getting a model to fit a microcontroller usually takes more than that, and the biggest lever is choosing an architecture that was small from the start.

### Depthwise separable convolutions

An ordinary 3 × 3 convolution with $$C_\text{in}$$ input channels and $$C_\text{out}$$ output channels does two jobs at once: it looks at a 3 × 3 neighbourhood (spatial filtering) and it mixes information across channels. Every output channel has its own 3 × 3 × $$C_\text{in}$$ filter, so each output pixel costs $$9\,C_\text{in}\,C_\text{out}$$ multiply-accumulates.

The **depthwise separable** convolution, made popular by MobileNets in 2017, splits the two jobs:

1. A **depthwise** 3 × 3 convolution filters each channel on its own: $$9\,C_\text{in}$$ operations per pixel.
2. A **pointwise** 1 × 1 convolution then mixes the channels: $$C_\text{in}\,C_\text{out}$$ operations per pixel.

The cost falls by a factor of $$1 / (1/C_\text{out} + 1/9)$$, which approaches 9 as the number of output channels grows. For one 3 × 3 layer with 64 channels in and out, that is 7.9 times fewer operations, and accuracy usually drops only a little. Here is the effect on the whole model from section 8, compared with the same network built from ordinary 3 × 3 convolutions:

{::nomarkdown}
<figure class="viz" id="fig-separable">
<div class="viz-head"><span class="viz-label">FIG. 6 // WHAT SEPARABLE CONVOLUTIONS SAVE</span></div>
<div class="viz-scroll">
<svg viewBox="0 0 760 236" role="img" aria-labelledby="fig-separable-t fig-separable-d">
<title id="fig-separable-t">Compute and weights: standard versus depthwise separable convolutions</title>
<desc id="fig-separable-d">The digit model in this post needs 641,760 multiply-accumulates per image and has 17,866 weights. The same network with ordinary 3 by 3 convolutions in place of each separable block would need 4,821,824 multiply-accumulates and 135,066 weights, about 7.5 times more of each.</desc>
<text class="tm ta" x="20" y="22">MULTIPLY-ACCUMULATES PER IMAGE</text>
<g class="row" tabindex="0" data-tip="4,821,824 MACs" data-tip-sub="every separable block replaced by a 3 × 3 convolution with the same channels" aria-label="Standard convolutions, 4,821,824 multiply-accumulates"><rect class="hit" x="12" y="30" width="736" height="36"/><text class="t" x="20" y="46">Standard 3 × 3 convolutions</text><text class="t2" x="20" y="62">same layers, same shapes</text><rect class="hn a-grow" x="300" y="38" width="380" height="20" rx="3" style="--d:0.10s"/><text class="axis" x="688" y="53" style="fill:var(--text-primary)">4.82 M</text></g>
<g class="row" tabindex="0" data-tip="641,760 MACs" data-tip-sub="7.5 times fewer" aria-label="Depthwise separable, 641,760 multiply-accumulates"><rect class="hit" x="12" y="70" width="736" height="36"/><text class="t" x="20" y="86">Depthwise separable</text><text class="t2" x="20" y="102">the model in section 8</text><rect class="s1 a-grow" x="300" y="78" width="50.6" height="20" rx="3" style="--d:0.30s"/><text class="axis" x="358.6" y="93" style="fill:var(--text-primary)">0.64 M · 7.5× fewer</text></g>
<text class="tm ta" x="20" y="138">WEIGHTS</text>
<g class="row" tabindex="0" data-tip="135,066 weights" data-tip-sub="every separable block replaced by a 3 × 3 convolution with the same channels" aria-label="Standard convolutions, 135,066 weights"><rect class="hit" x="12" y="146" width="736" height="36"/><text class="t" x="20" y="162">Standard 3 × 3 convolutions</text><text class="t2" x="20" y="178">same layers, same shapes</text><rect class="hn a-grow" x="300" y="154" width="380" height="20" rx="3" style="--d:0.50s"/><text class="axis" x="688" y="169" style="fill:var(--text-primary)">135 K</text></g>
<g class="row" tabindex="0" data-tip="17,866 weights" data-tip-sub="7.6 times fewer" aria-label="Depthwise separable, 17,866 weights"><rect class="hit" x="12" y="186" width="736" height="36"/><text class="t" x="20" y="202">Depthwise separable</text><text class="t2" x="20" y="218">the model in section 8</text><rect class="s1 a-grow" x="300" y="194" width="50.3" height="20" rx="3" style="--d:0.70s"/><text class="axis" x="358.3" y="209" style="fill:var(--text-primary)">17.9 K · 7.6× fewer</text></g>
</svg>
</div>
<figcaption>The section 8 model against the same network built from ordinary 3 × 3 convolutions, both counted layer by layer (batch normalisation excluded, since it is folded into the convolutions at conversion). Separable blocks cut both compute and weights by about 7.5 times.</figcaption>
</figure>
{:/nomarkdown}

Almost every successful TinyML vision and audio model is built from blocks like these: MobileNet-style networks for images, and the depthwise separable CNN (DS-CNN) from Arm's "Hello Edge" paper for keyword spotting, which is still a reference model in the MLPerf Tiny benchmark.

### Pruning, distillation and architecture search

Three more tools come up again and again:

- **Pruning** removes weights that barely matter, usually the ones closest to zero, then fine-tunes the rest to recover. Han, Mao and Dally's "Deep Compression" (2016) combined pruning, quantization and Huffman coding to shrink AlexNet 35 times and VGG-16 49 times without losing accuracy. On microcontrollers, **structured** pruning, which removes whole channels or filters, is usually more useful than removing scattered single weights, because a smaller dense layer runs faster on ordinary hardware while a sparse one often does not.
- **Knowledge distillation** trains a small "student" network to copy the outputs of a large "teacher", not just the hard labels. The teacher's probabilities carry extra information (this "3" looks a bit like an "8"), and students trained this way often beat the same small network trained on labels alone (Hinton, Vinyals and Dean, 2015).
- **Neural architecture search** lets an algorithm choose the layer sizes under a hard memory budget. MCUNet (Lin et al., 2020) designed the network and the inference engine together, and was the first to pass 70% top-1 accuracy on ImageNet on an off-the-shelf microcontroller.

### The limit people forget: peak memory

Shrinking the file is not enough, because the activations need SRAM while the model runs. The runtime does not keep every activation forever. It keeps only those still needed, and reuses the space of the others, so the real requirement is the **peak**: the largest set of activations alive at the same moment, which is usually one layer's input plus its output.

That is why the first layers of a vision network are often the problem, even though they have the fewest weights: the image is still big and the channels are already multiplying. MCUNetV2 attacked exactly this by running the first layers on one patch of the image at a time. Section 8 shows the peak for our model, measured.

## 7. Always on, almost no power: the cascade

Back to the wake word. The reason a phone can listen all day is not that its keyword model is clever. It is that the system is built as a **cascade**: a tiny, cheap model runs all the time and does one thing, and it wakes something bigger only when it is fairly sure.

{::nomarkdown}
<figure class="viz viz-steps" id="fig-cascade" data-dur="3600">
<div class="viz-head"><span class="viz-label">FIG. 7 // THE ALWAYS-ON CASCADE</span></div>
<div class="viz-scroll">
<svg viewBox="0 0 760 252" role="img" aria-labelledby="fig-cascade-t fig-cascade-d">
<title id="fig-cascade-t">A wake-word cascade</title>
<desc id="fig-cascade-d">A microphone feeds a small keyword-spotting model that runs all the time on a low-power processor, using about a milliwatt. When it hears the wake word it wakes the main application processor, which uses around a watt for a few seconds to understand the full request, then goes back to sleep.</desc>
<defs><marker id="fig-cascade-a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M0 1L9 5L0 9z" fill="#d4a03c"/></marker></defs>
<text class="tm ta" x="16" y="30">SENSOR</text>
<text class="tm ta" x="210" y="30">ALWAYS ON · TINY</text>
<text class="tm ta" x="520" y="30">ASLEEP UNTIL NEEDED · BIG</text>
<rect class="n" x="16" y="62" width="130" height="72" rx="10"/><text class="t" x="30" y="92">Microphone</text><text class="t2" x="30" y="112">a constant stream</text><text class="t2" x="30" y="126">of audio</text>
<line class="flow" x1="146" y1="98" x2="206" y2="98" marker-end="url(#fig-cascade-a)"/>
<circle class="packet a-travel" cx="150" cy="98" r="3.5" style="--dx:50px;--dy:0px;--t:1.2s;--d:0s"/>
<circle class="packet a-travel" cx="150" cy="98" r="3.5" style="--dx:50px;--dy:0px;--t:1.2s;--d:0.6s"/>
<rect class="n-acc" x="210" y="52" width="220" height="92" rx="12"/>
<rect class="glow is-off" x="210" y="52" width="220" height="92" rx="12" data-on="1" style="--p:1.6s"/>
<text class="t" x="226" y="82">Keyword spotter</text><text class="t2" x="226" y="102">a small int8 model on a</text><text class="t2" x="226" y="118">microcontroller or DSP</text>
<text class="tm" x="226" y="136" data-text="[&quot;listening&quot;, &quot;heard it!&quot;, &quot;listening&quot;, &quot;listening&quot;]">listening</text>
<g class="is-off" data-on="1 2"><line class="flow" x1="430" y1="98" x2="516" y2="98" marker-end="url(#fig-cascade-a)" style="stroke-width:2"/><text class="tm ta" x="473" y="88" text-anchor="middle">wake!</text></g>
<rect class="n" x="520" y="52" width="224" height="92" rx="12"/>
<rect class="n-acc is-off" x="520" y="52" width="224" height="92" rx="12" data-on="2"/>
<text class="t" x="536" y="82">Application processor</text><text class="t2" x="536" y="102">full speech recognition,</text><text class="t2" x="536" y="118">screen, radio, cloud</text>
<text class="tm" x="536" y="136" data-text="[&quot;asleep&quot;, &quot;waking up&quot;, &quot;awake: handling the request&quot;, &quot;asleep again&quot;]">asleep again</text>
<line class="ln-faint" x1="16" y1="172" x2="744" y2="172"/>
<text class="tm ta" x="16" y="198">POWER DRAWN RIGHT NOW</text>
<text class="t big" x="16" y="226" data-text="[&quot;about a milliwatt, all day&quot;, &quot;about a milliwatt, plus a wake-up signal&quot;, &quot;around a watt, for a few seconds&quot;, &quot;back to about a milliwatt&quot;]">back to about a milliwatt</text>
</svg>
</div>
<div class="viz-ctl" role="group" aria-label="Cascade steps"><button type="button" data-go="0" data-note="The keyword spotter runs on every slice of audio, all day. It is a small int8 network on a low-power processor, and the expensive parts of the device are switched off." aria-pressed="false">1 · Listen</button><button type="button" data-go="1" data-note="When the small model is confident it heard the wake word, it sends one signal: wake up. It will sometimes be wrong, and that is fine, because the next stage checks again." aria-pressed="false">2 · Trigger</button><button type="button" data-go="2" data-note="The big processor wakes, double-checks the wake word with a larger model and handles the request. This costs about a thousand times more power, but only for a few seconds." aria-pressed="false">3 · Heavy lifting</button><button type="button" data-go="3" data-note="Then everything big goes back to sleep, and the device spends almost all of its life in step 1. The average power is set by the tiny model, not the big one." aria-pressed="true">4 · Back to sleep</button></div>
<p class="viz-note" aria-live="polite">Then everything big goes back to sleep, and the device spends almost all of its life in step 1. The average power is set by the tiny model, not the big one.</p>
<figcaption>A cascade: a cheap model filters, an expensive one decides. The power figures are orders of magnitude, not measurements of a particular phone.</figcaption>
</figure>
{:/nomarkdown}

The same pattern appears everywhere: a doorbell camera where a tiny person detector decides whether to wake the video encoder and the Wi-Fi radio, a smartwatch that looks for a fall in accelerometer data before it calls for help, a vibration sensor that only radios the factory when a motor sounds wrong.

Why the obsession with average power? Because batteries are small. A CR2032 coin cell holds about 225 mAh at 3 V, roughly 2,400 joules. Divide by the average power and you get the battery life:

{::nomarkdown}
<div class="table-wrap">
  <table>
    <thead>
      <tr><th>Average power</th><th>CR2032 coin cell (≈ 2,430 J)</th><th>Two AA batteries (≈ 27,000 J)</th></tr>
    </thead>
    <tbody>
      <tr><td>10 mW</td><td>about 3 days</td><td>about a month</td></tr>
      <tr><td>1 mW</td><td>about 4 weeks</td><td>about 10 months</td></tr>
      <tr><td>0.1 mW</td><td>about 9 months</td><td>several years (other limits take over)</td></tr>
    </tbody>
  </table>
</div>
{:/nomarkdown}

Each factor of ten in average power is a factor of ten in battery life. Designers get there by **duty cycling**: the chip sleeps (drawing microwatts), wakes on a timer or a sensor interrupt, runs the model for a few milliseconds, and sleeps again. A model that finishes in 10 ms instead of 100 ms is not just faster; it lets the device sleep ten times longer.

## 8. Hands-on: train, shrink and convert a real model

Time to do it. The task is the classic MNIST handwritten digits: 28 × 28 greyscale images, 60,000 for training and 10,000 for testing. It is an easy task, deliberately, so that the focus stays on the workflow rather than the modelling. The model is built from the depthwise separable blocks of section 6, with batch normalisation, which the converter folds into the convolutions.

You need Python with `tensorflow` (for training and conversion) and `ai-edge-litert` (the LiteRT interpreter). The code below ran with TensorFlow 2.22 and LiteRT 2.4.1 on Linux:

```python
import numpy as np
import tensorflow as tf
import keras
from keras import layers
from ai_edge_litert.interpreter import Interpreter

keras.utils.set_random_seed(0)

# 1. Data: 28x28 greyscale digits, scaled to [0, 1]
(x_train, y_train), (x_test, y_test) = keras.datasets.mnist.load_data()
x_train = (x_train / 255.0).astype("float32")[..., None]   # (60000, 28, 28, 1)
x_test = (x_test / 255.0).astype("float32")[..., None]     # (10000, 28, 28, 1)

# 2. A small model built from depthwise separable blocks (MobileNet-style)
def separable_block(filters, strides=1):
    return [
        layers.DepthwiseConv2D(3, strides=strides, padding="same", use_bias=False),  # filter each channel alone
        layers.BatchNormalization(), layers.ReLU(),
        layers.Conv2D(filters, 1, use_bias=False),                                    # then mix channels, 1x1
        layers.BatchNormalization(), layers.ReLU(),
    ]

model = keras.Sequential([
    keras.Input(shape=(28, 28, 1)),
    layers.Conv2D(16, 3, strides=2, padding="same", use_bias=False),   # 14x14x16
    layers.BatchNormalization(), layers.ReLU(),
    *separable_block(32),                                              # 14x14x32
    *separable_block(64, strides=2),                                   # 7x7x64
    *separable_block(64),                                              # 7x7x64
    *separable_block(128, strides=2),                                  # 4x4x128
    layers.GlobalAveragePooling2D(),                                   # 128
    layers.Dense(10),                                                  # one score per digit
])
model.compile(optimizer="adam", metrics=["accuracy"],
              loss=keras.losses.SparseCategoricalCrossentropy(from_logits=True))
model.fit(x_train, y_train, epochs=10, batch_size=128, validation_split=0.1, verbose=2)
model.save("digits.keras")
print(f"parameters: {model.count_params():,}")
print(f"keras float32 test accuracy: {model.evaluate(x_test, y_test, verbose=0)[1]:.4f}")

# 3. Convert to a LiteRT flatbuffer, once in float32 and once in full int8
def representative_data():
    for i in range(500):                      # a few hundred real inputs to calibrate activation ranges
        yield [x_train[i : i + 1]]

def convert(int8: bool) -> bytes:
    converter = tf.lite.TFLiteConverter.from_keras_model(model)
    if int8:
        converter.optimizations = [tf.lite.Optimize.DEFAULT]
        converter.representative_dataset = representative_data
        converter.target_spec.supported_ops = [tf.lite.OpsSet.TFLITE_BUILTINS_INT8]
        converter.inference_input_type = tf.int8      # the chip gets int8 in ...
        converter.inference_output_type = tf.int8     # ... and gives int8 out
    return converter.convert()

# 4. Run each converted model on all 10,000 test images, one at a time, as a device would
def accuracy(tflite_model: bytes) -> float:
    interpreter = Interpreter(model_content=tflite_model)
    interpreter.allocate_tensors()
    inp = interpreter.get_input_details()[0]
    out = interpreter.get_output_details()[0]
    correct = 0
    for image, label in zip(x_test, y_test):
        x = image[None]
        if inp["dtype"] == np.int8:               # float -> int8, using the input's scale and zero point
            scale, zero_point = inp["quantization"]
            x = np.clip(np.round(x / scale + zero_point), -128, 127).astype(np.int8)
        interpreter.set_tensor(inp["index"], x)
        interpreter.invoke()
        correct += int(interpreter.get_tensor(out["index"]).argmax() == label)
    return correct / len(y_test)

for name, int8 in [("float32", False), ("int8", True)]:
    tflite_model = convert(int8)
    with open(f"digits_{name}.tflite", "wb") as f:
        f.write(tflite_model)
    print(f"{name}: {len(tflite_model):,} bytes, test accuracy {accuracy(tflite_model):.4f}")

# 5. Turn the int8 model into a C array the firmware compiles in (what `xxd -i` does)
data = open("digits_int8.tflite", "rb").read()
rows = [", ".join(f"0x{b:02x}" for b in data[i : i + 12]) for i in range(0, len(data), 12)]
with open("digits_model.h", "w") as f:
    f.write("alignas(16) const unsigned char g_digits_model[] = {\n  ")
    f.write(",\n  ".join(rows))
    f.write(f"\n}};\nconst unsigned int g_digits_model_len = {len(data)};\n")
```

Training takes about seven minutes on a laptop CPU. The output, without the per-epoch lines:

```text
parameters: 19,786
keras float32 test accuracy: 0.9830
float32: 83,816 bytes, test accuracy 0.9830
int8: 41,456 bytes, test accuracy 0.9828
```

Quantization cost 0.02 percentage points of accuracy. Comparing the two models image by image, they chose the same digit on 9,988 of the 10,000 test images.

### Where the bytes went

The file only halved, though, and section 5 promised a factor of four. Both are true. The weights themselves shrank exactly four times: 71,424 bytes of float32 weights became 17,856 bytes of int8. But a model file holds more than weights. It also stores the graph, the name of every tensor, and, in the int8 version, a scale and a zero point for every output channel of every layer. For a model this small, that bookkeeping is a large share of the file:

{::nomarkdown}
<figure class="viz" id="fig-bytes">
<div class="viz-head"><span class="viz-label">FIG. 8 // WHAT IS INSIDE THE TWO FILES</span></div>
<div class="viz-scroll">
<svg viewBox="0 0 760 172" role="img" aria-labelledby="fig-bytes-t fig-bytes-d">
<title id="fig-bytes-t">Contents of the float32 and int8 model files</title>
<desc id="fig-bytes-d">The float32 file is 83,816 bytes: 73,384 bytes of weights and biases and about 10 KB of everything else. The int8 file is 41,456 bytes: 19,816 bytes of weights and biases and about 21.6 KB of everything else, including per-channel quantization parameters. The weights alone shrank exactly four times.</desc>
<rect class="s1" x="300" y="14" width="12" height="12" rx="2"/><text class="t2" x="318" y="24">weights and biases</text>
<rect class="hn" x="460" y="14" width="12" height="12" rx="2"/><text class="t2" x="478" y="24">graph, names, quantization parameters</text>
<g class="row" tabindex="0" data-tip="83,816 bytes" data-tip-sub="73,384 bytes of weights and biases, 10,432 bytes of everything else" aria-label="float32 file, 83,816 bytes"><rect class="hit" x="12" y="44" width="736" height="44"/><text class="t" x="20" y="62">float32 model</text><text class="t2" x="20" y="80">test accuracy 98.30%</text><rect class="s1 a-grow" x="300" y="52" width="332.7" height="26" rx="3" style="--d:0.10s"/><rect class="hn a-grow" x="632.7" y="52" width="47.3" height="26" rx="3" style="--d:0.50s"/><text class="axis" x="688" y="70" style="fill:var(--text-primary)">83.8 KB</text></g>
<g class="row" tabindex="0" data-tip="41,456 bytes" data-tip-sub="19,816 bytes of weights and biases, 21,640 bytes of everything else" aria-label="int8 file, 41,456 bytes"><rect class="hit" x="12" y="100" width="736" height="44"/><text class="t" x="20" y="118">int8 model</text><text class="t2" x="20" y="136">test accuracy 98.28%</text><rect class="s1 a-grow" x="300" y="108" width="89.8" height="26" rx="3" style="--d:0.80s"/><rect class="hn a-grow" x="389.8" y="108" width="98.1" height="26" rx="3" style="--d:1.20s"/><text class="axis" x="495.9" y="126" style="fill:var(--text-primary)">41.5 KB</text></g>
</svg>
</div>
<figcaption>The two files from the script, drawn to scale. Weights and biases (int32 biases included) went from 73.4 KB to 19.8 KB; the rest of the file grew, because the int8 version carries its quantization parameters. On a model with millions of weights the bookkeeping is negligible and the file shrinks close to four times.</figcaption>
</figure>
{:/nomarkdown}

For completeness, here are the other converter settings from section 5 on the same model:

{::nomarkdown}
<div class="table-wrap">
  <table>
    <thead>
      <tr><th>Converter setting</th><th>File size</th><th>Test accuracy</th><th>Runs on a plain microcontroller?</th></tr>
    </thead>
    <tbody>
      <tr><td>float32</td><td>83,816 bytes</td><td>98.30%</td><td>Only with a floating-point unit</td></tr>
      <tr><td>float16 weights</td><td>53,012 bytes</td><td>98.30%</td><td>No</td></tr>
      <tr><td>Dynamic range (int8 weights)</td><td>40,296 bytes</td><td>98.30%</td><td>No</td></tr>
      <tr><td>Full int8</td><td>41,456 bytes</td><td>98.28%</td><td>Yes</td></tr>
    </tbody>
  </table>
</div>
{:/nomarkdown}

### Running it under the microcontroller interpreter

LiteRT on a laptop is not the runtime that ships on a chip. Microcontrollers use **LiteRT for Microcontrollers** (until recently called TensorFlow Lite Micro, or TFLM, a name most of its tools still carry). It is a separate C++ library with no operating system needs and no dynamic memory allocation. Its Python package, `tflite-micro`, wraps the same C++ code for testing on a laptop, so you can measure the arena before you ever touch a board:

```python
from tflite_micro.python.tflite_micro import runtime

interpreter = runtime.Interpreter.from_bytes(open("digits_int8.tflite", "rb").read(), arena_size=128 * 1024)
x = np.clip(np.round(x_test[:1] * 255) - 128, -128, 127).astype(np.int8)   # one image: pixel p becomes p - 128
interpreter.set_input(x, 0)
interpreter.invoke()
print("predicted digit:", interpreter.get_output(0).argmax(), " true digit:", y_test[0])
interpreter.print_allocations()        # how much of the arena the model really used
```

Run over all 10,000 test images, the microcontroller interpreter scored **98.23%** and agreed with LiteRT on 9,993 of them. The seven disagreements come from small rounding differences between the two runtimes' kernels, which is a useful reminder: test the model on the runtime you will actually ship. And it reported its memory use:

```text
predicted digit: 7  true digit: 7
[RecordingMicroAllocator] Arena allocation total 16704 bytes
[RecordingMicroAllocator] Arena allocation head 9408 bytes
[RecordingMicroAllocator] Arena allocation tail 7296 bytes
```

The **tail**, 7,296 bytes, is the interpreter's own bookkeeping: one record per tensor and per operation, plus buffers that kernels keep, such as precomputed per-channel multipliers. The **head**, 9,408 bytes, is the space planned for activations. Where does exactly 9,408 come from? From the busiest moment of the inference:

{::nomarkdown}
<figure class="viz" id="fig-arena">
<div class="viz-head"><span class="viz-label">FIG. 9 // ACTIVATION MEMORY, OPERATION BY OPERATION</span></div>
<div class="viz-scroll">
<svg viewBox="0 0 760 300" role="img" aria-labelledby="fig-arena-t fig-arena-d">
<title id="fig-arena-t">Bytes of activations alive during each operation of the int8 model</title>
<desc id="fig-arena-d">For each of the eleven operations in the int8 model, the input and output activations that must exist at the same time. The largest is the third operation, a pointwise convolution from 14 by 14 by 16 to 14 by 14 by 32: 3,136 bytes in plus 6,272 bytes out, 9,408 bytes in total, exactly the activation area the microcontroller interpreter planned.</desc>
<rect class="hn" x="70" y="14" width="12" height="12" rx="2"/><text class="t2" x="88" y="24">input of the operation</text>
<rect class="s1" x="240" y="14" width="12" height="12" rx="2"/><text class="t2" x="258" y="24">output of the operation</text>
<line class="grid-strong" x1="60" y1="250" x2="740" y2="250"/>
<line class="grid" x1="60" y1="192.6" x2="740" y2="192.6"/><text class="axis" x="54" y="196.6" text-anchor="end">3,000</text>
<line class="grid" x1="60" y1="135.2" x2="740" y2="135.2"/><text class="axis" x="54" y="139.2" text-anchor="end">6,000</text>
<line class="grid" x1="60" y1="77.8" x2="740" y2="77.8"/><text class="axis" x="54" y="81.8" text-anchor="end">9,000</text>
<text class="axis" x="54" y="254" text-anchor="end">0 B</text>
<line class="guide" x1="60" y1="70" x2="740" y2="70"/><text class="t2 strong" x="740" y="62" text-anchor="end">peak: 9,408 bytes alive at once</text>
<g class="row a-in" tabindex="0" style="--d:0.05s" data-tip="3,920 bytes" data-tip-sub="conv 3×3: 28×28×1 in, 14×14×16 out" aria-label="Operation 1, 3,920 bytes"><rect class="hit" x="66" y="60" width="48" height="216"/><rect class="hn" x="70" y="235" width="40" height="15"/><rect class="s1" x="70" y="175" width="40" height="60"/><text class="tm" x="90" y="268" text-anchor="middle">conv</text></g>
<g class="row a-in" tabindex="0" style="--d:0.15s" data-tip="6,272 bytes" data-tip-sub="depthwise 3×3: 14×14×16 in and out" aria-label="Operation 2, 6,272 bytes"><rect class="hit" x="128" y="60" width="48" height="216"/><rect class="hn" x="132" y="190" width="40" height="60"/><rect class="s1" x="132" y="130" width="40" height="60"/><text class="tm" x="152" y="268" text-anchor="middle">dw</text></g>
<g class="row a-in" tabindex="0" style="--d:0.25s" data-tip="9,408 bytes: the peak" data-tip-sub="pointwise 1×1: 14×14×16 in, 14×14×32 out" aria-label="Operation 3, 9,408 bytes, the peak"><rect class="hit" x="190" y="60" width="48" height="216"/><rect class="hn" x="194" y="190" width="40" height="60"/><rect class="s1" x="194" y="70" width="40" height="120"/><text class="tm ta" x="214" y="268" text-anchor="middle">pw</text></g>
<g class="row a-in" tabindex="0" style="--d:0.35s" data-tip="7,840 bytes" data-tip-sub="depthwise 3×3, stride 2: 14×14×32 in, 7×7×32 out" aria-label="Operation 4, 7,840 bytes"><rect class="hit" x="252" y="60" width="48" height="216"/><rect class="hn" x="256" y="130" width="40" height="120"/><rect class="s1" x="256" y="100" width="40" height="30"/><text class="tm" x="276" y="268" text-anchor="middle">dw ↓</text></g>
<g class="row a-in" tabindex="0" style="--d:0.45s" data-tip="4,704 bytes" data-tip-sub="pointwise 1×1: 7×7×32 in, 7×7×64 out" aria-label="Operation 5, 4,704 bytes"><rect class="hit" x="314" y="60" width="48" height="216"/><rect class="hn" x="318" y="220" width="40" height="30"/><rect class="s1" x="318" y="160" width="40" height="60"/><text class="tm" x="338" y="268" text-anchor="middle">pw</text></g>
<g class="row a-in" tabindex="0" style="--d:0.55s" data-tip="6,272 bytes" data-tip-sub="depthwise 3×3: 7×7×64 in and out" aria-label="Operation 6, 6,272 bytes"><rect class="hit" x="376" y="60" width="48" height="216"/><rect class="hn" x="380" y="190" width="40" height="60"/><rect class="s1" x="380" y="130" width="40" height="60"/><text class="tm" x="400" y="268" text-anchor="middle">dw</text></g>
<g class="row a-in" tabindex="0" style="--d:0.65s" data-tip="6,272 bytes" data-tip-sub="pointwise 1×1: 7×7×64 in and out" aria-label="Operation 7, 6,272 bytes"><rect class="hit" x="438" y="60" width="48" height="216"/><rect class="hn" x="442" y="190" width="40" height="60"/><rect class="s1" x="442" y="130" width="40" height="60"/><text class="tm" x="462" y="268" text-anchor="middle">pw</text></g>
<g class="row a-in" tabindex="0" style="--d:0.75s" data-tip="4,160 bytes" data-tip-sub="depthwise 3×3, stride 2: 7×7×64 in, 4×4×64 out" aria-label="Operation 8, 4,160 bytes"><rect class="hit" x="500" y="60" width="48" height="216"/><rect class="hn" x="504" y="190" width="40" height="60"/><rect class="s1" x="504" y="170.4" width="40" height="19.6"/><text class="tm" x="524" y="268" text-anchor="middle">dw ↓</text></g>
<g class="row a-in" tabindex="0" style="--d:0.85s" data-tip="3,072 bytes" data-tip-sub="pointwise 1×1: 4×4×64 in, 4×4×128 out" aria-label="Operation 9, 3,072 bytes"><rect class="hit" x="562" y="60" width="48" height="216"/><rect class="hn" x="566" y="230.4" width="40" height="19.6"/><rect class="s1" x="566" y="191.2" width="40" height="39.2"/><text class="tm" x="586" y="268" text-anchor="middle">pw</text></g>
<g class="row a-in" tabindex="0" style="--d:0.95s" data-tip="2,176 bytes" data-tip-sub="global average pool: 4×4×128 in, 128 out" aria-label="Operation 10, 2,176 bytes"><rect class="hit" x="624" y="60" width="48" height="216"/><rect class="hn" x="628" y="210.8" width="40" height="39.2"/><rect class="s1" x="628" y="208.4" width="40" height="2.4"/><text class="tm" x="648" y="268" text-anchor="middle">mean</text></g>
<g class="row a-in" tabindex="0" style="--d:1.05s" data-tip="138 bytes" data-tip-sub="fully connected: 128 in, 10 scores out" aria-label="Operation 11, 138 bytes"><rect class="hit" x="686" y="60" width="48" height="216"/><rect class="hn" x="690" y="247.6" width="40" height="2.4"/><rect class="s1" x="690" y="246.6" width="40" height="1"/><text class="tm" x="710" y="268" text-anchor="middle">fc</text></g>
<text class="tm" x="400" y="292" text-anchor="middle">THE 11 OPERATIONS OF THE INT8 MODEL, IN ORDER · ↓ = STRIDE 2</text>
</svg>
</div>
<figcaption>Bytes of activations that must exist at the same time during each operation (int8, so one byte per value). The peak is the first pointwise convolution, where a 14 × 14 × 16 input and a 14 × 14 × 32 output are both alive: 3,136 + 6,272 = 9,408 bytes, exactly the "head" the microcontroller interpreter reported. Hover a bar for shapes.</figcaption>
</figure>
{:/nomarkdown}

So this model needs about 41 KB of flash and 16.7 KB of SRAM. On a 256 KB board that leaves more than 90% of the working memory for everything else. It also tells you how to shrink the peak if you had to: make the early layers narrower, or downsample sooner.

How fast would it be? The model does 641,760 multiply-accumulates per image. If a 64 MHz Cortex-M4 averaged one multiply-accumulate per clock cycle, that would be about 10 milliseconds per digit. Optimised kernels such as Arm's CMSIS-NN can beat one per cycle with SIMD instructions; memory traffic and the smaller layers' overheads pull the other way. Treat it as a back-of-the-envelope estimate, and measure on the board.

### The device side

On the device, the C array goes into the firmware and LiteRT for Microcontrollers runs it. This half runs on a board, so unlike everything above it was not executed for this post; it follows the API of the `hello_world` example in the tflite-micro repository, with the arena sized from the measurement above:

```cpp
#include "tensorflow/lite/micro/micro_interpreter.h"
#include "tensorflow/lite/micro/micro_mutable_op_resolver.h"
#include "tensorflow/lite/micro/system_setup.h"
#include "digits_model.h"   // g_digits_model[], written by the Python script

constexpr int kArenaSize = 20 * 1024;   // measured need: 16,704 bytes, plus headroom
alignas(16) static uint8_t tensor_arena[kArenaSize];

static tflite::MicroInterpreter* interpreter = nullptr;

bool setup_model() {
  tflite::InitializeTarget();
  static tflite::MicroMutableOpResolver<4> resolver;   // only the 4 op types this model uses
  resolver.AddConv2D();
  resolver.AddDepthwiseConv2D();
  resolver.AddMean();
  resolver.AddFullyConnected();
  static tflite::MicroInterpreter static_interpreter(
      tflite::GetModel(g_digits_model), resolver, tensor_arena, kArenaSize);
  interpreter = &static_interpreter;
  return interpreter->AllocateTensors() == kTfLiteOk;  // plans every activation into the arena
}

int classify(const uint8_t pixels[28 * 28]) {          // 0 = black ... 255 = white
  TfLiteTensor* input = interpreter->input(0);
  for (int i = 0; i < 28 * 28; ++i) {
    input->data.int8[i] = static_cast<int8_t>(pixels[i] - 128);  // scale 1/255, zero point -128
  }
  if (interpreter->Invoke() != kTfLiteOk) return -1;
  TfLiteTensor* output = interpreter->output(0);
  int best = 0;
  for (int d = 1; d < 10; ++d) {
    if (output->data.int8[d] > output->data.int8[best]) best = d;
  }
  return best;
}
```

Three details are worth noticing. The op resolver lists only the operations the model uses, so the code for every other kernel is left out of the firmware. The input conversion is a single subtraction: the converter chose a scale of 1/255 and a zero point of −128 for the input, so a raw pixel value $$p$$ becomes $$p - 128$$ exactly. And the answer needs no conversion back to real numbers at all, because the largest int8 score is also the largest real one.

## 9. Beyond microcontrollers: phones, NPUs and small language models

TinyML is the strictest corner of edge AI, but the same ideas scale up.

**NPUs are everywhere now.** Phones and laptops ship with neural processing units built for low-precision matrix arithmetic, and the trend has reached microcontrollers. Arm's Ethos-U NPUs sit next to Cortex-M cores in chips from several vendors. ST's STM32N6 adds its own Neural-ART accelerator to an 800 MHz Cortex-M55, rated by ST at 600 GOPS peak and 3 TOPS per watt (vendor figures). An NPU usually wants a fully int8 model, which is one more reason full integer quantization became the standard.

**Language models run on phones.** A model with 3 billion parameters needs about 6 GB just for its weights at 16 bits, which no phone can spare; at 4 bits it needs about 1.5 GB, and at 2 bits less than 1 GB. That arithmetic is why on-device language models lean so hard on the techniques in this post. Apple's on-device foundation model and Google's Gemma 3n family were both designed to run on phones. For language models the bottleneck is usually not the arithmetic but reading every weight from memory for every generated token, which is the lesson of Figure 5 again.

**The runtimes are converging.** You train in PyTorch or Keras and pick a runtime for the target:

{::nomarkdown}
<div class="table-wrap">
  <table>
    <thead>
      <tr><th>Runtime or tool</th><th>From</th><th>Runs on</th></tr>
    </thead>
    <tbody>
      <tr><td>LiteRT (formerly TensorFlow Lite)</td><td>Google</td><td>Android, iOS, Linux, Windows, with GPU and NPU acceleration</td></tr>
      <tr><td>LiteRT for Microcontrollers (TFLM)</td><td>Google</td><td>32-bit microcontrollers, no OS needed</td></tr>
      <tr><td>ExecuTorch (1.0 in October 2025)</td><td>PyTorch / Meta</td><td>Phones, laptops, and microcontrollers via Arm's Cortex-M and Ethos-U backends</td></tr>
      <tr><td>Edge Impulse</td><td>Edge Impulse (now part of Qualcomm)</td><td>End-to-end platform: data collection, training, deployment to many boards</td></tr>
      <tr><td>ST Edge AI Suite (STM32Cube.AI)</td><td>STMicroelectronics</td><td>STM32 microcontrollers, including the STM32N6 NPU</td></tr>
      <tr><td>CMSIS-NN and the Vela compiler</td><td>Arm</td><td>Optimised kernels for Cortex-M; compiler for Ethos-U NPUs</td></tr>
      <tr><td>ONNX Runtime, Core ML, TensorRT</td><td>Microsoft, Apple, NVIDIA</td><td>Cross-platform; Apple devices; NVIDIA Jetson edge boards</td></tr>
    </tbody>
  </table>
</div>
{:/nomarkdown}

The industry around this is consolidating too. Qualcomm bought Edge Impulse in 2025 and announced the acquisition of Arduino in October 2025, launching the Arduino UNO Q, a board that pairs a Linux processor with an STM32 microcontroller. The tinyML Foundation, the community that grew the field, renamed itself the **EDGE AI FOUNDATION** in late 2024 to cover everything from microcontrollers to generative AI on devices. And **MLPerf Tiny**, the industry benchmark for these chips, added a streaming wake-word task in its v1.3 round in September 2025, alongside keyword spotting, visual wake words (is there a person in the frame?), small-image classification and anomaly detection.

## 10. What goes wrong when you ship it

Most TinyML projects that fail do not fail on the model. They fail on the edges of the model. The same handful of problems come up again and again:

<ul class="checklist">
  <li><strong>The preprocessing differs.</strong> Audio models usually take a spectrogram or MFCC features, not raw samples. If the C code on the device computes them even slightly differently from the Python code used in training (a different window, scaling or rounding), accuracy collapses without any error message. Test the device's feature code against the training pipeline on identical inputs.</li>
  <li><strong>You tested the wrong model.</strong> Evaluate the converted int8 model, on the runtime you ship, not the float Keras model. Section 8 found small but real differences even between two official runtimes.</li>
  <li><strong>An operation is not supported.</strong> Microcontroller runtimes support a subset of operations. Check early that every layer converts to a supported kernel, before you have spent a week tuning the architecture.</li>
  <li><strong>The peak memory does not fit, even though the file does.</strong> Measure the arena, as in section 8, and remember that your sensor buffers and the rest of the program need SRAM too.</li>
  <li><strong>The calibration data was not representative.</strong> If the 500 calibration inputs never include a loud sound or a bright scene, those activations will clip at run time. Calibrate with data from the real sensor.</li>
  <li><strong>The world drifts.</strong> Microphones age, machines change, a camera gets moved. Plan from the start how you will collect new data from the field and update the model, usually by updating the firmware over the air.</li>
  <li><strong>The device is in someone else's hands.</strong> Anyone with physical access can read the flash, so the model can be copied, and inputs can be manipulated in front of the sensor. Do not let a tiny model make security decisions on its own.</li>
  <li><strong>Nobody measured the energy.</strong> Battery life comes from measured current in every state, sleep included, not from the datasheet's best case.</li>
</ul>

And one that is easy to skip: **try the simple solution first.** A threshold on a moving average, or a small decision tree on a few hand-made features, sometimes solves the problem with a few hundred bytes. A neural network has to earn its place, exactly as it does in the cloud.

## 11. Where to start

You can learn the fundamentals with nothing but a laptop: everything up to section 8's measurements runs without hardware. When you are ready for a board, the Arduino Nano 33 BLE Sense (it has a microphone and motion sensors built in) or an ESP32-S3 camera board are the most common starting points, and both are well supported by Edge Impulse and LiteRT for Microcontrollers.

<figure class="roadmap">
  <ol>
    <li>
      <span class="rm-icon">{% include icon.html name="code" %}</span>
      <div><span class="rm-weeks">Week 1</span><strong>Quantize a model on your laptop</strong><p>Run the code in section 8. Then change it: make the model smaller, try the other converter settings, and measure the arena under the microcontroller interpreter each time.</p></div>
    </li>
    <li>
      <span class="rm-icon">{% include icon.html name="cpu" %}</span>
      <div><span class="rm-weeks">Week 2</span><strong>Run the official examples on a board</strong><p>Flash the hello_world and micro_speech examples from the tflite-micro repository, or a ready-made Edge Impulse project. Get comfortable with flashing, serial logs and measuring time.</p></div>
    </li>
    <li>
      <span class="rm-icon">{% include icon.html name="mic" %}</span>
      <div><span class="rm-weeks">Week 3</span><strong>Collect your own data</strong><p>Record a few hundred examples with the board's own sensor: two or three spoken words, or a few gestures with the accelerometer. Train, quantize and deploy them.</p></div>
    </li>
    <li>
      <span class="rm-icon">{% include icon.html name="battery" %}</span>
      <div><span class="rm-weeks">Week 4</span><strong>Measure and improve</strong><p>Measure accuracy on new recordings, latency and, if you can, current draw. Find the failure cases, collect more of them and go round the loop again.</p></div>
    </li>
  </ol>
  <figcaption>A first month of TinyML: from a model on your laptop to a model on a board that you trained on your own data.</figcaption>
</figure>

Once the basics work, the most rewarding projects are the ones where the data is yours and the problem is local. A few that suit a student budget:

<div class="project-list">
  <div class="project-item"><span class="project-num">01</span>{% include icon.html name="mic" %}<div><strong>Keyword spotting in your own language</strong><p>Most public keyword datasets are in English. Record a handful of Bangla command words from friends and family, and build a voice switch that works offline.</p></div></div>
  <div class="project-item"><span class="project-num">02</span>{% include icon.html name="activity" %}<div><strong>Motor and fan health monitoring</strong><p>Put an accelerometer on a ceiling fan, a pump or a sewing machine motor, train an anomaly detector on its normal vibration, and flag when it starts to sound different.</p></div></div>
  <div class="project-item"><span class="project-num">03</span>{% include icon.html name="sprout" %}<div><strong>Leaf disease detection in the field</strong><p>Train a small image classifier on photos of healthy and diseased crop leaves and run it on an ESP32-S3 camera board, where there is no reliable internet.</p></div></div>
  <div class="project-item"><span class="project-num">04</span>{% include icon.html name="camera" %}<div><strong>A person detector that sends no video</strong><p>Use the Visual Wake Words task to count people entering a room. The camera frames never leave the board; only the count does.</p></div></div>
  <div class="project-item"><span class="project-num">05</span>{% include icon.html name="zap" %}<div><strong>A month on one battery</strong><p>Take any of the above and make it last: duty cycling, a smaller model, a lower sample rate. Report battery life in days, measured.</p></div></div>
</div>

The best places to keep learning:

<div class="resource-grid">
  <a class="resource-card" href="https://mlsysbook.ai/" target="_blank" rel="noopener">{% include icon.html name="book-open" %}<span><strong>Machine Learning Systems</strong><small>mlsysbook.ai · free book by Vijay Janapa Reddi</small></span>{% include icon.html name="arrow-up-right" class="ext" %}</a>
  <a class="resource-card" href="https://efficientml.ai/" target="_blank" rel="noopener">{% include icon.html name="graduation-cap" %}<span><strong>MIT 6.5940: TinyML and Efficient Deep Learning</strong><small>efficientml.ai · Song Han's course</small></span>{% include icon.html name="arrow-up-right" class="ext" %}</a>
  <a class="resource-card" href="https://www.edx.org/certificates/professional-certificate/harvardx-tiny-machine-learning" target="_blank" rel="noopener">{% include icon.html name="graduation-cap" %}<span><strong>HarvardX Tiny Machine Learning</strong><small>edx.org · beginner-friendly series</small></span>{% include icon.html name="arrow-up-right" class="ext" %}</a>
  <a class="resource-card" href="https://github.com/tensorflow/tflite-micro" target="_blank" rel="noopener">{% include icon.html name="github" %}<span><strong>LiteRT for Microcontrollers</strong><small>github.com/tensorflow/tflite-micro</small></span>{% include icon.html name="arrow-up-right" class="ext" %}</a>
  <a class="resource-card" href="https://docs.edgeimpulse.com/" target="_blank" rel="noopener">{% include icon.html name="layers" %}<span><strong>Edge Impulse documentation</strong><small>docs.edgeimpulse.com</small></span>{% include icon.html name="arrow-up-right" class="ext" %}</a>
  <a class="resource-card" href="https://www.edgeaifoundation.org/" target="_blank" rel="noopener">{% include icon.html name="users" %}<span><strong>EDGE AI FOUNDATION</strong><small>edgeaifoundation.org · talks and community</small></span>{% include icon.html name="arrow-up-right" class="ext" %}</a>
</div>

## Final thoughts

Edge AI starts from a simple question: does this data really need to leave the device? Surprisingly often the answer is no. A model that runs where the data is produced answers faster, works offline, costs nothing per prediction and keeps private data private. TinyML takes the question to its limit, and shows how far careful engineering can go: the model in this post reads handwriting with 98% accuracy in 41 KB of flash and 16.7 KB of RAM, on a chip that costs a few dollars and runs on milliwatts.

The techniques are few and they compose. Choose an architecture that is small from the start, quantize it to int8, mind the peak memory as well as the file size, and arrange the system as a cascade so the expensive parts sleep. If you keep one habit, make it this: measure on the device, with the runtime you ship, and believe that number over any estimate.

## References

- Warden, P. and Situnayake, D. (2019). *TinyML: Machine Learning with TensorFlow Lite on Arduino and Ultra-Low-Power Microcontrollers.* O'Reilly.
- Warden, P. (2018). *Why the Future of Machine Learning is Tiny.* [petewarden.com](https://petewarden.com/2018/06/11/why-the-future-of-machine-learning-is-tiny/)
- Siri Team, Apple (2017). *Hey Siri: An On-device DNN-powered Voice Trigger for Apple's Personal Assistant.* [machinelearning.apple.com](https://machinelearning.apple.com/research/hey-siri)
- David, R. et al. (2021). *TensorFlow Lite Micro: Embedded Machine Learning on TinyML Systems.* [arXiv:2010.08678](https://arxiv.org/abs/2010.08678)
- Jacob, B. et al. (2018). *Quantization and Training of Neural Networks for Efficient Integer-Arithmetic-Only Inference.* [arXiv:1712.05877](https://arxiv.org/abs/1712.05877)
- Krishnamoorthi, R. (2018). *Quantizing Deep Convolutional Networks for Efficient Inference: A Whitepaper.* [arXiv:1806.08342](https://arxiv.org/abs/1806.08342)
- Nagel, M. et al. (2021). *A White Paper on Neural Network Quantization.* [arXiv:2106.08295](https://arxiv.org/abs/2106.08295)
- Horowitz, M. (2014). *Computing's Energy Problem (and What We Can Do About It).* ISSCC 2014.
- Han, S. et al. (2016). *EIE: Efficient Inference Engine on Compressed Deep Neural Network.* [arXiv:1602.01528](https://arxiv.org/abs/1602.01528)
- Han, S., Mao, H. and Dally, W. J. (2016). *Deep Compression: Compressing Deep Neural Networks with Pruning, Trained Quantization and Huffman Coding.* [arXiv:1510.00149](https://arxiv.org/abs/1510.00149)
- Howard, A. G. et al. (2017). *MobileNets: Efficient Convolutional Neural Networks for Mobile Vision Applications.* [arXiv:1704.04861](https://arxiv.org/abs/1704.04861)
- Hinton, G., Vinyals, O. and Dean, J. (2015). *Distilling the Knowledge in a Neural Network.* [arXiv:1503.02531](https://arxiv.org/abs/1503.02531)
- Zhang, Y., Suda, N., Lai, L. and Chandra, V. (2017). *Hello Edge: Keyword Spotting on Microcontrollers.* [arXiv:1711.07128](https://arxiv.org/abs/1711.07128)
- Lai, L., Suda, N. and Chandra, V. (2018). *CMSIS-NN: Efficient Neural Network Kernels for Arm Cortex-M CPUs.* [arXiv:1801.06601](https://arxiv.org/abs/1801.06601)
- Warden, P. (2018). *Speech Commands: A Dataset for Limited-Vocabulary Speech Recognition.* [arXiv:1804.03209](https://arxiv.org/abs/1804.03209)
- Chowdhery, A. et al. (2019). *Visual Wake Words Dataset.* [arXiv:1906.05721](https://arxiv.org/abs/1906.05721)
- Lin, J. et al. (2020). *MCUNet: Tiny Deep Learning on IoT Devices.* [arXiv:2007.10319](https://arxiv.org/abs/2007.10319)
- Lin, J. et al. (2021). *MCUNetV2: Memory-Efficient Patch-based Inference for Tiny Deep Learning.* [arXiv:2110.15352](https://arxiv.org/abs/2110.15352)
- Lin, J. et al. (2022). *On-Device Training Under 256KB Memory.* [arXiv:2206.15472](https://arxiv.org/abs/2206.15472)
- Banbury, C. et al. (2021). *MLPerf Tiny Benchmark.* [arXiv:2106.07597](https://arxiv.org/abs/2106.07597)
- Apple (2025). *Apple Intelligence Foundation Language Models Tech Report 2025.* [machinelearning.apple.com](https://machinelearning.apple.com/research/apple-foundation-models-tech-report-2025)
- PyTorch (2025). *Introducing ExecuTorch 1.0.* [pytorch.org](https://pytorch.org/blog/introducing-executorch-1-0/)
- Google AI Edge. *LiteRT for Microcontrollers.* [ai.google.dev](https://ai.google.dev/edge/litert/microcontrollers/overview)
- Qualcomm (2025). *Qualcomm to acquire Arduino.* [qualcomm.com](https://www.qualcomm.com/news/releases/2025/10/qualcomm-to-acquire-arduino-accelerating-developers--access-to-i)
