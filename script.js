document.addEventListener("DOMContentLoaded", () => {
  const data = window.EXPOSURE_DATA;

  // ================= 1. INTRO & WEB AUDIO OCEAN WAVE =================
  const introScreen = document.getElementById("intro-screen");
  const expoBtn = document.getElementById("expo-btn");
  const introTrigger = document.getElementById("intro-trigger");
  const introSlogan = document.getElementById("intro-slogan");
  const audioToggle = document.getElementById("audio-toggle");
  const audioIcon = document.getElementById("audio-icon");

  let audioCtx = null;
  let oceanGain = null;
  let isAudioPlaying = false;

  document.body.classList.add("no-scroll");

  function initOceanSound() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    audioCtx = new AudioContextClass();

    // Create soft pink-ish noise buffer for gentle ocean waves
    const bufferSize = audioCtx.sampleRate * 4;
    const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      output[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = output[i];
      output[i] *= 1.8;
    }

    const whiteNoise = audioCtx.createBufferSource();
    whiteNoise.buffer = noiseBuffer;
    whiteNoise.loop = true;

    const filter = audioCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;

    // Gentle wave volume modulation (LFO)
    const lfo = audioCtx.createOscillator();
    lfo.type = "sine";
    lfo.frequency.value = 0.12;
    const lfoGain = audioCtx.createGain();
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    oceanGain = audioCtx.createGain();
    oceanGain.gain.value = 0.14;

    whiteNoise.connect(filter);
    filter.connect(oceanGain);
    oceanGain.connect(audioCtx.destination);

    whiteNoise.start(0);
    lfo.start(0);
    isAudioPlaying = true;
    audioIcon.textContent = "🔊";
  }

  function toggleOceanSound() {
    if (!audioCtx) {
      initOceanSound();
      return;
    }
    if (isAudioPlaying) {
      oceanGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.2);
      isAudioPlaying = false;
      audioIcon.textContent = "🔇";
    } else {
      if (audioCtx.state === "suspended") audioCtx.resume();
      oceanGain.gain.setTargetAtTime(0.14, audioCtx.currentTime, 0.25);
      isAudioPlaying = true;
      audioIcon.textContent = "🔊";
    }
  }

  expoBtn.addEventListener("click", () => {
    introTrigger.classList.add("hide");
    introScreen.classList.add("wave-open");
    introSlogan.classList.add("show");

    try {
      initOceanSound();
    } catch (err) {
      // Ignore if browser blocks audio
    }

    setTimeout(() => {
      introScreen.classList.add("fade-out");
      document.body.classList.remove("no-scroll");
    }, 2100);
  });

  audioToggle.addEventListener("click", toggleOceanSound);

  // ================= 2. MOBILE NAVBAR =================
  const navToggle = document.getElementById("nav-toggle");
  const navMenu = document.getElementById("nav-menu");

  navToggle.addEventListener("click", () => {
    const isOpen = navMenu.classList.toggle("open");
    navToggle.setAttribute("aria-expanded", String(isOpen));
  });

  navMenu.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      navMenu.classList.remove("open");
      navToggle.setAttribute("aria-expanded", "false");
    });
  });

  // ================= 3. RUNDOWN TABS =================
  const rundownMeta = document.getElementById("rundown-meta");
  const rundownList = document.getElementById("rundown-list");
  const tabBtns = document.querySelectorAll(".tab-btn");

  function renderRundown(dayKey) {
    const day = data.rundown[dayKey];
    rundownMeta.textContent = day.meta;
    rundownList.innerHTML = day.items
      .map(
        (item) => `
        <div class="timeline-item">
          <div class="timeline-time">${item.time} WIB</div>
          <div class="timeline-title">${item.title}</div>
        </div>
      `
      )
      .join("");
  }

  tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      tabBtns.forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-selected", "false");
      });
      btn.classList.add("active");
      btn.setAttribute("aria-selected", "true");
      renderRundown(btn.dataset.day);
    });
  });

  renderRundown("day1");

  // ================= 4. TWIBBON CAPTION & COPY =================
  const captionBox = document.getElementById("twibbon-caption");
  const copyBtn = document.getElementById("copy-caption-btn");
  const toast = document.getElementById("toast");

  captionBox.textContent = data.twibbonCaption;

  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add("show");
    setTimeout(() => toast.classList.remove("show"), 2000);
  }

  copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(data.twibbonCaption);
      showToast("Caption berhasil disalin!");
    } catch {
      const range = document.createRange();
      range.selectNodeContents(captionBox);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      document.execCommand("copy");
      sel.removeAllRanges();
      showToast("Caption berhasil disalin!");
    }
  });

  // ================= 5. CAMPUS ACCORDION, SEARCH & FILTER =================
  const campusGrid = document.getElementById("campus-grid");
  const campusCount = document.getElementById("campus-count");
  const searchInput = document.getElementById("campus-search");
  const filterBtns = document.querySelectorAll(".filter-btn");

  let activeRegion = "ALL";
  let searchQuery = "";

  function renderCampuses() {
    const q = searchQuery.trim().toLowerCase();
    const filtered = data.campuses.filter((c) => {
      const matchRegion = activeRegion === "ALL" || c.region === activeRegion;
      const matchQuery =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.region.toLowerCase().includes(q) ||
        c.faculties.some((f) => f.toLowerCase().includes(q));
      return matchRegion && matchQuery;
    });

    campusCount.textContent = `Menampilkan ${filtered.length} dari ${data.campuses.length} universitas hadir.`;

    if (filtered.length === 0) {
      campusGrid.innerHTML = `<p style="grid-column:1/-1;text-align:center;color:#4b657d;">Kampus atau fakultas tidak ditemukan.</p>`;
      return;
    }

    campusGrid.innerHTML = filtered
      .map(
        (c) => `
        <article class="campus-card">
          <button class="campus-trigger" type="button" aria-expanded="false">
            <div>
              <div class="campus-name">${c.name}</div>
              <span class="campus-region">${c.region} • ${c.faculties.length} Fakultas</span>
            </div>
            <span class="campus-chevron">▼</span>
          </button>
          <div class="campus-panel">
            <ul>
              ${c.faculties.map((f) => `<li>${f}</li>`).join("")}
            </ul>
          </div>
        </article>
      `
      )
      .join("");

    campusGrid.querySelectorAll(".campus-trigger").forEach((trigger) => {
      trigger.addEventListener("click", () => {
        const card = trigger.closest(".campus-card");
        const panel = card.querySelector(".campus-panel");
        const isOpen = card.classList.toggle("open");
        trigger.setAttribute("aria-expanded", String(isOpen));
        panel.style.maxHeight = isOpen ? `${panel.scrollHeight}px` : "0px";
      });
    });
  }

  searchInput.addEventListener("input", (e) => {
    searchQuery = e.target.value;
    renderCampuses();
  });

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      filterBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeRegion = btn.dataset.region;
      renderCampuses();
    });
  });

  renderCampuses();

  // ================= 6. CONTACT PERSON CARDS =================
  const cpGrid = document.getElementById("cp-grid");
  cpGrid.innerHTML = data.contacts
    .map(
      (cp) => `
      <div class="cp-card">
        <div>
          <span class="cp-role">${cp.division}</span>
          <h3>${cp.name}</h3>
          <p class="cp-phone">${cp.phoneLabel}</p>
        </div>
        <a href="${cp.waUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-wa">
          Chat WhatsApp
        </a>
      </div>
    `
    )
    .join("");
});
