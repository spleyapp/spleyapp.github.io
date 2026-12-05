/**
 * Simantic Interactive Spec Prototype Controller
 * 1. 60fps HiDPI HTML5 <canvas> Multi-Channel Firmware & HIL Oscilloscope Simulator
 *    - Nominal Run (STM32F072RB NRST 847us RC rise, I2C 100kHz, PA5 500ms blink)
 *    - CAN Bus Glitch (arbitration collision + dominant-bit error + CAN_ESR)
 *    - PWM Overcurrent (TIM1_CH1 20kHz drive + ISENSE comparator spike + 140ns BKIN shutdown)
 *    - UART Framing Error (+4.8% HSI clock skew -> stop-bit framing fault USART_ISR.FE=1)
 * 2. Interactive Simantic Bot PR #3 (STM32F072RB GPIOA_BSRR +15 vs +16 live waveform toggle)
 * 3. Developer Monthly / Annual (-17%) Billing Switch
 */

export const SCENARIOS = {
  nominal: {
    id: "nominal",
    target: "STM32F072RB · 48 MHz",
    channels: ["CH1 NRST (0–3.3V RC)", "CH2 I2C SCL (100 kHz)", "CH3 PA5 PAD (500 ms)"],
    register: "GPIOA_BSRR 0x00200000",
    edge: "847 µs NRST · 597 ns I2C",
    latency: "14.2 ms / 3.0s sim",
    verdict: "NOMINAL · 0 FAULTS",
    isFault: false,
    // Evaluate channel y in [0..1] for normalized trace x in [0..1] at scrolling phase t
    sample(x, t) {
      // CH1: Repeating RC reset recovery pulse (0 -> exponential rise to 3.3V)
      const p1 = (x * 1.6 + t * 0.14) % 1;
      const ch1 = p1 < 0.12 ? 0.04 : 0.04 + 0.9 * (1 - Math.exp(-(p1 - 0.12) * 14));

      // CH2: Clean 100 kHz I2C clock burst with 597 ns RC rising edges
      const p2 = (x * 12 + t * 1.1) % 1;
      const ch2 = p2 < 0.45 ? 0.08 : 0.08 + 0.84 * (1 - Math.exp(-(p2 - 0.45) * 24));

      // CH3: Clean PA5 LED GPIO square wave (500 ms cadence)
      const p3 = (x * 3.0 + t * 0.28) % 1;
      const ch3 = p3 < 0.5 ? 0.9 : 0.08;

      return { ch1, ch2, ch3, faultBand: false };
    },
  },

  can: {
    id: "can",
    target: "STM32H743 · FDCAN1 500k",
    channels: ["CH1 CAN_TX (DOM/REC)", "CH2 CAN_RX (DIFF)", "CH3 ERR_FLAG / BUS-OFF"],
    register: "CAN_ESR 0x00180044",
    edge: "STUFF ERR @ 42.6 µs",
    latency: "1.28 ms bus recovery",
    verdict: "FAULT · CAN ARBITRATION",
    isFault: true,
    sample(x, t) {
      const u = (x * 2.0 + t * 0.22) % 1;
      const inGlitch = u > 0.42 && u < 0.54;

      // CH1: CAN_TX NRZ bitstream
      const bit = Math.floor(u * 32);
      const txHigh = ((bit * 7 + 3) % 5) > 1;
      const ch1 = txHigh ? 0.86 : 0.14;

      // CH2: CAN_RX mirrors TX except ringing dominant collision during glitch window
      let ch2 = ch1;
      if (inGlitch) {
        const ring = Math.sin((u - 0.42) * 260) * 0.24 * Math.exp(-(u - 0.42) * 16);
        ch2 = Math.max(0.04, Math.min(0.96, 0.45 + ring));
      }

      // CH3: Hardware error flag spikes HIGH on stuff-error detection
      const ch3 = u > 0.44 && u < 0.72 ? 0.92 : 0.08;

      return { ch1, ch2, ch3, faultBand: inGlitch };
    },
  },

  pwm: {
    id: "pwm",
    target: "STM32G474 · TIM1 20 kHz",
    channels: ["CH1 TIM1_CH1 PWM", "CH2 ISENSE (3.3V TRIP)", "CH3 BKIN SHUTDOWN"],
    register: "TIM1_BDTR 0x00000C40",
    edge: "BKIN MOE=0 IN 140 ns",
    latency: "0.14 µs hardware trip",
    verdict: "TRIP · PWM OVERCURRENT",
    isFault: true,
    sample(x, t) {
      const u = (x * 1.5 + t * 0.18) % 1;
      const tripped = u > 0.56;
      const spike = u > 0.5 && u <= 0.58;

      // CH1: 20 kHz PWM drive abruptly clamped LOW when BKIN asserts MOE=0
      const pwmPhase = (u * 18) % 1;
      const ch1 = tripped ? 0.06 : pwmPhase < 0.55 ? 0.88 : 0.08;

      // CH2: Phase current ramp with overcurrent fault spike exceeding 3.3V rail
      let ch2 = 0.18 + (u < 0.56 ? u * 0.55 : Math.max(0, 0.72 - (u - 0.56) * 3.8));
      if (spike) {
        ch2 = Math.min(0.98, 0.7 + Math.sin(((u - 0.5) / 0.08) * Math.PI) * 0.3);
      }

      // CH3: Active-high BKIN fault latch
      const ch3 = tripped ? 0.92 : 0.08;

      return { ch1, ch2, ch3, faultBand: spike };
    },
  },

  uart: {
    id: "uart",
    target: "STM32F072RB · USART2 115.2k",
    channels: ["CH1 USART2_RX (+4.8% DRIFT)", "CH2 SAMPLE CLK WINDOW", "CH3 USART_ISR.FE TRAP"],
    register: "USART_ISR 0x00000002",
    edge: "+4.8% HSI BAUD SKEW",
    latency: "STOP BIT MISS @ 86.8 µs",
    verdict: "FAULT · FRAMING ERROR",
    isFault: true,
    sample(x, t) {
      const u = (x * 1.8 + t * 0.2) % 1;
      const bitIdx = Math.floor(u * 10);
      const frame = [0, 1, 0, 1, 1, 0, 1, 0, 0, 0]; // corrupted low stop bit at slot 9
      const ch1 = frame[bitIdx % 10] ? 0.86 : 0.12;

      // CH2: Receiver bit-sample pulses drifting late across the frame
      const samplePos = (u * 10.48) % 1;
      const ch2 = samplePos > 0.44 && samplePos < 0.58 ? 0.84 : 0.12;

      // CH3: Framing error interrupt asserts when stop bit samples LOW
      const errZone = u > 0.82 && u < 0.96;
      const ch3 = errZone ? 0.92 : 0.08;

      return { ch1, ch2, ch3, faultBand: errZone };
    },
  },
};

export function createOscilloscope(canvas) {
  const ctx = canvas.getContext("2d");
  let modeKey = "nominal";
  let running = true;
  let phase = 0;
  let lastTs = 0;
  let rafId = 0;

  const COLORS = {
    bg: "#FAF9F6",
    grid: "#E5E5DF",
    gridSub: "#EFEFEA",
    axis: "#C8C8C0",
    ch1: "#0E0F10",
    ch2: "#1B6B56",
    ch3: "#D94826",
    faultFill: "rgba(217, 72, 38, 0.09)",
    label: "#7C7F84",
  };

  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw() {
    const w = canvas.clientWidth || 560;
    const h = canvas.clientHeight || 274;
    const sc = SCENARIOS[modeKey];

    // Background lab ceramic screen
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, w, h);

    // Millimeter calibration grid (10 cols x 6 rows) right of dedicated channel gutter
    const gutterW = 44;
    const padRight = 14;
    const plotW = w - gutterW - padRight;
    const cols = 10;
    const rows = 6;
    ctx.lineWidth = 1;
    ctx.strokeStyle = COLORS.grid;
    ctx.beginPath();
    ctx.moveTo(gutterW + 0.5, 0);
    ctx.lineTo(gutterW + 0.5, h);
    for (let c = 1; c < cols; c++) {
      const gx = Math.round(gutterW + (plotW / cols) * c) + 0.5;
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
    }
    for (let r = 1; r < rows; r++) {
      const gy = Math.round((h / rows) * r) + 0.5;
      ctx.moveTo(gutterW, gy);
      ctx.lineTo(w, gy);
    }
    ctx.stroke();

    // Subtle horizontal lane dividers for 3 channels
    const laneH = h / 3;

    // Sample waveform array once for crisp polyline + fault bands
    const samples = Math.max(200, Math.min(480, Math.round(plotW)));
    const pts1 = new Array(samples);
    const pts2 = new Array(samples);
    const pts3 = new Array(samples);

    // Highlight fault band regions first
    let bandStart = -1;
    for (let i = 0; i < samples; i++) {
      const xNorm = i / (samples - 1);
      const s = sc.sample(xNorm, phase);
      pts1[i] = s.ch1;
      pts2[i] = s.ch2;
      pts3[i] = s.ch3;

      if (s.faultBand && bandStart === -1) {
        bandStart = i;
      } else if ((!s.faultBand || i === samples - 1) && bandStart !== -1) {
        const bx = gutterW + (bandStart / (samples - 1)) * plotW;
        const bw = Math.max(4, ((i - bandStart) / (samples - 1)) * plotW);
        ctx.fillStyle = COLORS.faultFill;
        ctx.fillRect(bx, 0, bw, h);
        bandStart = -1;
      }
    }

    // Channel plotter helper
    function drawChannel(arr, laneIdx, color, tag) {
      const top = laneIdx * laneH + 14;
      const amp = laneH - 28;
      const midY = laneIdx * laneH + laneH * 0.5;

      // Clean channel label & voltage scale in dedicated left gutter (zero overlap!)
      ctx.fillStyle = color;
      ctx.font = '500 10px "JetBrains Mono", monospace';
      ctx.fillText(tag, 10, midY - 1);
      ctx.fillStyle = COLORS.label;
      ctx.font = '400 9px "JetBrains Mono", monospace';
      ctx.fillText("3.3V", 10, midY + 11);

      ctx.strokeStyle = color;
      ctx.lineWidth = 1.8;
      ctx.lineJoin = "miter";
      ctx.beginPath();
      for (let i = 0; i < arr.length; i++) {
        const px = gutterW + (i / (arr.length - 1)) * plotW;
        const py = top + amp * (1 - arr[i]);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    drawChannel(pts1, 0, COLORS.ch1, "CH1");
    drawChannel(pts2, 1, COLORS.ch2, "CH2");
    drawChannel(pts3, 2, COLORS.ch3, "CH3");

    // Precision trigger marker along right edge
    ctx.fillStyle = sc.isFault ? COLORS.ch3 : COLORS.ch2;
    ctx.beginPath();
    ctx.moveTo(w - 2, laneH * 2.5);
    ctx.lineTo(w - 9, laneH * 2.5 - 4);
    ctx.lineTo(w - 9, laneH * 2.5 + 4);
    ctx.closePath();
    ctx.fill();
  }

  function tick(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    if (running) {
      phase += dt * 0.9;
    }
    draw();
    rafId = requestAnimationFrame(tick);
  }

  return {
    start() {
      resize();
      if (typeof ResizeObserver !== "undefined") {
        new ResizeObserver(() => {
          resize();
          draw();
        }).observe(canvas);
      }
      if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        running = false;
        draw();
        return;
      }
      rafId = requestAnimationFrame(tick);
    },
    setMode(next) {
      if (!SCENARIOS[next]) return;
      modeKey = next;
      draw();
    },
    toggleRun() {
      running = !running;
      if (!running) draw();
      return running;
    },
    step() {
      running = false;
      phase += 0.08;
      draw();
    },
    stop() {
      cancelAnimationFrame(rafId);
    },
  };
}

function initDom() {
  if (typeof document === "undefined") return;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));

  const canvas = $("#scope-canvas");
  const scope = createOscilloscope(canvas);
  scope.start();

  function applyScenario(key) {
    const sc = SCENARIOS[key];
    if (!sc) return;
    scope.setMode(key);

    $$(".mode-btn").forEach((b) => {
      const on = b.dataset.mode === key;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", String(on));
    });

    $("#scope-target").textContent = sc.target;
    $("#leg-ch1").textContent = sc.channels[0];
    $("#leg-ch2").textContent = sc.channels[1];
    $("#leg-ch3").textContent = sc.channels[2];
    $("#tel-reg").textContent = sc.register;
    $("#tel-edge").textContent = sc.edge;
    $("#tel-lat").textContent = sc.latency;

    const st = $("#tel-state");
    st.textContent = sc.verdict;
    st.className = `tel-v ${sc.isFault ? "tel-fault" : "tel-ok"}`;
  }

  $$(".mode-btn").forEach((btn) => {
    btn.addEventListener("click", () => applyScenario(btn.dataset.mode));
  });

  const toggleBtn = $("#btn-scope-toggle");
  toggleBtn.addEventListener("click", () => {
    const isRunning = scope.toggleRun();
    toggleBtn.textContent = isRunning ? "Freeze" : "Resume";
    toggleBtn.setAttribute("aria-pressed", String(!isRunning));
  });

  $("#btn-scope-step").addEventListener("click", () => {
    scope.step();
    toggleBtn.textContent = "Resume";
    toggleBtn.setAttribute("aria-pressed", "true");
  });

  // Simantic Bot PR #3 interactive bug vs fix toggle
  const btnBug = $("#btn-pr-bug");
  const btnFix = $("#btn-pr-fix");
  const patchLine = $("#pr-patch-line");
  const statusTag = $("#pr-status-tag");
  const traceVerdict = $("#pr-trace-verdict");
  const pa5Readout = $("#pa5-readout");
  const pa5Path = $("#pa5-actual-path");
  const chkPa5 = $("#chk-pa5");
  const explanation = $("#pr-explanation");

  function setPrState(fixed) {
    btnBug.classList.toggle("active", !fixed);
    btnFix.classList.toggle("active", fixed);

    if (!fixed) {
      patchLine.textContent = "+                 : (1u << (LED_PIN + 15));";
      statusTag.textContent = "CHANGES REQUESTED";
      statusTag.className = "bot-status status-fail";
      traceVerdict.textContent = "PA5 MISMATCH";
      traceVerdict.className = "trace-verdict status-fail";
      pa5Readout.textContent = "STUCK 3.30 V";
      pa5Path.setAttribute("d", "M 0 24 H 540");
      pa5Path.setAttribute("stroke", "#D94826");
      chkPa5.textContent = "FAIL · 3.0 s";
      chkPa5.className = "check-state status-fail";
      explanation.innerHTML =
        "Built via <code>cmake</code> for <code>STM32F072RB</code> (0 warnings) and simulated for <code>3.0 s</code>. Using <code>BSRR</code> is right, but the reset half-word starts at bit 16 &mdash; <code>LED_PIN + 15</code> leaves <code>PA5</code> stuck HIGH even though UART logs <code>LED off</code> at 1.0 s and 2.0 s.";
    } else {
      patchLine.textContent = "+                 : (1u << (LED_PIN + 16));";
      statusTag.textContent = "CHECKS PASSED";
      statusTag.className = "bot-status status-pass";
      traceVerdict.textContent = "PA5 VERIFIED";
      traceVerdict.className = "trace-verdict status-pass";
      pa5Readout.textContent = "0–3.30 V · 500 ms";
      pa5Path.setAttribute(
        "d",
        "M 0 24 H 90 V 96 H 180 V 24 H 270 V 96 H 360 V 24 H 450 V 96 H 540"
      );
      pa5Path.setAttribute("stroke", "#1B6B56");
      chkPa5.textContent = "PASS · 3.0 s";
      chkPa5.className = "check-state status-pass";
      explanation.innerHTML =
        "Re-built and simulated <code>STM32F072RB</code> for <code>3.0 s</code>. With <code>LED_PIN + 16</code> targeting the upper BSRR reset bits, <code>PA5</code> cleanly drops to 0.0 V in lockstep with every UART <code>LED off</code> event.";
    }
  }

  btnBug.addEventListener("click", () => setPrState(false));
  btnFix.addEventListener("click", () => setPrState(true));

  // Pricing billing period switch (real Simantic Developer $100/mo vs $83.33/mo annual)
  const billMonthly = $("#bill-monthly");
  const billAnnual = $("#bill-annual");
  const devPrice = $("#dev-price");
  const devUnit = $("#dev-unit");
  const devCta = $("#dev-cta");

  billMonthly.addEventListener("click", () => {
    billMonthly.classList.add("active");
    billAnnual.classList.remove("active");
    devPrice.textContent = "$100";
    devUnit.textContent = "/ month, billed monthly";
    devCta.textContent = "Subscribe Monthly";
  });

  billAnnual.addEventListener("click", () => {
    billAnnual.classList.add("active");
    billMonthly.classList.remove("active");
    devPrice.textContent = "$83.33";
    devUnit.textContent = "/ mo, billed $1,000/yr";
    devCta.textContent = "Subscribe Annually";
  });
}

initDom();
