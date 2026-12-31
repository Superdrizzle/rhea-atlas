/* Rhea Atlas — Leaflet map controller and UI logic. */
(function () {
  'use strict';

  // Planetary Gazetteer longitudes are often published in 0..360°E; Leaflet's
  // equirectangular world runs -180..180, so fold anything above 180° west.
  var places = (window.RHEA_PLACES || []).map(function (p) {
    if (p.lng > 180) {
      var q = {};
      for (var k in p) { if (Object.prototype.hasOwnProperty.call(p, k)) q[k] = p[k]; }
      q.lng = p.lng - 360;
      return q;
    }
    return p;
  });
  var icons = window.RHEA_ICONS || {};
  var byId = {};
  places.forEach(function (p) { byId[p.id] = p; });
  var sounds = window.RHEA_SOUNDS || [];

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // Rhea constants, imagery bounds and home view (NASA Rhea Trek).
  var APP_NAME = 'Rhea Atlas';
  var BODY_RADIUS_RATIO = 763800 / 6371000;
  var HOME = { lat: -14.0, lng: -111.5, zoom: 4.4, zoomPortrait: 3.7 };
  var DETAIL_LAYERS = [
    {
      id: 'inktomi', folder: 'inktomi', zIndex: 2,
      minZoom: 1, minNativeZoom: 5, maxNativeZoom: 6,
      bounds: [[-30.0, -130.0], [5.0, -95.0]]
    }
  ];

  var map, baseLayer, detailLayers = [], markerLayer, markers = {}, selectedId = null;
  var searchFilter = 'all', resultList = [], activeIndex = 0, toastTimer = null, hintDismissed = false;
  var STYLE_NAMES = { natural: 'Natural', vivid: 'Vivid', mono: 'Mono scan' };

  var state = { style: 'natural', hires: true, pins: true, highres: false };
  try {
    var saved = JSON.parse(localStorage.getItem('rhea-atlas-prefs') || '{}');
    if (saved && STYLE_NAMES[saved.style]) state.style = saved.style;
    if (typeof saved.hires === 'boolean') state.hires = saved.hires;
    if (typeof saved.pins === 'boolean') state.pins = saved.pins;
    if (typeof saved.voice === 'boolean') state.voice = saved.voice;
    if (typeof saved.highres === 'boolean') state.highres = saved.highres;
  } catch (e) { /* storage unavailable — use defaults */ }

  function savePrefs() {
    try { localStorage.setItem('rhea-atlas-prefs', JSON.stringify(state)); } catch (e) { /* ignore */ }
  }

  function fmtCoord(lat, lng) {
    var ns = lat >= 0 ? 'N' : 'S';
    var ew = lng >= 0 ? 'E' : 'W';
    return Math.abs(lat).toFixed(2) + '°' + ns + ' · ' + Math.abs(lng).toFixed(2) + '°' + ew;
  }

  function toast(msg, ms) {
    var el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, ms || 1900);
  }

  function dismissHint() {
    if (hintDismissed) return;
    hintDismissed = true;
    $('hint').classList.add('hide');
  }

  // ---------- Map setup ----------
  function makeMarker(p) {
    var side = p.labelSide || 'right';
    var html = '<div class="site-marker ' + p.cat + ' type-' + p.type + (p.live ? ' rover-live' : '') + ' label-' + side + '" data-id="' + p.id + '">' +
      (p.live ? '<span class="marker-pulse"></span>' : '') +
      '<span class="marker-pin">' + icons[p.type] + '</span>' +
      '<span class="marker-label">' + esc(p.name) + (p.live ? '<small>Live</small>' : '') + '</span>' +
      '</div>';
    var marker = L.marker([p.lat, p.lng], {
      icon: L.divIcon({ className: 'site-div-icon', html: html, iconSize: [1, 1], iconAnchor: [0, 0] }),
      keyboard: false,
      title: p.name,
      riseOnHover: true,
      zIndexOffset: p.live ? 700 : 0
    });
    marker.on('click', function (ev) {
      if (ev && ev.originalEvent) L.DomEvent.stopPropagation(ev.originalEvent);
      dismissHint();
      selectPlace(p.id, { fly: false });
    });
    return marker;
  }

  function updateZoomClasses() {
    if (!map) return;
    var z = map.getZoom();
    var c = map.getContainer();
    c.classList.toggle('low-zoom', z < 3.6);
    c.classList.toggle('very-low-zoom', z < 2.9);
  }

  function updateActiveMarker() {
    Object.keys(markers).forEach(function (id) {
      var el = markers[id].getElement();
      if (el) {
        var node = el.querySelector('.site-marker');
        if (node) node.classList.toggle('is-active', id === selectedId);
      }
    });
  }

  function initMap() {
    var portrait = window.innerWidth < 600;
    map = L.map('map', {
      crs: L.CRS.EPSG4326,
      center: [HOME.lat, HOME.lng],
      zoom: portrait ? HOME.zoomPortrait : HOME.zoom,
      minZoom: 1,
      maxZoom: 17,
      zoomSnap: 0.25,
      zoomDelta: 0.75,
      wheelPxPerZoomLevel: 100,
      wheelDebounceTime: 30,
      maxBounds: [[-90, -180], [90, 180]],
      maxBoundsViscosity: 0.8,
      attributionControl: false,
      zoomControl: false,
      inertia: true,
      inertiaDeceleration: 2600,
      easeLinearity: 0.25,
      worldCopyJump: false
    });

    // Global Cassini DLR basemap mosaic: 512px WebP tiles, native folders 1..4, bundled offline.
    baseLayer = L.tileLayer('tiles/global/{z}/{x}/{y}.webp', {
      tileSize: 512,
      minZoom: 1,
      maxZoom: 17,
      minNativeZoom: 1,
      maxNativeZoom: 4,
      bounds: [[-90, -180], [90, 180]],
      noWrap: true,
      keepBuffer: 4,
      updateWhenIdle: false,
      zIndex: 1
    });
    baseLayer.addTo(map);

    // Bundled high-resolution detail layers (256px WebP tiles), stacked by zIndex.
    DETAIL_LAYERS.forEach(function (d) {
      var layer = L.tileLayer('tiles/' + d.folder + '/{z}/{x}/{y}.webp', {
        tileSize: 256,
        minZoom: d.minZoom,
        maxZoom: 17,
        minNativeZoom: d.minNativeZoom,
        maxNativeZoom: d.maxNativeZoom,
        bounds: d.bounds,
        noWrap: true,
        keepBuffer: 3,
        updateWhenIdle: false,
        zIndex: d.zIndex
      });
      detailLayers.push(layer);
      if (state.hires) layer.addTo(map);
    });

    // Markers
    markerLayer = L.layerGroup();
    places.forEach(function (p) {
      var m = makeMarker(p);
      markers[p.id] = m;
      markerLayer.addLayer(m);
    });
    if (state.pins) markerLayer.addTo(map);

    // Rhea-calibrated scale bar (Leaflet assumes Earth's radius by default).
    var PlanetScale = L.Control.Scale.extend({
      _update: function () {
        var mp = this._map;
        if (!mp) return;
        var y = mp.getSize().y / 2;
        var earthMeters = mp.distance(mp.containerPointToLatLng([0, y]), mp.containerPointToLatLng([this.options.maxWidth, y]));
        this._updateScales(earthMeters * BODY_RADIUS_RATIO);
      }
    });
    new PlanetScale({ position: 'bottomright', imperial: false, maxWidth: 100 }).addTo(map);

    updateZoomClasses();
    updateCoordReadout();

    map.on('zoomend', updateZoomClasses);
    map.on('move', updateCoordReadout);
    map.on('dragstart zoomstart', dismissHint);
    map.on('click', function () {
      closeCard();
      closeLayers();
    });

    // Close loader once the first tiles are ready.
    map.whenReady(function () {
      setTimeout(function () { $('loader').classList.add('done'); }, 380);
    });
    setTimeout(function () { $('loader').classList.add('done'); }, 3600);
  }

  function updateCoordReadout() {
    if (!map) return;
    var c = map.getCenter();
    $('coordText').textContent = fmtCoord(c.lat, c.lng);
  }

  // ---------- High-res streamed Cassini images ----------
  function galleryItems(p){ return (window.RHEA_GALLERY||{})[p.id]||[]; }
  function streamPlaceImage(p){
    var img=$('placeImg'); if(!img) return;
    var items=p?galleryItems(p):[];
    if(!state.highres||!items.length){ img.hidden=true; img.removeAttribute('src'); return; }
    img.hidden=true;
    img.onload=function(){ img.hidden=false; };
    img.onerror=function(){ img.hidden=true; toast('🛰 High-res image unavailable (offline?)'); };
    img.alt=p.name+' — '+items[0].title+' · NASA '+items[0].nasa_id;
    img.src=items[0].url;
  }
  function renderGallery(p){
    var box=$('placeGallery'); if(!box) return;
    var items=p?galleryItems(p):[];
    if(!items.length){ box.hidden=true; box.innerHTML=''; return; }
    box.hidden=false;
    if(!state.highres){
      box.innerHTML='<figure style="flex:1 1 auto"><figcaption style="font-size:11px">📷 '+items.length+' high-res Cassini images — turn on 🛰 High-res images in Layers to stream them</figcaption></figure>';
      return;
    }
    box.innerHTML=items.map(function(it,i){
      return '<figure data-i="'+i+'"><img loading="lazy" src="'+it.url+'" alt="'+esc(it.title)+'"><figcaption>'+esc(it.title)+' · NASA '+esc(it.nasa_id)+'</figcaption></figure>';
    }).join('');
    Array.prototype.forEach.call(box.querySelectorAll('figure'),function(fig){
      fig.addEventListener('click',function(){
        var it=items[Number(fig.getAttribute('data-i'))];
        $('lightboxImg').src=it.url; $('lightboxCap').textContent=it.title+' · NASA/JPL-Caltech/SSI · '+it.nasa_id;
        $('lightbox').hidden=false;
      });
    });
  }
  function setHighres(on,announce){
    state.highres=!!on; savePrefs();
    var sw=$('toggleHighres');
    if(sw){ sw.classList.toggle('on',state.highres); sw.setAttribute('aria-checked',state.highres?'true':'false'); }
    if(selectedId){ streamPlaceImage(byId[selectedId]); renderGallery(byId[selectedId]); }
    if(announce) toast(state.highres?'🛰 High-res streaming on':'🛰 High-res streaming off');
  }


  // ---------- AI voice descriptions (same Aria neural voice as Ares) ----------
  var voiceDuckedAudio = false, voiceEl = null;
  function speakDescription(p) {
    if (!state.voice || !p) return;
    var text = p.desc;
    if (audioIsPlaying()) { voiceDuckedAudio = true; pauseAudio(); }
    if (!voiceEl) {
      voiceEl = new Audio();
      voiceEl.addEventListener('ended', function () { window.aresVoiceDone(); });
    }
    voiceEl.onerror = function () { speakWithTts(text); };
    voiceEl.src = 'voice/' + p.id + '.mp3';
    var vp = voiceEl.play();
    if (vp && typeof vp.catch === 'function') vp.catch(function () { speakWithTts(text); });
  }
  function speakWithTts(text) {
    if (window.Android && typeof window.Android.speak === 'function') {
      window.Android.speak(text);
    } else if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.rate = 0.98; u.pitch = 0.95;
      u.onend = u.onerror = function () { window.aresVoiceDone(); };
      window.speechSynthesis.speak(u);
    } else { window.aresVoiceDone(); }
  }
  function stopVoice() {
    if (voiceEl) { voiceEl.pause(); try { voiceEl.currentTime = 0; } catch (e) {} }
    if (window.Android && typeof window.Android.stopSpeaking === 'function') window.Android.stopSpeaking();
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    window.aresVoiceDone();
  }
  window.aresVoiceDone = function () {
    if (voiceDuckedAudio) { voiceDuckedAudio = false; playAudio(); }
  };
  function setVoice(on, announce) {
    state.voice = !!on; savePrefs();
    var sw = $('toggleVoice');
    if (sw) { sw.classList.toggle('on', state.voice); sw.setAttribute('aria-checked', state.voice ? 'true' : 'false'); }
    if (!state.voice) stopVoice();
    if (announce) toast(state.voice ? '🔊 Voice descriptions on' : '🔇 Voice descriptions off');
  }

  // ---------- Place card ----------
  function selectPlace(id, opts) {
    opts = opts || {};
    var p = byId[id];
    if (!p) return;
    selectedId = id;

    $('placeName').textContent = p.name;
    $('placeSub').textContent = p.sub;
    $('placeCat').textContent = p.cat === 'mission' ? 'Mission' : 'Landmark';
    $('placeTag').textContent = p.tag;
    $('placeDesc').textContent = p.desc;
    $('placeGlyph').className = 'place-glyph' + (p.cat === 'landmark' ? ' landmark' : '');
    $('placeGlyph').innerHTML = icons[p.type] || '';
    $('placeFacts').innerHTML = p.facts.map(function (f) {
      return '<div class="fact"><span>' + esc(f.k) + '</span><b>' + esc(f.v) + '</b></div>';
    }).join('');

    var placeClips = sounds.filter(function (s) { return s.placeId === id; });
    var cardAudio = $('cardAudio');
    cardAudio.hidden = !placeClips.length;
    if (placeClips.length) {
      $('cardAudioTitle').textContent = 'Hear ' + p.name;
      $('cardAudioSub').textContent = placeClips.length + (placeClips.length === 1 ? ' clip' : ' clips') + ' · procedural sonification';
      cardAudio.setAttribute('aria-label', 'Listen to ' + placeClips.length + ' original procedural sonifications for ' + p.name);
    }
    updateCardAudio();
    speakDescription(p);
    streamPlaceImage(p);
    renderGallery(p);

    var card = $('placeCard');
    card.classList.add('open');
    card.setAttribute('aria-hidden', 'false');
    document.body.classList.add('card-open');
    dismissHint();
    updateActiveMarker();

    if (opts.fly) {
      var zoom = p.zoom;
      if (window.innerWidth < 600 && zoom > 14.5) zoom = 14.2;
      map.flyTo([p.lat, p.lng], zoom, { duration: 1.05, easeLinearity: 0.22 });
    }
  }

  function closeCard() {
    stopVoice();
    var card = $('placeCard');
    if (!card.classList.contains('open')) return;
    card.classList.remove('open');
    card.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('card-open');
    selectedId = null;
    updateActiveMarker();
  }

  function centerOnSelected() {
    var p = byId[selectedId];
    if (!p) return;
    var zoom = p.zoom;
    if (window.innerWidth < 600 && zoom > 14.5) zoom = 14.2;
    map.flyTo([p.lat, p.lng], zoom, { duration: 0.95, easeLinearity: 0.22 });
  }

  function shareSelected() {
    var p = byId[selectedId];
    if (!p) return;
    var text = p.name + ' — ' + p.sub + '\n' +
      p.desc + '\n' +
      fmtCoord(p.lat, p.lng) + ' · ' + p.facts.map(function (f) { return f.v; }).join(' · ') + '\n' +
      'Located with Rhea Atlas — real NASA imagery of Rhea.';
    if (window.Android && typeof window.Android.share === 'function') {
      window.Android.share(text);
    } else if (navigator.share) {
      navigator.share({ title: p.name + ' · ' + APP_NAME, text: text }).catch(function () {});
    } else {
      toast('Sharing is not available on this device');
    }
  }

  // ---------- Search ----------
  function openSearch() {
    closeLayers();
    closeAudio();
    closeCard();
    var ov = $('searchOverlay');
    ov.classList.add('open');
    ov.setAttribute('aria-hidden', 'false');
    $('searchClear').hidden = !$('searchInput').value;
    renderResults();
    setTimeout(function () {
      var input = $('searchInput');
      input.focus();
      if (input.setSelectionRange) { try { input.setSelectionRange(input.value.length, input.value.length); } catch (e) {} }
    }, 70);
  }

  function closeSearch() {
    var ov = $('searchOverlay');
    if (!ov.classList.contains('open')) return;
    ov.classList.remove('open');
    ov.setAttribute('aria-hidden', 'true');
    $('searchInput').blur();
  }

  function resultHtml(p) {
    return '<button class="result ' + p.cat + '" data-id="' + p.id + '" tabindex="-1">' +
      '<span class="result-icon">' + (icons[p.type] || '') + '</span>' +
      '<span class="result-main">' +
        '<span class="result-name">' + esc(p.name) + (p.live ? '<span class="result-tag">Live</span>' : '') + '</span>' +
        '<span class="result-meta">' + esc(p.sub) + ' · ' + esc(fmtCoord(p.lat, p.lng)) + '</span>' +
      '</span>' +
      '<span class="result-chevron">' + icons.chevron + '</span>' +
    '</button>';
  }

  function renderResults() {
    var raw = $('searchInput').value.trim();
    var q = raw.toLowerCase();
    resultList = places.filter(function (p) {
      if (searchFilter !== 'all' && p.cat !== searchFilter) return false;
      if (!q) return true;
      var hay = (p.name + ' ' + p.sub + ' ' + p.tag + ' ' + p.desc + ' ' + p.keywords).toLowerCase();
      return q.split(/\s+/).every(function (word) { return hay.indexOf(word) !== -1; });
    });
    activeIndex = 0;
    $('resultsTitle').textContent = q ? 'Results for “' + raw + '”' : (searchFilter === 'mission' ? 'Missions at Rhea' : searchFilter === 'landmark' ? 'Landmarks on Rhea' : 'Explore Rhea');
    $('resultsCount').textContent = resultList.length + (resultList.length === 1 ? ' place' : ' places');
    var box = $('searchResults');
    if (!resultList.length) {
      box.innerHTML = '<div class="empty"><b>No places found</b>Try “crater”, “rays”, “chasm” or “Cassini”.</div>';
      return;
    }
    box.innerHTML = resultList.map(resultHtml).join('');
    Array.prototype.forEach.call(box.querySelectorAll('.result'), function (btn) {
      btn.addEventListener('click', function () { chooseResult(btn.getAttribute('data-id')); });
    });
    highlightResult(false);
  }

  function highlightResult(scroll) {
    var nodes = $('searchResults').querySelectorAll('.result');
    Array.prototype.forEach.call(nodes, function (n, i) { n.classList.toggle('kbd-active', i === activeIndex); });
    if (scroll && nodes[activeIndex] && nodes[activeIndex].scrollIntoView) {
      nodes[activeIndex].scrollIntoView({ block: 'nearest' });
    }
  }

  function chooseResult(id) {
    closeSearch();
    selectPlace(id, { fly: true });
  }

  // ---------- Layers ----------
  function openLayers() {
    closeSearch();
    closeAudio();
    var panel = $('layersPanel');
    panel.classList.add('open');
    panel.setAttribute('aria-hidden', 'false');
    $('layersBtn').classList.add('active');
  }

  function closeLayers() {
    var panel = $('layersPanel');
    if (!panel.classList.contains('open')) return;
    panel.classList.remove('open');
    panel.setAttribute('aria-hidden', 'true');
    $('layersBtn').classList.remove('active');
  }

  function setHires(on, announce) {
    state.hires = !!on;
    detailLayers.forEach(function (layer) {
      if (on) {
        if (map && !map.hasLayer(layer)) layer.addTo(map);
      } else if (map && map.hasLayer(layer)) {
        map.removeLayer(layer);
      }
    });
    var sw = $('toggleHires');
    sw.classList.toggle('on', state.hires);
    sw.setAttribute('aria-checked', state.hires ? 'true' : 'false');
    savePrefs();
    if (announce) toast(state.hires ? 'Inktomi detail zoom on' : 'Inktomi detail off — global mosaic only');
  }

  function setPins(on, announce) {
    state.pins = !!on;
    if (on) {
      if (map && !map.hasLayer(markerLayer)) markerLayer.addTo(map);
      setTimeout(updateActiveMarker, 0);
    } else {
      if (map && map.hasLayer(markerLayer)) map.removeLayer(markerLayer);
    }
    var sw = $('toggleMarkers');
    sw.classList.toggle('on', state.pins);
    sw.setAttribute('aria-checked', state.pins ? 'true' : 'false');
    savePrefs();
    if (announce) toast(state.pins ? 'Mission & landmark pins on' : 'Pins hidden');
  }

  function setStyle(style, announce) {
    if (!STYLE_NAMES[style]) return;
    state.style = style;
    document.body.classList.remove('style-natural', 'style-vivid', 'style-mono');
    document.body.classList.add('style-' + style);
    Array.prototype.forEach.call($('styleGrid').querySelectorAll('.style-option'), function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-style') === style);
    });
    savePrefs();
    if (announce) toast('Surface style: ' + STYLE_NAMES[style]);
  }

  // ---------- About ----------
  function openAbout() {
    closeLayers();
    closeAudio();
    closeSearch();
    var ov = $('aboutOverlay');
    ov.classList.add('open');
    ov.setAttribute('aria-hidden', 'false');
  }

  function closeAbout() {
    var ov = $('aboutOverlay');
    if (!ov.classList.contains('open')) return;
    ov.classList.remove('open');
    ov.setAttribute('aria-hidden', 'true');
  }

  function goHome() {
    closeSearch();
    closeLayers();
    closeAudio();
    closeCard();
    dismissHint();
    map.flyTo([HOME.lat, HOME.lng], window.innerWidth < 600 ? HOME.zoomPortrait : HOME.zoom, { duration: 1.05, easeLinearity: 0.22 });
  }

  // ---------- Ambient sonifications ----------
  var soundEl = null, audioIdx = 0, audioLoadedIdx = -1, audioBuilt = false, audioRaf = 0, audioErrorNoted = false;

  function fmtAudioTime(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    var m = Math.floor(sec / 60), s = sec % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function currentSound() { return sounds[audioIdx] || null; }
  function audioIsPlaying() { return !!(soundEl && !soundEl.paused && !soundEl.ended); }

  function ensureAudio() {
    if (soundEl) return soundEl;
    soundEl = new Audio();
    soundEl.preload = 'auto';
    soundEl.addEventListener('play', updateAudioUi);
    soundEl.addEventListener('pause', updateAudioUi);
    soundEl.addEventListener('ended', onAudioEnded);
    soundEl.addEventListener('timeupdate', updateAudioPosition);
    soundEl.addEventListener('loadedmetadata', updateAudioPosition);
    soundEl.addEventListener('seeked', updateAudioPosition);
    soundEl.addEventListener('error', function () {
      updateAudioUi();
      if (!audioErrorNoted) {
        audioErrorNoted = true;
        toast('Could not play this clip');
        setTimeout(function () { audioErrorNoted = false; }, 2500);
      }
    });
    return soundEl;
  }

  function buildSoundUi() {
    if (audioBuilt) return;
    audioBuilt = true;
    if (!sounds.length) {
      $('audioBtn').hidden = true;
      $('audioList').innerHTML = '<div class="empty"><b>No clips found</b></div>';
      return;
    }
    $('audioCount').textContent = sounds.length + ' clips';
    $('audioList').innerHTML = sounds.map(function (s, i) {
      return '<button class="ap-item" data-index="' + i + '" aria-label="Play ' + esc(s.title) + '">' +
        '<span class="ap-item-icon" aria-hidden="true"><span class="ap-mini"><i></i><i></i><i></i><i></i></span></span>' +
        '<span class="ap-item-main"><b>' + esc(s.title) + '</b><small>' + esc(s.when) + '</small></span>' +
        '<span class="ap-item-side"><span class="ap-item-dur">' + fmtAudioTime(s.duration) + '</span>' +
        '<span class="ap-item-tag ' + esc(s.placeId) + '">' + esc(s.place) + '</span></span>' +
      '</button>';
    }).join('');
    loadAudioTrack(Math.max(0, sounds.findIndex(function (x) { return x.ambient; })), false);
  }

  function renderAudioWave(s) {
    var bars = (s.peaks || []).map(function (v) {
      return '<i style="--h:' + Math.max(6, Math.min(100, v)) + '%"></i>';
    }).join('');
    $('audioWave').innerHTML =
      '<span class="ap-bars base" aria-hidden="true">' + bars + '</span>' +
      '<span class="ap-bars live" aria-hidden="true">' + bars + '</span>' +
      '<span class="ap-wave-knob" id="audioKnob" aria-hidden="true"></span>';
  }

  function updateAudioProgress(pct, cur, dur) {
    pct = Math.max(0, Math.min(1, pct || 0));
    dur = dur || 0;
    var wave = $('audioWave');
    wave.style.setProperty('--p', pct.toFixed(4));
    wave.setAttribute('aria-valuenow', String(Math.round(pct * 100)));
    wave.setAttribute('aria-valuetext', fmtAudioTime(cur) + ' of ' + fmtAudioTime(dur));
    var live = wave.querySelector('.ap-bars.live');
    if (live) {
      var clip = 'inset(0 ' + (100 - pct * 100).toFixed(2) + '% 0 0)';
      live.style.clipPath = clip;
      live.style.webkitClipPath = clip;
    }
    $('audioTime').textContent = fmtAudioTime(cur);
    if (dur > 0) $('audioDur').textContent = fmtAudioTime(dur);
  }

  function updateAudioPosition() {
    if (!soundEl) return;
    var s = currentSound();
    if (!s) return;
    var dur = isFinite(soundEl.duration) && soundEl.duration > 0 ? soundEl.duration : s.duration;
    var cur = Math.min(soundEl.currentTime || 0, dur);
    updateAudioProgress(dur ? cur / dur : 0, cur, dur);
  }

  function tickAudio() {
    audioRaf = 0;
    updateAudioPosition();
    if (audioIsPlaying()) audioRaf = requestAnimationFrame(tickAudio);
  }

  function stopAudioTick() {
    if (audioRaf) { cancelAnimationFrame(audioRaf); audioRaf = 0; }
  }

  function updateAudioUi() {
    var playing = audioIsPlaying();
    var btn = $('audioPlayBtn');
    btn.classList.toggle('playing', playing);
    btn.setAttribute('aria-label', playing ? 'Pause clip' : 'Play clip');
    $('audioBtn').classList.toggle('playing', playing);
    Array.prototype.forEach.call($('audioList').querySelectorAll('.ap-item'), function (n, i) {
      n.classList.toggle('playing', playing && i === audioIdx);
    });
    if (playing) {
      updateAudioPosition();
      if (!audioRaf) audioRaf = requestAnimationFrame(tickAudio);
    } else {
      stopAudioTick();
      updateAudioPosition();
    }
    updateCardAudio();
  }

  function updateCardAudio() {
    var btn = $('cardAudio');
    if (!btn || btn.hidden) return;
    var cur = currentSound();
    var playing = audioIsPlaying() && cur && cur.placeId === selectedId;
    btn.classList.toggle('playing', !!playing);
    $('cardAudioCta').textContent = playing ? 'Playing' : 'Listen';
  }

  function loadAudioTrack(idx, autoplay) {
    if (!sounds.length) return;
    idx = Math.max(0, Math.min(sounds.length - 1, idx | 0));
    var el = ensureAudio();
    var s = sounds[idx];
    stopAudioTick();
    audioIdx = idx;
    audioLoadedIdx = idx;
    el.src = s.src;
    // Ambient track (Inktomi Ice Rays) loops at 30% in background;
    // manually chosen clips play once at full volume.
    el.loop = !!s.ambient;
    el.volume = s.ambient ? 0.3 : 1;
    try { el.load(); } catch (e) { /* ignore */ }
    $('audioTitle').textContent = s.title;
    $('audioMeta').textContent = s.instrument + ' · ' + s.when;
    $('audioMeta').title = s.instrument + ' · ' + s.when;
    $('audioCredit').textContent = s.credit;
    $('audioCredit').title = s.credit;
    $('audioDesc').textContent = s.desc;
    $('audioDur').textContent = fmtAudioTime(s.duration);
    $('audioTime').textContent = '0:00';
    renderAudioWave(s);
    updateAudioProgress(0, 0, s.duration);
    Array.prototype.forEach.call($('audioList').querySelectorAll('.ap-item'), function (n, i) {
      n.classList.toggle('active', i === idx);
      n.setAttribute('aria-current', i === idx ? 'true' : 'false');
    });
    updateAudioUi();
    if (autoplay) playAudio();
  }

  function playAudio() {
    if (!sounds.length) return;
    ensureAudio();
    if (audioLoadedIdx !== audioIdx) loadAudioTrack(audioIdx, false);
    var el = soundEl;
    if (el.ended) { try { el.currentTime = 0; } catch (e) { /* ignore */ } }
    var p = null;
    try { p = el.play(); } catch (e) { p = null; }
    if (p && typeof p.catch === 'function') {
      p.catch(function () {
        updateAudioUi();
        toast('Tap play to start audio');
      });
    }
  }

  function pauseAudio() {
    if (soundEl && !soundEl.paused) soundEl.pause();
  }

  function toggleAudio() {
    if (audioIsPlaying()) pauseAudio(); else playAudio();
  }

  function onAudioEnded() {
    stopAudioTick();
    if (audioIdx < sounds.length - 1) {
      loadAudioTrack(audioIdx + 1, true);
    } else {
      updateAudioUi();
      var s = currentSound();
      updateAudioProgress(0, 0, s ? s.duration : 0);
    }
  }

  function seekAudioTo(pct) {
    var s = currentSound();
    if (!s) return;
    var el = ensureAudio();
    var dur = isFinite(el.duration) && el.duration > 0 ? el.duration : s.duration;
    pct = Math.max(0, Math.min(1, pct || 0));
    var t = Math.max(0, Math.min(dur - 0.03, pct * dur));
    try { el.currentTime = t; } catch (e) { /* ignore */ }
    updateAudioProgress(dur ? t / dur : 0, t, dur);
  }

  function seekFromPointer(e) {
    var wave = $('audioWave');
    var rect = wave.getBoundingClientRect();
    if (!rect.width) return;
    var x = (e.clientX || 0) - rect.left - 8;
    seekAudioTo(x / Math.max(1, rect.width - 16));
  }

  function openAudio() {
    closeLayers();
    ensureAudio();
    var panel = $('audioPanel');
    panel.classList.add('open');
    panel.setAttribute('aria-hidden', 'false');
    $('audioBtn').classList.add('active');
    dismissHint();
  }

  function closeAudio() {
    var panel = $('audioPanel');
    if (panel.classList.contains('open')) {
      panel.classList.remove('open');
      panel.setAttribute('aria-hidden', 'true');
    }
    $('audioBtn').classList.remove('active');
    pauseAudio();
  }

  function openAudioForPlace(placeId) {
    openAudio();
    var first = -1;
    for (var i = 0; i < sounds.length; i++) {
      if (sounds[i].placeId === placeId) { first = i; break; }
    }
    if (first < 0) return;
    var cur = currentSound();
    if (cur && cur.placeId === placeId) {
      if (audioLoadedIdx !== audioIdx) loadAudioTrack(audioIdx, false);
      if (!audioIsPlaying()) playAudio();
    } else {
      loadAudioTrack(first, true);
    }
    var active = $('audioList').querySelector('.ap-item.active');
    if (active && active.scrollIntoView) {
      try { active.scrollIntoView({ block: 'nearest' }); } catch (e) { /* ignore */ }
    }
  }

  // ---------- Android back button hook ----------
  window.aresHandleBack = function () {
    if ($('aboutOverlay').classList.contains('open')) { closeAbout(); return true; }
    if ($('searchOverlay').classList.contains('open')) { closeSearch(); return true; }
    if ($('layersPanel').classList.contains('open')) { closeLayers(); return true; }
    if ($('audioPanel').classList.contains('open')) { closeAudio(); return true; }
    if ($('placeCard').classList.contains('open')) { closeCard(); return true; }
    return false;
  };
  window.aresPauseAudio = function () { pauseAudio(); };
  window.aresAudioState = function () {
    return {
      index: audioIdx, id: currentSound() && currentSound().id, playing: audioIsPlaying(),
      currentTime: soundEl ? soundEl.currentTime : 0, duration: soundEl ? soundEl.duration : 0,
      readyState: soundEl ? soundEl.readyState : 0, paused: soundEl ? soundEl.paused : null,
      error: soundEl && soundEl.error ? soundEl.error.code : null
    };
  };

  // ---------- Event wiring ----------
  function wireEvents() {
    $('brandBtn').addEventListener('click', goHome);
    $('searchTrigger').addEventListener('click', openSearch);
    $('searchClose').addEventListener('click', closeSearch);
    $('searchClear').addEventListener('click', function () {
      $('searchInput').value = '';
      $('searchClear').hidden = true;
      renderResults();
      $('searchInput').focus();
    });
    $('searchInput').addEventListener('input', function () {
      $('searchClear').hidden = !$('searchInput').value;
      renderResults();
    });
    $('searchInput').addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (resultList.length) { activeIndex = (activeIndex + 1) % resultList.length; highlightResult(true); }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (resultList.length) { activeIndex = (activeIndex - 1 + resultList.length) % resultList.length; highlightResult(true); }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (resultList.length) chooseResult(resultList[activeIndex].id);
      }
    });
    $('searchOverlay').addEventListener('click', function (e) { if (e.target === this) closeSearch(); });
    $('filterChips').addEventListener('click', function (e) {
      var chip = e.target.closest('.chip');
      if (!chip) return;
      searchFilter = chip.getAttribute('data-filter');
      Array.prototype.forEach.call(this.querySelectorAll('.chip'), function (c) { c.classList.toggle('active', c === chip); });
      renderResults();
      $('searchInput').focus();
    });

    $('cardClose').addEventListener('click', closeCard);
    $('centerBtn').addEventListener('click', centerOnSelected);
    $('shareBtn').addEventListener('click', shareSelected);
    $('cardAudio').addEventListener('click', function () {
      if (selectedId) openAudioForPlace(selectedId);
    });

    // Ambient sonification controls.
    $('audioBtn').addEventListener('click', function (e) {
      e.stopPropagation();
      if ($('audioPanel').classList.contains('open')) closeAudio(); else openAudio();
    });
    $('audioClose').addEventListener('click', closeAudio);
    $('audioPlayBtn').addEventListener('click', toggleAudio);
    $('audioList').addEventListener('click', function (e) {
      var item = e.target.closest ? e.target.closest('.ap-item') : null;
      if (!item) return;
      var idx = parseInt(item.getAttribute('data-index'), 10);
      if (isNaN(idx) || !sounds[idx]) return;
      if (idx === audioIdx && audioLoadedIdx === idx) {
        if (audioIsPlaying()) pauseAudio(); else playAudio();
      } else {
        loadAudioTrack(idx, true);
      }
      if (item.scrollIntoView) {
        try { item.scrollIntoView({ block: 'nearest' }); } catch (err) { /* ignore */ }
      }
    });
    (function wireWave() {
      var wave = $('audioWave');
      var dragging = false;
      wave.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        dragging = true;
        if (wave.setPointerCapture) { try { wave.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } }
        seekFromPointer(e);
      });
      wave.addEventListener('pointermove', function (e) { if (dragging) seekFromPointer(e); });
      ['pointerup', 'pointercancel'].forEach(function (t) {
        wave.addEventListener(t, function () { dragging = false; });
      });
      wave.addEventListener('keydown', function (e) {
        var s = currentSound();
        if (!s) return;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          var el = ensureAudio();
          var dur = isFinite(el.duration) && el.duration > 0 ? el.duration : s.duration;
          var cur = (el.currentTime || 0) / dur;
          seekAudioTo(cur + (e.key === 'ArrowLeft' ? -5 : 5) / dur);
        } else if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          toggleAudio();
        }
      });
    })();

    $('layersBtn').addEventListener('click', function (e) {
      e.stopPropagation();
      if ($('layersPanel').classList.contains('open')) closeLayers(); else openLayers();
    });
    $('layersClose').addEventListener('click', closeLayers);
    $('styleGrid').addEventListener('click', function (e) {
      var opt = e.target.closest('.style-option');
      if (opt) setStyle(opt.getAttribute('data-style'), true);
    });
    $('toggleHires').addEventListener('click', function () { setHires(!state.hires, true); });
    $('toggleHighres').addEventListener('click', function () { setHighres(!state.highres, true); });
    $('lightbox').addEventListener('click', function () { $('lightbox').hidden = true; });
    $('toggleMarkers').addEventListener('click', function () { setPins(!state.pins, true); });
    var tv = $('toggleVoice'); if (tv) tv.addEventListener('click', function () { setVoice(!state.voice, true); });
    $('aboutBtn').addEventListener('click', openAbout);
    $('aboutClose').addEventListener('click', closeAbout);
    $('aboutOverlay').addEventListener('click', function (e) { if (e.target === this) closeAbout(); });
    $('attribBtn').addEventListener('click', openAbout);

    $('zoomIn').addEventListener('click', function () { dismissHint(); map.zoomIn(0.75); });
    $('zoomOut').addEventListener('click', function () { dismissHint(); map.zoomOut(0.75); });
    $('roverBtn').addEventListener('click', function () {
      dismissHint();
      selectPlace('inktomi', { fly: true });
    });

    // Dismiss layers when clicking elsewhere on the page or map.
    document.addEventListener('click', function (e) {
      if (!$('layersPanel').classList.contains('open')) return;
      if ($('layersPanel').contains(e.target) || $('layersBtn').contains(e.target)) return;
      closeLayers();
    });

    // Keyboard shortcuts.
    document.addEventListener('keydown', function (e) {
      var tag = (e.target && e.target.tagName || '').toLowerCase();
      var typing = tag === 'input' || tag === 'textarea';
      if (e.key === 'Escape') {
        if ($('aboutOverlay').classList.contains('open')) { closeAbout(); e.preventDefault(); }
        else if ($('searchOverlay').classList.contains('open')) { closeSearch(); e.preventDefault(); }
        else if ($('layersPanel').classList.contains('open')) { closeLayers(); e.preventDefault(); }
        else if ($('audioPanel').classList.contains('open')) { closeAudio(); e.preventDefault(); }
        else if ($('placeCard').classList.contains('open')) { closeCard(); e.preventDefault(); }
      } else if (e.key === '/' && !typing && !$('searchOverlay').classList.contains('open')) {
        e.preventDefault();
        openSearch();
      }
    });

    // Pause when the page is hidden (app switched away, screen off).
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) pauseAudio();
    });

    window.addEventListener('resize', function () {
      if (map) setTimeout(function () { map.invalidateSize(); updateZoomClasses(); }, 160);
    });

    // Fade the hint automatically, and on first pointer/touch activity.
    setTimeout(dismissHint, 8500);
    ['pointerdown', 'touchstart'].forEach(function (evt) {
      document.addEventListener(evt, function (e) {
        if (e.target && e.target.closest && e.target.closest('.hint')) return;
        setTimeout(dismissHint, 3500);
      }, { passive: true });
    });
  }

  function init() {
    document.body.classList.remove('style-natural', 'style-vivid', 'style-mono');
    document.body.classList.add('style-' + state.style);
    Array.prototype.forEach.call($('styleGrid').querySelectorAll('.style-option'), function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-style') === state.style);
    });
    $('toggleHires').classList.toggle('on', state.hires);
    $('toggleHires').setAttribute('aria-checked', state.hires ? 'true' : 'false');
    $('toggleHighres').classList.toggle('on', state.highres);
    $('toggleHighres').setAttribute('aria-checked', state.highres ? 'true' : 'false');
    $('toggleMarkers').classList.toggle('on', state.pins);
    $('toggleMarkers').setAttribute('aria-checked', state.pins ? 'true' : 'false');

    initMap();
    buildSoundUi();
    wireEvents();
    // Autoplay ambient Rhea audio at 30% in background on startup
    // (WebView allows; browsers may require first tap — playAudio toasts then).
    if (sounds.length) loadAudioTrack(Math.max(0, sounds.findIndex(function (x) { return x.ambient; })), true);

    // Developer diagnostics for WebView logcat.
    window.addEventListener('error', function (e) {
      console.error('RheaAtlas JS error: ' + e.message + ' @ ' + e.filename + ':' + e.lineno);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
