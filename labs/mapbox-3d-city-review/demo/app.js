(() => {
  "use strict";

  const CITY_PRESETS = {
    "lower-manhattan": {
      label: "Lower Manhattan",
      center: [-74.0109, 40.7076],
      zoom: 15.4,
      pitch: 73,
      bearing: 28,
    },
    midtown: {
      label: "Midtown Manhattan",
      center: [-73.9857, 40.7569],
      zoom: 15.4,
      pitch: 72,
      bearing: -28,
    },
    "san-francisco": {
      label: "San Francisco",
      center: [-122.3974, 37.7928],
      zoom: 15.45,
      pitch: 72,
      bearing: -32,
    },
    tokyo: {
      label: "Tokyo",
      center: [139.7671, 35.6812],
      zoom: 15.3,
      pitch: 72,
      bearing: 24,
    },
    singapore: {
      label: "Singapore",
      center: [103.8515, 1.2847],
      zoom: 15.35,
      pitch: 72,
      bearing: -24,
    },
  };

  function makeRoute(preset) {
    const [longitude, latitude] = preset.center;
    return {
      type: "Feature",
      properties: { name: `Extremely unnecessary ${preset.label} review route` },
      geometry: {
        type: "LineString",
        coordinates: [
          [longitude - 0.006, latitude - 0.003],
          [longitude - 0.0035, latitude - 0.0015],
          [longitude - 0.001, latitude + 0.0004],
          [longitude + 0.0015, latitude + 0.002],
          [longitude + 0.0038, latitude + 0.0037],
          [longitude + 0.006, latitude + 0.0052],
        ],
      },
    };
  }

  const controls = Array.from(
    document.querySelectorAll("select, .toggles input, .button-row button"),
  );
  const tokenDialog = document.getElementById("token-dialog");
  const tokenForm = document.getElementById("token-form");
  const tokenInput = document.getElementById("token");
  const tokenError = document.getElementById("token-error");
  const status = document.getElementById("status");
  const citySelect = document.getElementById("city");
  const lightSelect = document.getElementById("light");
  const weatherSelect = document.getElementById("weather");
  const objectToggle = document.getElementById("objects");
  const facadeToggle = document.getElementById("facades");
  const labelToggle = document.getElementById("labels");
  const routeToggle = document.getElementById("route");
  const cinematicButton = document.getElementById("cinematic");
  const benchmarkButton = document.getElementById("benchmark");
  const exportButton = document.getElementById("export");
  const buildingReadout = document.getElementById("building-readout");

  let map;
  let selectedBuilding = null;
  let hoveredBuilding = null;
  let startedAt = 0;
  let firstIdleRecorded = false;
  let errors = [];
  let metrics = {
    schemaVersion: 1,
    library: "Mapbox GL JS",
    libraryVersion: null,
    style: "mapbox://styles/mapbox/standard",
    testedAt: null,
    city: CITY_PRESETS["lower-manhattan"].label,
    userAgent: navigator.userAgent,
    devicePixelRatio: window.devicePixelRatio,
    viewport: { width: window.innerWidth, height: window.innerHeight },
    firstIdleMs: null,
    webgl: null,
    frameTest: null,
    errors: [],
  };

  function setStatus(message) {
    status.textContent = message;
  }

  function redactTokens(value) {
    return String(value).replace(/p[ks]\.[A-Za-z0-9._-]+/g, "[REDACTED_MAPBOX_TOKEN]");
  }

  function setControlsEnabled(enabled) {
    controls.forEach((control) => {
      control.disabled = !enabled;
    });
  }

  function getWebGLRenderer() {
    const gl = map.getCanvas().getContext("webgl2") || map.getCanvas().getContext("webgl");
    if (!gl) return "unavailable";
    const extension = gl.getExtension("WEBGL_debug_renderer_info");
    return extension
      ? gl.getParameter(extension.UNMASKED_RENDERER_WEBGL)
      : gl.getParameter(gl.RENDERER);
  }

  function updateEvidencePanel() {
    document.getElementById("metric-version").textContent =
      metrics.libraryVersion || "--";
    document.getElementById("metric-idle").textContent =
      metrics.firstIdleMs === null ? "--" : `${metrics.firstIdleMs.toFixed(0)} ms`;
    document.getElementById("metric-fps").textContent = metrics.frameTest
      ? metrics.frameTest.averageFps.toFixed(1)
      : "not measured";
    document.getElementById("metric-p95").textContent = metrics.frameTest
      ? `${metrics.frameTest.p95FrameMs.toFixed(1)} ms`
      : "not measured";
    document.getElementById("metric-webgl").textContent = metrics.webgl || "--";
  }

  function addReviewRoute() {
    map.addSource("review-route", {
      type: "geojson",
      lineMetrics: true,
      data: makeRoute(CITY_PRESETS[citySelect.value]),
    });
    map.addLayer({
      id: "review-route-glow",
      type: "line",
      source: "review-route",
      slot: "middle",
      layout: {
        "line-cap": "round",
        "line-join": "round",
      },
      paint: {
        "line-width": ["interpolate", ["linear"], ["zoom"], 11, 2, 16, 14],
        "line-blur": 9,
        "line-opacity": 0.55,
        "line-emissive-strength": 1.8,
        "line-gradient": [
          "interpolate",
          ["linear"],
          ["line-progress"],
          0,
          "#40e0ff",
          0.5,
          "#8a5cff",
          1,
          "#ff4fd8",
        ],
      },
    });
    map.addLayer({
      id: "review-route-core",
      type: "line",
      source: "review-route",
      slot: "middle",
      layout: {
        "line-cap": "round",
        "line-join": "round",
      },
      paint: {
        "line-width": ["interpolate", ["linear"], ["zoom"], 11, 1, 16, 4],
        "line-emissive-strength": 2.2,
        "line-gradient": [
          "interpolate",
          ["linear"],
          ["line-progress"],
          0,
          "#dffbff",
          0.5,
          "#efe8ff",
          1,
          "#ffe4fb",
        ],
      },
    });
  }

  function addBuildingInteractions() {
    map.addInteraction("review-building-mouseenter", {
      type: "mouseenter",
      target: { featuresetId: "buildings", importId: "basemap" },
      handler: ({ feature }) => {
        if (hoveredBuilding) map.setFeatureState(hoveredBuilding, { highlight: false });
        hoveredBuilding = feature;
        map.setFeatureState(feature, { highlight: true });
        map.getCanvas().style.cursor = "pointer";
      },
    });

    map.addInteraction("review-building-mouseleave", {
      type: "mouseleave",
      target: { featuresetId: "buildings", importId: "basemap" },
      handler: ({ feature }) => {
        if (hoveredBuilding && feature.id === hoveredBuilding.id) {
          map.setFeatureState(hoveredBuilding, { highlight: false });
          hoveredBuilding = null;
          map.getCanvas().style.cursor = "";
        }
        return false;
      },
    });

    map.addInteraction("review-building-click", {
      type: "click",
      target: { featuresetId: "buildings", importId: "basemap" },
      handler: ({ feature }) => {
        if (selectedBuilding) map.setFeatureState(selectedBuilding, { select: false });
        selectedBuilding = feature;
        map.setFeatureState(feature, { select: true });
        const name = feature.properties?.name || "Unnamed building";
        const height = feature.properties?.height;
        buildingReadout.textContent = height
          ? `${name}; reported height ${height}. Regular extrusions are interactive, while detailed landmark models are not part of this featureset.`
          : `${name}; this feature exposes no height value. Regular extrusions are interactive, while detailed landmark models are not part of this featureset.`;
      },
    });
  }

  function clearWeather() {
    map.setRain(null);
    map.setSnow(null);
  }

  function applyWeather(mode) {
    clearWeather();
    if (mode === "rain") {
      map.setRain({
        density: ["interpolate", ["linear"], ["zoom"], 11, 0, 13, 0.48],
        intensity: 0.92,
        color: "#a8b6ca",
        opacity: 0.62,
        vignette: 0.72,
        "vignette-color": "#15121f",
        direction: [15, 78],
        "droplet-size": [2.1, 17],
        "distortion-strength": 0.42,
        "center-thinning": 0.08,
      });
    }
    if (mode === "snow") {
      map.setSnow({
        density: ["interpolate", ["linear"], ["zoom"], 11, 0, 13, 0.68],
        intensity: 0.82,
        "center-thinning": 0.1,
        direction: [0, 50],
        opacity: 0.9,
        color: "#ffffff",
        "flake-size": 0.55,
        vignette: 0.24,
        "vignette-color": "#ffffff",
      });
    }
  }

  function applyLabels(show) {
    [
      "showPlaceLabels",
      "showPointOfInterestLabels",
      "showRoadLabels",
      "showTransitLabels",
    ].forEach((property) => map.setConfigProperty("basemap", property, show));
  }

  function flyToCity(key) {
    const preset = CITY_PRESETS[key];
    metrics.city = preset.label;
    map.getSource("review-route")?.setData(makeRoute(preset));
    map.flyTo({
      ...preset,
      duration: 2800,
      curve: 1.35,
      speed: 0.65,
      essential: true,
    });
    setStatus(`${preset.label} is receiving an irresponsible amount of camera pitch.`);
  }

  async function runFrameTest() {
    benchmarkButton.disabled = true;
    setStatus("Measuring a six-second camera move on this browser and GPU.");

    const durationMs = 6000;
    const frameTimes = [];
    let previous = performance.now();
    const testStart = previous;

    map.easeTo({
      bearing: map.getBearing() + 105,
      pitch: Math.min(78, map.getPitch() + 3),
      duration: durationMs,
      easing: (t) => t * (2 - t),
      essential: true,
    });

    await new Promise((resolve) => {
      function sample(now) {
        frameTimes.push(now - previous);
        previous = now;
        if (now - testStart < durationMs) requestAnimationFrame(sample);
        else resolve();
      }
      requestAnimationFrame(sample);
    });

    const sorted = [...frameTimes].sort((a, b) => a - b);
    const measuredDuration = frameTimes.reduce((total, value) => total + value, 0);
    const p95Index = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
    metrics.frameTest = {
      durationMs: measuredDuration,
      frames: frameTimes.length,
      averageFps: (frameTimes.length / measuredDuration) * 1000,
      medianFrameMs: sorted[Math.floor(sorted.length / 2)],
      p95FrameMs: sorted[p95Index],
      longestFrameMs: sorted[sorted.length - 1],
      city: metrics.city,
      lightPreset: lightSelect.value,
      weather: weatherSelect.value,
      show3dObjects: objectToggle.checked,
      show3dFacades: facadeToggle.checked,
    };
    updateEvidencePanel();
    benchmarkButton.disabled = false;
    exportButton.disabled = false;
    setStatus(
      `Measured ${metrics.frameTest.frames} frames; this number describes this machine, viewport, scene, and six-second move only.`,
    );
  }

  function exportEvidence() {
    const payload = {
      ...metrics,
      testedAt: new Date().toISOString(),
      viewport: { width: window.innerWidth, height: window.innerHeight },
      devicePixelRatio: window.devicePixelRatio,
      errors: [...errors],
      camera: {
        center: map.getCenter().toArray(),
        zoom: map.getZoom(),
        pitch: map.getPitch(),
        bearing: map.getBearing(),
      },
    };
    window.__mapboxReviewEvidence = payload;
    const blob = new Blob([`${JSON.stringify(payload, null, 2)}\n`], {
      type: "application/json",
    });
    const href = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.download = "mapbox-3d-city-evidence.json";
    anchor.click();
    URL.revokeObjectURL(href);
  }

  function wireControls() {
    citySelect.addEventListener("change", () => flyToCity(citySelect.value));
    lightSelect.addEventListener("change", () => {
      map.setConfigProperty("basemap", "lightPreset", lightSelect.value);
      setStatus(`${lightSelect.value} lighting applied without reloading the style.`);
    });
    weatherSelect.addEventListener("change", () => {
      applyWeather(weatherSelect.value);
      setStatus(`${weatherSelect.value} selected; yes, weather is a style property now.`);
    });
    objectToggle.addEventListener("change", () => {
      map.setConfigProperty("basemap", "show3dObjects", objectToggle.checked);
    });
    facadeToggle.addEventListener("change", () => {
      map.setConfigProperty("basemap", "show3dFacades", facadeToggle.checked);
    });
    labelToggle.addEventListener("change", () => applyLabels(labelToggle.checked));
    routeToggle.addEventListener("change", () => {
      const visibility = routeToggle.checked ? "visible" : "none";
      map.setLayoutProperty("review-route-glow", "visibility", visibility);
      map.setLayoutProperty("review-route-core", "visibility", visibility);
    });
    cinematicButton.addEventListener("click", () => {
      const preset = CITY_PRESETS[citySelect.value];
      map.flyTo({
        center: preset.center,
        zoom: preset.zoom + 0.75,
        pitch: 79,
        bearing: preset.bearing + 115,
        duration: 6500,
        curve: 1.55,
        speed: 0.45,
        essential: true,
      });
      setStatus("Running the camera move responsible for most of the word cinematic.");
    });
    benchmarkButton.addEventListener("click", runFrameTest);
    exportButton.addEventListener("click", exportEvidence);
  }

  function startMap(accessToken) {
    if (!window.mapboxgl) {
      tokenError.textContent = "Mapbox GL JS did not load from the CDN.";
      return;
    }
    if (!mapboxgl.supported()) {
      tokenError.textContent = "This browser lacks usable WebGL support for the demo.";
      return;
    }

    startedAt = performance.now();
    map = new mapboxgl.Map({
      accessToken,
      container: "map",
      style: "mapbox://styles/mapbox/standard",
      center: CITY_PRESETS["lower-manhattan"].center,
      zoom: CITY_PRESETS["lower-manhattan"].zoom,
      pitch: CITY_PRESETS["lower-manhattan"].pitch,
      bearing: CITY_PRESETS["lower-manhattan"].bearing,
      antialias: true,
      collectResourceTiming: true,
      attributionControl: true,
      config: {
        basemap: {
          theme: "custom",
          lightPreset: "night",
          show3dObjects: true,
          show3dBuildings: true,
          show3dTrees: true,
          show3dLandmarks: true,
          show3dFacades: true,
          showPlaceLabels: false,
          showPointOfInterestLabels: false,
          showRoadLabels: false,
          showTransitLabels: false,
          colorWater: "#0b1026",
          colorLand: "#171429",
          colorBuildings: "#6962d8",
          colorRoads: "#4d4968",
          colorMotorways: "#f04fc6",
          colorBuildingHighlight: "#40e0ff",
          colorBuildingSelect: "#ff4fd8",
        },
      },
    });

    map.addControl(new mapboxgl.NavigationControl({ visualizePitch: true }), "bottom-right");
    map.addControl(new mapboxgl.ScaleControl({ maxWidth: 120 }), "bottom-left");

    map.on("error", ({ error }) => {
      const message = redactTokens(error?.message || String(error));
      errors.push({ at: new Date().toISOString(), message });
      metrics.errors = [...errors];
      setStatus(`Mapbox error: ${message}`);
    });

    map.on("style.load", () => {
      addReviewRoute();
      addBuildingInteractions();
      applyWeather("clear");
    });

    map.once("load", () => {
      metrics.libraryVersion = mapboxgl.version;
      metrics.webgl = getWebGLRenderer();
      metrics.testedAt = new Date().toISOString();
      updateEvidencePanel();
    });

    map.on("idle", () => {
      if (firstIdleRecorded) return;
      firstIdleRecorded = true;
      metrics.firstIdleMs = performance.now() - startedAt;
      updateEvidencePanel();
      setControlsEnabled(true);
      setStatus("First idle reached; the tiny expensive city is operational.");
    });

    wireControls();
    tokenInput.value = "";
    tokenDialog.close();
    setStatus("Loading Mapbox Standard, buildings, landmark models, trees, and lighting.");
  }

  tokenForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const token = tokenInput.value.trim();
    if (!token.startsWith("pk.")) {
      tokenError.textContent = "Use a public Mapbox token beginning with pk.; never paste an sk. token here.";
      return;
    }
    tokenError.textContent = "";
    startMap(token);
  });
})();
