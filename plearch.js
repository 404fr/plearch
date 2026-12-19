// DESCRIPTION: Adds a search bar to the left side of the bottom player bar to search within the currently playing playlist, queue songs, or play tracks directly in playlist context (preserving next track and shuffle).

/// <reference path="./globals.d.ts" />

(function Plearch() {
  const MAX_RENDERED_RESULTS = 60;
  const PAGE_SIZE = 500;
  const MAX_PAGES = 100;
  const SEARCH_DEBOUNCE_MS = 60;

  // Guard against double initialization
  if (window.__plearchInitialized) return;

  function waitForSpicetify(callback) {
    if (
      typeof Spicetify !== "undefined" &&
      Spicetify.Player &&
      Spicetify.Platform &&
      Spicetify.Platform.PlayerAPI
    ) {
      callback();
      return;
    }
    setTimeout(() => waitForSpicetify(callback), 250);
  }

  waitForSpicetify(() => {
    window.__plearchInitialized = true;

    // -------------------------------------------------------------------------
    // SVG Icons
    // -------------------------------------------------------------------------
    const ICONS = {
      search: `<svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M7 1.75a5.25 5.25 0 1 0 3.24 9.38l3.56 3.57a.75.75 0 1 0 1.06-1.06l-3.57-3.56A5.25 5.25 0 0 0 7 1.75ZM3.25 7a3.75 3.75 0 1 1 7.5 0 3.75 3.75 0 0 1-7.5 0Z"/></svg>`,
      close: `<svg viewBox="0 0 16 16" width="12" height="12" fill="currentColor" aria-hidden="true"><path d="M3.72 3.72a.75.75 0 0 1 1.06 0L8 6.94l3.22-3.22a.75.75 0 1 1 1.06 1.06L9.06 8l3.22 3.22a.75.75 0 1 1-1.06 1.06L8 9.06l-3.22 3.22a.75.75 0 0 1-1.06-1.06L6.94 8 3.72 4.78a.75.75 0 0 1 0-1.06Z"/></svg>`,
      play: `<svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M3 1.713a.7.7 0 0 1 1.05-.607l10.89 6.288a.7.7 0 0 1 0 1.212L4.05 14.894A.7.7 0 0 1 3 14.288V1.713Z"/></svg>`,
      queue: `<svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M16 15H2v-1.5h14V15zm0-4.5H2V9h14v1.5zm-8.034-6A5.484 5.484 0 0 1 7.187 6H13.5a2.5 2.5 0 0 0 0-5H7.966c.159.474.255.978.278 1.5H13.5a1 1 0 1 1 0 2H7.966zM2 2V0h1.5v2h2v1.5h-2v2H2v-2H0V2h2z"/></svg>`,
      check: `<svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M13.78 4.22a.75.75 0 0 1 0 1.06l-7.25 7.25a.75.75 0 0 1-1.06 0L2.22 9.28a.75.75 0 1 1 1.06-1.06L6 10.94l6.72-6.72a.75.75 0 0 1 1.06 0Z"/></svg>`,
      refresh: `<svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M13.5 8a5.5 5.5 0 1 1-1.61-3.89l1.06-1.06A7 7 0 1 0 15 8h-1.5Z"/><path d="M15 2v4h-4l4-4Z"/></svg>`,
      musicNote: `<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M10 2v7.1a2.5 2.5 0 1 1-1.5-2.29V3.25l5.5-1.1v5.95a2.5 2.5 0 1 1-1.5-2.29V3.7l-2.5.5Z"/></svg>`,
      playlist: `<svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M15 15H1v-1.5h14V15zm0-4.5H1V9h14v1.5zm-14-7A2.5 2.5 0 0 1 3.5 1h9a2.5 2.5 0 0 1 0 5h-9A2.5 2.5 0 0 1 1 3.5zm2.5-1a1 1 0 0 0 0 2h9a1 1 0 1 0 0-2h-9z"/></svg>`,
    };

    // -------------------------------------------------------------------------
    // Styles
    // -------------------------------------------------------------------------
    const STYLE_ID = "plearch-styles";
    function injectStyles() {
      if (document.getElementById(STYLE_ID)) return;
      const style = document.createElement("style");
      style.id = STYLE_ID;
      style.textContent = `
        /* Integration inside Spotify's left now-playing bar (red-splatter bottom row) */
        .main-nowPlayingBar-left {
          position: relative !important;
          display: flex !important;
          align-items: center !important;
          min-width: 0 !important;
          overflow: hidden !important;
          padding-right: 12px !important;
          box-sizing: border-box !important;
        }

        .main-nowPlayingBar-left > [data-testid="now-playing-widget"],
        .main-nowPlayingBar-left > .main-nowPlayingWidget-nowPlaying {
          display: flex !important;
          align-items: center !important;
          width: 100% !important;
          max-width: 100% !important;
          min-width: 0 !important;
          overflow: hidden !important;
        }

        /* Guarantee long titles/artists truncate cleanly and never push checkmark or center controls */
        .main-nowPlayingBar-left .main-nowPlayingWidget-trackInfo,
        .main-nowPlayingBar-left .main-trackInfo-container {
          flex: 1 1 auto !important;
          min-width: 0 !important;
          max-width: 100% !important;
          overflow: hidden !important;
          box-sizing: border-box !important;
        }

        .main-nowPlayingBar-left.plearch-no-badge .main-nowPlayingWidget-trackInfo,
        .main-nowPlayingBar-left.plearch-no-badge .main-trackInfo-container {
          padding-bottom: 24px !important;
        }

        .main-nowPlayingBar-left .main-trackInfo-contentWrapper,
        .main-nowPlayingBar-left .main-trackInfo-contentContainer,
        .main-nowPlayingBar-left .main-trackInfo-name,
        .main-nowPlayingBar-left .main-trackInfo-artists {
          min-width: 0 !important;
          max-width: 100% !important;
          overflow: hidden !important;
          text-overflow: ellipsis !important;
        }

        .main-nowPlayingBar-left .main-nowPlayingWidget-actionButtonWrapper,
        .main-nowPlayingBar-left [data-testid="add-button"] {
          flex: 0 0 auto !important;
        }

        /* Compact pill search bar anchored on the bottom row of left bar */
        #plearch-container {
          position: absolute;
          bottom: 4px;
          left: 70px;
          width: 200px;
          max-width: calc(100% - 76px);
          height: 22px;
          display: flex;
          align-items: center;
          padding: 0 6px 0 8px;
          gap: 5px;
          border-radius: 999px;
          background: rgba(var(--spice-rgb-text, 255, 255, 255), 0.08);
          border: 1px solid rgba(var(--spice-rgb-text, 255, 255, 255), 0.08);
          color: var(--spice-subtext, #b3b3b3);
          transition: background-color 150ms ease, border-color 150ms ease, box-shadow 150ms ease;
          box-sizing: border-box;
          z-index: 3;
        }

        #plearch-container:hover {
          background: rgba(var(--spice-rgb-text, 255, 255, 255), 0.13);
          border-color: rgba(var(--spice-rgb-text, 255, 255, 255), 0.16);
          color: var(--spice-text, #ffffff);
        }

        #plearch-container.plearch-focused {
          background: rgba(var(--spice-rgb-text, 255, 255, 255), 0.16);
          border-color: var(--spice-button, #1db954);
          box-shadow: 0 0 0 1px rgba(29, 185, 84, 0.25);
          color: var(--spice-text, #ffffff);
        }

        #plearch-container.plearch-unavailable {
          opacity: 0.6;
        }

        #plearch-search-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          opacity: 0.85;
          pointer-events: none;
        }

        #plearch-search-icon svg {
          width: 12px;
          height: 12px;
        }

        #plearch-input {
          width: 100%;
          min-width: 0;
          height: 100%;
          margin: 0;
          padding: 0;
          border: none;
          outline: none;
          background: transparent;
          color: var(--spice-text, #ffffff);
          font-family: inherit;
          font-size: 11.5px;
          font-weight: 400;
          line-height: 1;
        }

        #plearch-input::placeholder {
          color: var(--spice-subtext, #a7a7a7);
          opacity: 0.9;
        }

        #plearch-clear-btn {
          display: none;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          width: 16px;
          height: 16px;
          padding: 0;
          border: none;
          border-radius: 50%;
          background: rgba(var(--spice-rgb-text, 255, 255, 255), 0.12);
          color: var(--spice-text, #ffffff);
          cursor: pointer;
          transition: background-color 120ms ease, transform 120ms ease;
        }

        #plearch-clear-btn.plearch-visible {
          display: flex;
        }

        #plearch-clear-btn:hover {
          background: rgba(var(--spice-rgb-text, 255, 255, 255), 0.24);
          transform: scale(1.06);
        }

        /* Compact icon-only state when left bar has very little space */
        #plearch-container.plearch-compact:not(.plearch-focused):not(.plearch-has-query) {
          padding: 0;
          justify-content: center;
          cursor: pointer;
        }

        #plearch-container.plearch-compact:not(.plearch-focused):not(.plearch-has-query) #plearch-input {
          position: absolute;
          inset: 0;
          opacity: 0;
          cursor: pointer;
        }

        /* Floating results popup (mounted on document.body so never clipped) */
        #plearch-popup {
          position: fixed;
          width: 380px;
          max-width: calc(100vw - 24px);
          max-height: min(440px, calc(100vh - 126px));
          display: flex;
          flex-direction: column;
          background: var(--spice-card, #1e1e1e);
          color: var(--spice-text, #ffffff);
          border: 1px solid rgba(var(--spice-rgb-text, 255, 255, 255), 0.1);
          border-radius: 10px;
          box-shadow: 0 14px 40px rgba(0, 0, 0, 0.55), 0 2px 8px rgba(0, 0, 0, 0.35);
          z-index: 9999;
          overflow: hidden;
          opacity: 0;
          transform: translateY(6px);
          pointer-events: none;
          transition: opacity 130ms ease, transform 130ms ease;
          backdrop-filter: blur(18px);
          -webkit-backdrop-filter: blur(18px);
        }

        #plearch-popup.plearch-open {
          opacity: 1;
          transform: translateY(0);
          pointer-events: auto;
        }

        .plearch-header {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 9px 12px;
          border-bottom: 1px solid rgba(var(--spice-rgb-text, 255, 255, 255), 0.08);
          background: rgba(0, 0, 0, 0.16);
          flex-shrink: 0;
        }

        .plearch-header-icon {
          display: flex;
          align-items: center;
          color: var(--spice-button, #1db954);
          flex-shrink: 0;
        }

        .plearch-header-title {
          font-size: 12px;
          font-weight: 700;
          color: var(--spice-text, #ffffff);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          flex: 1 1 auto;
          min-width: 0;
        }

        .plearch-header-badge {
          font-size: 10.5px;
          font-weight: 600;
          color: var(--spice-subtext, #b3b3b3);
          background: rgba(var(--spice-rgb-text, 255, 255, 255), 0.08);
          padding: 2px 7px;
          border-radius: 999px;
          flex-shrink: 0;
          white-space: nowrap;
        }

        .plearch-refresh-btn {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 24px;
          height: 24px;
          padding: 0;
          border: none;
          border-radius: 50%;
          background: transparent;
          color: var(--spice-subtext, #b3b3b3);
          cursor: pointer;
          flex-shrink: 0;
          transition: background-color 120ms ease, color 120ms ease;
        }

        .plearch-refresh-btn:hover {
          background: rgba(var(--spice-rgb-text, 255, 255, 255), 0.1);
          color: var(--spice-text, #ffffff);
        }

        .plearch-refresh-btn.plearch-spinning svg {
          animation: plearch-spin 700ms linear infinite;
        }

        @keyframes plearch-spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }

        .plearch-results {
          flex: 1 1 auto;
          overflow-y: auto;
          overflow-x: hidden;
          padding: 6px;
          scrollbar-width: thin;
          scrollbar-color: rgba(var(--spice-rgb-text, 255, 255, 255), 0.2) transparent;
        }

        .plearch-results::-webkit-scrollbar {
          width: 6px;
        }

        .plearch-results::-webkit-scrollbar-thumb {
          background: rgba(var(--spice-rgb-text, 255, 255, 255), 0.2);
          border-radius: 3px;
        }

        .plearch-results::-webkit-scrollbar-track {
          background: transparent;
        }

        .plearch-row {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 6px 8px;
          border-radius: 6px;
          cursor: pointer;
          user-select: none;
          transition: background-color 90ms ease;
        }

        .plearch-row:hover,
        .plearch-row.plearch-active {
          background: rgba(var(--spice-rgb-text, 255, 255, 255), 0.1);
        }

        .plearch-row.plearch-unplayable {
          opacity: 0.45;
          cursor: not-allowed;
        }

        .plearch-art {
          position: relative;
          width: 36px;
          height: 36px;
          border-radius: 4px;
          overflow: hidden;
          flex-shrink: 0;
          background: rgba(var(--spice-rgb-text, 255, 255, 255), 0.08);
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--spice-subtext, #a7a7a7);
        }

        .plearch-art img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
        }

        .plearch-art-overlay {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(0, 0, 0, 0.58);
          color: #ffffff;
          opacity: 0;
          transition: opacity 90ms ease;
        }

        .plearch-row:not(.plearch-unplayable):hover .plearch-art-overlay,
        .plearch-row:not(.plearch-unplayable).plearch-active .plearch-art-overlay {
          opacity: 1;
        }

        .plearch-meta {
          flex: 1 1 auto;
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 2px;
        }

        .plearch-title {
          font-size: 13px;
          font-weight: 500;
          color: var(--spice-text, #ffffff);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          line-height: 1.25;
        }

        .plearch-row.plearch-playing .plearch-title {
          color: var(--spice-button, #1db954);
          font-weight: 600;
        }

        .plearch-sub {
          display: flex;
          align-items: center;
          gap: 5px;
          font-size: 11.5px;
          color: var(--spice-subtext, #a7a7a7);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          line-height: 1.2;
        }

        .plearch-sub-text {
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .plearch-explicit {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 13px;
          height: 13px;
          border-radius: 2px;
          background: rgba(var(--spice-rgb-text, 255, 255, 255), 0.58);
          color: var(--spice-card, #121212);
          font-size: 8.5px;
          font-weight: 800;
          line-height: 1;
          flex-shrink: 0;
        }

        .plearch-highlight {
          background: rgba(29, 185, 84, 0.25);
          color: var(--spice-text, #ffffff);
          border-radius: 2px;
          padding: 0 1px;
        }

        .plearch-duration {
          font-size: 11px;
          color: var(--spice-subtext, #a7a7a7);
          font-variant-numeric: tabular-nums;
          flex-shrink: 0;
        }

        .plearch-actions {
          display: flex;
          align-items: center;
          gap: 4px;
          flex-shrink: 0;
          opacity: 0.55;
          transition: opacity 90ms ease;
        }

        .plearch-row:hover .plearch-actions,
        .plearch-row.plearch-active .plearch-actions {
          opacity: 1;
        }

        .plearch-action-btn {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 28px;
          height: 28px;
          padding: 0;
          border: none;
          border-radius: 50%;
          background: rgba(var(--spice-rgb-text, 255, 255, 255), 0.06);
          color: var(--spice-text, #ffffff);
          cursor: pointer;
          transition: background-color 110ms ease, color 110ms ease, transform 110ms ease;
        }

        .plearch-action-btn:hover:not(:disabled) {
          background: rgba(var(--spice-rgb-text, 255, 255, 255), 0.18);
          transform: scale(1.06);
        }

        .plearch-action-btn.plearch-play-btn:hover:not(:disabled) {
          background: var(--spice-button, #1db954);
          color: #000000;
        }

        .plearch-action-btn.plearch-queued {
          background: rgba(29, 185, 84, 0.22);
          color: var(--spice-button, #1db954);
        }

        .plearch-action-btn:disabled {
          opacity: 0.35;
          cursor: not-allowed;
        }

        .plearch-state {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
          gap: 8px;
          padding: 26px 18px;
          color: var(--spice-subtext, #b3b3b3);
          font-size: 12.5px;
          line-height: 1.4;
        }

        .plearch-state strong {
          color: var(--spice-text, #ffffff);
          font-size: 13px;
        }

        .plearch-spinner {
          width: 20px;
          height: 20px;
          border: 2px solid rgba(var(--spice-rgb-text, 255, 255, 255), 0.18);
          border-top-color: var(--spice-button, #1db954);
          border-radius: 50%;
          animation: plearch-spin 700ms linear infinite;
        }

        .plearch-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding: 7px 12px;
          border-top: 1px solid rgba(var(--spice-rgb-text, 255, 255, 255), 0.08);
          background: rgba(0, 0, 0, 0.16);
          font-size: 10.5px;
          color: var(--spice-subtext, #a7a7a7);
          flex-shrink: 0;
        }

        .plearch-hints {
          display: flex;
          align-items: center;
          gap: 8px;
          white-space: nowrap;
        }

        .plearch-kbd {
          display: inline-block;
          padding: 1px 4px;
          border-radius: 3px;
          background: rgba(var(--spice-rgb-text, 255, 255, 255), 0.1);
          color: var(--spice-text, #ffffff);
          font-size: 9.5px;
          font-weight: 600;
          line-height: 1.3;
          font-family: inherit;
        }
      `;
      document.head.appendChild(style);
    }

    // -------------------------------------------------------------------------
    // State & Cache
    // -------------------------------------------------------------------------
    const contextCache = new Map(); // contextUri -> { title, type, tracks, fetchedAt }
    const inFlightLoads = new Map(); // contextUri -> Promise

    const state = {
      contextUri: null,
      contextType: null, // "playlist" | "collection" | "album" | "local" | null
      contextTitle: "",
      tracks: [],
      matches: [],
      totalMatches: 0,
      activeIndex: 0,
      isOpen: false,
      isLoading: false,
      error: null,
      query: "",
      searchTimer: null,
    };

    // DOM References
    let containerEl = null;
    let inputEl = null;
    let clearBtnEl = null;
    let popupEl = null;
    let headerIconEl = null;
    let headerTitleEl = null;
    let headerBadgeEl = null;
    let refreshBtnEl = null;
    let resultsEl = null;
    let footerCountEl = null;

    // -------------------------------------------------------------------------
    // Utility Helpers
    // -------------------------------------------------------------------------
    function normalizeText(str) {
      if (!str) return "";
      return str
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
    }

    function formatDuration(ms) {
      if (!Number.isFinite(ms) || ms <= 0) return "";
      const totalSeconds = Math.floor(ms / 1000);
      const hours = Math.floor(totalSeconds / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;
      const paddedSec = seconds < 10 ? `0${seconds}` : String(seconds);
      if (hours > 0) {
        const paddedMin = minutes < 10 ? `0${minutes}` : String(minutes);
        return `${hours}:${paddedMin}:${paddedSec}`;
      }
      return `${minutes}:${paddedSec}`;
    }

    function resolveImageUrl(rawUrl) {
      if (!rawUrl || typeof rawUrl !== "string") return "";
      if (rawUrl.startsWith("http://") || rawUrl.startsWith("https://")) {
        return rawUrl;
      }
      if (rawUrl.startsWith("spotify:image:")) {
        return `https://i.scdn.co/image/${rawUrl.slice("spotify:image:".length)}`;
      }
      return "";
    }

    function pickBestThumbnail(images) {
      if (!Array.isArray(images) || images.length === 0) return "";
      // Prefer smallest image >= 48px, otherwise first available
      const sorted = [...images].sort((a, b) => (a.width || 9999) - (b.width || 9999));
      const small = sorted.find((img) => img.label === "small") || sorted[0];
      return resolveImageUrl(small?.url || "");
    }

    function notify(message, isError = false) {
      if (typeof Spicetify.showNotification === "function") {
        Spicetify.showNotification(message, isError, isError ? 3000 : 1800);
      }
    }

    function getPlayerState() {
      return Spicetify.Player.data || Spicetify.Platform.PlayerAPI.getState?.() || null;
    }

    function getCurrentContextUri() {
      const data = getPlayerState();
      const rawUri =
        data?.context?.uri ||
        data?.item?.metadata?.context_uri ||
        "";
      return typeof rawUri === "string" ? rawUri : "";
    }

    function canonicalPlaylistUri(uri) {
      // Converts legacy "spotify:user:<user>:playlist:<id>" -> "spotify:playlist:<id>"
      const match = /^spotify:user:[^:]+:playlist:([^:?]+)$/.exec(uri);
      if (match) return `spotify:playlist:${match[1]}`;
      return uri;
    }

    function classifyContext(uri) {
      if (!uri) return null;
      if (
        uri.startsWith("spotify:playlist:") ||
        /^spotify:user:[^:]+:playlist:/.test(uri)
      ) {
        return "playlist";
      }
      if (
        uri === "spotify:collection:tracks" ||
        /^spotify:user:[^:]+:collection$/.test(uri) ||
        /^spotify:user:[^:]+:collection:your-episodes$/.test(uri)
      ) {
        return uri.endsWith(":your-episodes") ? null : "collection";
      }
      if (uri.startsWith("spotify:album:")) {
        return "album";
      }
      if (
        uri === "spotify:local-files" ||
        /^spotify:user:[^:]+:collection:local$/.test(uri)
      ) {
        return "local";
      }
      return null;
    }

    function getPlaceholderForType(type) {
      switch (type) {
        case "playlist":
          return "Search playlist...";
        case "collection":
          return "Search liked...";
        case "album":
          return "Search album...";
        case "local":
          return "Search local files...";
        default:
          return "No playlist";
      }
    }

    function getFallbackTitleForType(type) {
      switch (type) {
        case "playlist":
          return "Current Playlist";
        case "collection":
          return "Liked Songs";
        case "album":
          return "Current Album";
        case "local":
          return "Local Files";
        default:
          return "Plearch";
      }
    }

    // -------------------------------------------------------------------------
    // Track Mapping & Context Loaders
    // -------------------------------------------------------------------------
    function mapItem(rawEntry, index, fallbackImage = "", fallbackAlbum = "") {
      if (!rawEntry) return null;
      const raw = rawEntry.track && rawEntry.track.uri ? rawEntry.track : rawEntry;
      if (!raw.uri) return null;
      const uid =
        typeof raw.uid === "string" && raw.uid.length > 0
          ? raw.uid
          : typeof rawEntry.uid === "string" && rawEntry.uid.length > 0
            ? rawEntry.uid
            : undefined;
      const artistsList = Array.isArray(raw.artists)
        ? raw.artists.map((a) => a?.name).filter(Boolean)
        : [];
      const showName = raw.show?.name || "";
      const artists = artistsList.length > 0 ? artistsList.join(", ") : showName || "Unknown artist";
      const album = raw.album?.name || fallbackAlbum || showName || "";
      const name = raw.name || "Untitled";
      const image =
        pickBestThumbnail(raw.images) ||
        pickBestThumbnail(raw.album?.images) ||
        pickBestThumbnail(raw.show?.images) ||
        fallbackImage;
      const durationMs =
        typeof raw.duration === "number"
          ? raw.duration
          : raw.duration?.milliseconds ?? 0;

      return {
        uri: raw.uri,
        uid,
        index,
        name,
        artists,
        album,
        image,
        durationMs,
        isExplicit: Boolean(raw.isExplicit),
        isLocal: Boolean(raw.isLocal) || raw.uri.startsWith("spotify:local:"),
        isPlayable: raw.isPlayable !== false,
        _normName: normalizeText(name),
        _normArtists: normalizeText(artists),
        _normAlbum: normalizeText(album),
        _normAll: normalizeText(`${name} ${artists} ${album}`),
      };
    }

    async function fetchPlaylistContext(contextUri) {
      const apiUri = canonicalPlaylistUri(contextUri);
      const playlistApi = Spicetify.Platform.PlaylistAPI;
      if (!playlistApi || typeof playlistApi.getContents !== "function") {
        throw new Error("PlaylistAPI is unavailable in this Spotify version.");
      }

      let title = "Current Playlist";
      const metaPromise =
        typeof playlistApi.getMetadata === "function"
          ? playlistApi.getMetadata(apiUri).catch(() => null)
          : Promise.resolve(null);

      // First try fetching all items in one request (matches Spicetify shuffle+)
      let res = await playlistApi.getContents(apiUri, { offset: 0, limit: 9999999 });
      let allItems = Array.isArray(res?.items) ? [...res.items] : [];
      const total =
        Number(res?.totalLength ?? res?.unfilteredTotalLength ?? allItems.length) || allItems.length;

      // Paginate if client capped the returned slice
      let page = 0;
      while (allItems.length < total && page < MAX_PAGES) {
        page++;
        const nextRes = await playlistApi.getContents(apiUri, {
          offset: allItems.length,
          limit: PAGE_SIZE,
        });
        const nextItems = Array.isArray(nextRes?.items) ? nextRes.items : [];
        if (nextItems.length === 0) break;
        allItems.push(...nextItems);
      }

      const meta = await metaPromise;
      if (meta?.name) {
        title = meta.name;
      } else {
        const desc = getPlayerState()?.context?.metadata?.context_description;
        if (desc) title = desc;
      }

      const tracks = [];
      for (let i = 0; i < allItems.length; i++) {
        const mapped = mapItem(allItems[i], i);
        if (mapped) tracks.push(mapped);
      }

      return { title, type: "playlist", tracks, fetchedAt: Date.now() };
    }

    async function fetchCollectionContext() {
      const libraryApi = Spicetify.Platform.LibraryAPI;
      if (!libraryApi || typeof libraryApi.getTracks !== "function") {
        throw new Error("LibraryAPI is unavailable in this Spotify version.");
      }

      let res = await libraryApi.getTracks({ offset: 0, limit: 9999999 });
      let allItems = Array.isArray(res?.items) ? [...res.items] : [];
      const total =
        Number(res?.totalLength ?? res?.unfilteredTotalLength ?? allItems.length) || allItems.length;

      let page = 0;
      while (allItems.length < total && page < MAX_PAGES) {
        page++;
        const nextRes = await libraryApi.getTracks({
          offset: allItems.length,
          limit: PAGE_SIZE,
        });
        const nextItems = Array.isArray(nextRes?.items) ? nextRes.items : [];
        if (nextItems.length === 0) break;
        allItems.push(...nextItems);
      }

      const tracks = [];
      for (let i = 0; i < allItems.length; i++) {
        const mapped = mapItem(allItems[i], i);
        if (mapped) tracks.push(mapped);
      }

      return { title: "Liked Songs", type: "collection", tracks, fetchedAt: Date.now() };
    }

    async function fetchAlbumContext(contextUri) {
      const { getAlbum, queryAlbumTracks } = Spicetify.GraphQL?.Definitions || {};
      if (!queryAlbumTracks || !Spicetify.GraphQL?.Request) {
        throw new Error("GraphQL album query is unavailable.");
      }

      let title = "Current Album";
      let coverUrl = "";

      if (getAlbum) {
        try {
          const metaRes = await Spicetify.GraphQL.Request(getAlbum, {
            uri: contextUri,
            locale: Spicetify.Locale?.getLocale?.() || "en",
            offset: 0,
            limit: 1,
          });
          const albumData = metaRes?.data?.albumUnion;
          if (albumData?.name) title = albumData.name;
          const sources = albumData?.coverArt?.sources;
          if (Array.isArray(sources) && sources.length > 0) {
            const smallest = [...sources].sort((a, b) => (a.width || 9999) - (b.width || 9999))[0];
            coverUrl = resolveImageUrl(smallest?.url || "");
          }
        } catch {
          // Non-fatal; continue fetching tracks
        }
      }

      const allRaw = [];
      let offset = 0;
      let page = 0;
      while (page < MAX_PAGES) {
        page++;
        const res = await Spicetify.GraphQL.Request(queryAlbumTracks, {
          uri: contextUri,
          offset,
          limit: 100,
        });
        const trackContainer =
          res?.data?.albumUnion?.tracksV2 ?? res?.data?.albumUnion?.tracks;
        const items = Array.isArray(trackContainer?.items) ? trackContainer.items : [];
        if (items.length === 0) break;
        allRaw.push(...items);
        offset += items.length;
        const total = Number(trackContainer?.totalCount ?? 0);
        if (total && offset >= total) break;
        if (items.length < 100) break;
      }

      const tracks = [];
      for (let i = 0; i < allRaw.length; i++) {
        const entry = allRaw[i]?.track || allRaw[i];
        if (!entry?.uri) continue;
        const artistItems = entry.artists?.items || [];
        const normalized = {
          uri: entry.uri,
          uid: entry.uid,
          name: entry.name,
          artists: artistItems.map((a) => ({ name: a?.profile?.name || a?.name })),
          album: { name: title },
          duration: entry.duration?.totalMilliseconds ?? entry.duration?.milliseconds ?? 0,
          isExplicit: entry.contentRating?.label === "EXPLICIT",
          isPlayable: entry.playability?.playable !== false,
        };
        const mapped = mapItem(normalized, i, coverUrl, title);
        if (mapped) tracks.push(mapped);
      }

      return { title, type: "album", tracks, fetchedAt: Date.now() };
    }

    async function fetchLocalContext() {
      const localApi = Spicetify.Platform.LocalFilesAPI;
      if (!localApi || typeof localApi.getTracks !== "function") {
        throw new Error("LocalFilesAPI is unavailable.");
      }
      const res = await localApi.getTracks();
      const items = Array.isArray(res) ? res : res?.items || [];
      const tracks = [];
      for (let i = 0; i < items.length; i++) {
        const mapped = mapItem(items[i], i);
        if (mapped) tracks.push(mapped);
      }
      return { title: "Local Files", type: "local", tracks, fetchedAt: Date.now() };
    }

    async function loadContextTracks(contextUri, { forceRefresh = false } = {}) {
      const contextType = classifyContext(contextUri);
      if (!contextUri || !contextType) {
        state.contextUri = contextUri || null;
        state.contextType = null;
        state.contextTitle = "";
        state.tracks = [];
        state.error = null;
        state.isLoading = false;
        updateInputMeta();
        if (state.isOpen) renderPopup();
        return;
      }

      if (!forceRefresh && contextCache.has(contextUri)) {
        const cached = contextCache.get(contextUri);
        state.contextUri = contextUri;
        state.contextType = cached.type;
        state.contextTitle = cached.title;
        state.tracks = cached.tracks;
        state.error = null;
        state.isLoading = false;
        updateInputMeta();
        runFilter(state.query);
        return;
      }

      if (inFlightLoads.has(contextUri) && !forceRefresh) {
        state.isLoading = true;
        if (state.isOpen) renderPopup();
        return inFlightLoads.get(contextUri);
      }

      state.contextUri = contextUri;
      state.contextType = contextType;
      state.contextTitle = getFallbackTitleForType(contextType);
      state.isLoading = true;
      state.error = null;
      updateInputMeta();
      setRefreshSpinning(true);
      if (state.isOpen) renderPopup();

      const promise = (async () => {
        try {
          let result;
          if (contextType === "playlist") {
            result = await fetchPlaylistContext(contextUri);
          } else if (contextType === "collection") {
            result = await fetchCollectionContext();
          } else if (contextType === "album") {
            result = await fetchAlbumContext(contextUri);
          } else if (contextType === "local") {
            result = await fetchLocalContext();
          }

          contextCache.set(contextUri, result);

          // Only apply to active UI state if context hasn't switched mid-fetch
          if (getCurrentContextUri() === contextUri) {
            state.contextUri = contextUri;
            state.contextType = result.type;
            state.contextTitle = result.title;
            state.tracks = result.tracks;
            state.error = null;
          }
        } catch (err) {
          console.error("[Plearch] Failed to load context tracks:", err);
          if (getCurrentContextUri() === contextUri) {
            state.error = err?.message || "Could not load tracks from this context.";
            state.tracks = [];
          }
        } finally {
          inFlightLoads.delete(contextUri);
          if (getCurrentContextUri() === contextUri) {
            state.isLoading = false;
            setRefreshSpinning(false);
            updateInputMeta();
            runFilter(state.query);
          }
        }
      })();

      inFlightLoads.set(contextUri, promise);
      return promise;
    }

    function syncContext({ forceRefresh = false } = {}) {
      const uri = getCurrentContextUri();
      const contextChanged = uri !== state.contextUri;
      if (contextChanged || forceRefresh) {
        state.activeIndex = 0;
        loadContextTracks(uri, { forceRefresh });
      } else if (!state.isLoading && state.tracks.length === 0 && classifyContext(uri)) {
        loadContextTracks(uri, { forceRefresh: false });
      } else {
        updateInputMeta();
      }
    }

    // -------------------------------------------------------------------------
    // Playback & Queue Actions
    // -------------------------------------------------------------------------
    async function playTrackInContext(track) {
      if (!track || !track.isPlayable) return;
      const contextUri = state.contextUri || getCurrentContextUri();
      if (!contextUri) {
        notify("No active playlist context to play from.", true);
        return;
      }

      const skipTo = track.uid
        ? { uri: track.uri, uid: track.uid }
        : { uri: track.uri };

      try {
        // Playing the context URI with skipTo { uri, uid } and NO playerOptionsOverride
        // behaves identically to clicking the song directly inside the playlist:
        // next track comes from the playlist and current shuffle / repeat mode is preserved.
        await Spicetify.Player.playUri(contextUri, {}, { skipTo });
        closePopup({ blur: true });
      } catch (err) {
        console.warn("[Plearch] playUri with uid failed, retrying by track uri:", err);
        try {
          await Spicetify.Player.playUri(contextUri, {}, { skipTo: { uri: track.uri } });
          // Invalidate stale cache so next open refreshes uids
          contextCache.delete(contextUri);
          closePopup({ blur: true });
        } catch (retryErr) {
          console.error("[Plearch] Failed to play track in context:", retryErr);
          notify(`Couldn't play "${track.name}"`, true);
        }
      }
    }

    async function addTrackToQueue(track, buttonEl = null) {
      if (!track || !track.isPlayable) return;
      try {
        const queuePayload = [{ uri: track.uri }];
        if (typeof Spicetify.Platform?.PlayerAPI?.addToQueue === "function") {
          await Spicetify.Platform.PlayerAPI.addToQueue(queuePayload);
        } else if (typeof Spicetify.addToQueue === "function") {
          await Spicetify.addToQueue(queuePayload);
        } else {
          throw new Error("addToQueue API unavailable");
        }

        notify(`Added "${track.name}" to queue`);

        if (buttonEl) {
          buttonEl.classList.add("plearch-queued");
          buttonEl.innerHTML = ICONS.check;
          setTimeout(() => {
            if (buttonEl.isConnected) {
              buttonEl.classList.remove("plearch-queued");
              buttonEl.innerHTML = ICONS.queue;
            }
          }, 1300);
        }
      } catch (err) {
        console.error("[Plearch] Failed to queue track:", err);
        notify(`Couldn't queue "${track.name}"`, true);
      }
    }

    // -------------------------------------------------------------------------
    // Search & Ranking
    // -------------------------------------------------------------------------
    function scoreTrack(track, rawTokens, fullQuery) {
      // Every token must match somewhere in title + artists + album
      for (let i = 0; i < rawTokens.length; i++) {
        if (!track._normAll.includes(rawTokens[i])) return -1;
      }

      let score = 0;
      if (track._normName === fullQuery) score += 1000;
      else if (track._normName.startsWith(fullQuery)) score += 600;
      else if (track._normName.includes(fullQuery)) score += 350;

      if (track._normArtists.startsWith(fullQuery)) score += 260;
      else if (track._normArtists.includes(fullQuery)) score += 180;

      if (track._normAlbum.includes(fullQuery)) score += 80;

      for (let i = 0; i < rawTokens.length; i++) {
        const token = rawTokens[i];
        if (track._normName.startsWith(token)) score += 60;
        else if (track._normName.includes(token)) score += 30;
        if (track._normArtists.includes(token)) score += 20;
      }

      // Prefer playable tracks over greyed-out ones on ties
      if (track.isPlayable) score += 5;

      return score;
    }

    function runFilter(query) {
      state.query = query;
      if (containerEl) {
        containerEl.classList.toggle("plearch-has-query", query.trim().length > 0);
      }
      if (clearBtnEl) {
        clearBtnEl.classList.toggle("plearch-visible", query.length > 0);
      }

      const trimmed = normalizeText(query.trim());
      if (!trimmed) {
        // When query is empty, show the playlist tracks starting from current track (or top)
        state.totalMatches = state.tracks.length;
        state.matches = state.tracks.slice(0, MAX_RENDERED_RESULTS);
        state.activeIndex = 0;
        if (state.isOpen) renderPopup();
        return;
      }

      const tokens = trimmed.split(/\s+/).filter(Boolean);
      const scored = [];
      for (let i = 0; i < state.tracks.length; i++) {
        const track = state.tracks[i];
        const score = scoreTrack(track, tokens, trimmed);
        if (score >= 0) {
          scored.push({ track, score });
        }
      }

      scored.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return a.track.index - b.track.index;
      });

      state.totalMatches = scored.length;
      state.matches = scored.slice(0, MAX_RENDERED_RESULTS).map((s) => s.track);
      state.activeIndex = 0;

      if (state.isOpen) renderPopup();
    }

    function appendHighlightedText(parent, text, queryTokens) {
      if (!text) return;
      if (!queryTokens || queryTokens.length === 0) {
        parent.textContent = text;
        return;
      }

      const lower = text.toLowerCase();
      const ranges = [];
      for (const token of queryTokens) {
        if (!token) continue;
        let start = 0;
        while (start < lower.length) {
          const idx = lower.indexOf(token, start);
          if (idx === -1) break;
          ranges.push([idx, idx + token.length]);
          start = idx + token.length;
        }
      }

      if (ranges.length === 0) {
        parent.textContent = text;
        return;
      }

      ranges.sort((a, b) => a[0] - b[0]);
      const merged = [ranges[0]];
      for (let i = 1; i < ranges.length; i++) {
        const prev = merged[merged.length - 1];
        const curr = ranges[i];
        if (curr[0] <= prev[1]) {
          prev[1] = Math.max(prev[1], curr[1]);
        } else {
          merged.push(curr);
        }
      }

      let cursor = 0;
      for (const [start, end] of merged) {
        if (start > cursor) {
          parent.appendChild(document.createTextNode(text.slice(cursor, start)));
        }
        const mark = document.createElement("mark");
        mark.className = "plearch-highlight";
        mark.textContent = text.slice(start, end);
        parent.appendChild(mark);
        cursor = end;
      }
      if (cursor < text.length) {
        parent.appendChild(document.createTextNode(text.slice(cursor)));
      }
    }

    // -------------------------------------------------------------------------
    // UI Rendering & Positioning
    // -------------------------------------------------------------------------
    function updateInputMeta() {
      if (!inputEl || !containerEl) return;
      const available = Boolean(state.contextType);
      containerEl.classList.toggle("plearch-unavailable", !available);
      inputEl.placeholder = getPlaceholderForType(state.contextType);

      if (available && state.contextTitle) {
        const countStr = state.tracks.length ? ` (${state.tracks.length} tracks)` : "";
        containerEl.title = `Plearch: Search in "${state.contextTitle}"${countStr} · Ctrl+Shift+F`;
      } else {
        containerEl.title = "Plearch: Start playing a playlist, album, or Liked Songs to search";
      }
    }

    function setRefreshSpinning(spinning) {
      if (!refreshBtnEl) return;
      refreshBtnEl.classList.toggle("plearch-spinning", spinning);
    }

    function positionPopup() {
      if (!popupEl || !containerEl) return;
      const rect = containerEl.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const popupWidth = Math.min(380, vw - 24);
      popupEl.style.width = `${popupWidth}px`;

      let left = rect.left;
      if (left + popupWidth > vw - 12) {
        left = vw - popupWidth - 12;
      }
      if (left < 12) left = 12;

      const bottom = Math.max(12, vh - rect.top + 10);
      popupEl.style.left = `${left}px`;
      popupEl.style.bottom = `${bottom}px`;
    }

    function openPopup() {
      if (!popupEl || !containerEl) return;
      syncContext();
      state.isOpen = true;
      positionPopup();
      popupEl.classList.add("plearch-open");
      containerEl.classList.add("plearch-focused");
      runFilter(inputEl.value);
    }

    function closePopup({ blur = false } = {}) {
      state.isOpen = false;
      if (popupEl) popupEl.classList.remove("plearch-open");
      if (containerEl) containerEl.classList.remove("plearch-focused");
      if (blur && inputEl) inputEl.blur();
    }

    function isTrackCurrentlyPlaying(track, playerData) {
      const currentItem = playerData?.item;
      if (!currentItem) return false;
      if (track.uid && currentItem.uid) {
        return track.uid === currentItem.uid;
      }
      return track.uri === currentItem.uri;
    }

    function updateActiveRowHighlight() {
      if (!resultsEl) return;
      const rows = resultsEl.querySelectorAll(".plearch-row");
      rows.forEach((row, idx) => {
        const isActive = idx === state.activeIndex;
        row.classList.toggle("plearch-active", isActive);
        if (isActive) {
          row.scrollIntoView({ block: "nearest" });
        }
      });
    }

    function renderPopup() {
      if (!popupEl || !resultsEl || !headerTitleEl || !headerBadgeEl || !footerCountEl) return;

      // Update header
      if (state.contextType) {
        headerTitleEl.textContent = state.contextTitle || getFallbackTitleForType(state.contextType);
        headerBadgeEl.style.display = "";
        headerBadgeEl.textContent = state.isLoading
          ? "Loading..."
          : `${state.tracks.length} ${state.tracks.length === 1 ? "track" : "tracks"}`;
        refreshBtnEl.style.display = "flex";
      } else {
        headerTitleEl.textContent = "Plearch";
        headerBadgeEl.style.display = "none";
        refreshBtnEl.style.display = "none";
      }

      // Clear results container
      resultsEl.innerHTML = "";

      if (!state.contextType) {
        const empty = document.createElement("div");
        empty.className = "plearch-state";
        empty.innerHTML = `<strong>No searchable playlist playing</strong><span>Start playing a playlist, Liked Songs, or an album to search tracks inside it.</span>`;
        resultsEl.appendChild(empty);
        footerCountEl.textContent = "Waiting for playlist";
        return;
      }

      if (state.isLoading) {
        const loading = document.createElement("div");
        loading.className = "plearch-state";
        loading.innerHTML = `<div class="plearch-spinner"></div><span>Loading tracks from playlist…</span>`;
        resultsEl.appendChild(loading);
        footerCountEl.textContent = "Loading…";
        return;
      }

      if (state.error) {
        const errEl = document.createElement("div");
        errEl.className = "plearch-state";
        const strong = document.createElement("strong");
        strong.textContent = "Could not load tracks";
        const span = document.createElement("span");
        span.textContent = state.error;
        errEl.appendChild(strong);
        errEl.appendChild(span);
        resultsEl.appendChild(errEl);
        footerCountEl.textContent = "Error";
        return;
      }

      if (state.matches.length === 0) {
        const none = document.createElement("div");
        none.className = "plearch-state";
        const strong = document.createElement("strong");
        strong.textContent = state.tracks.length === 0 ? "Playlist is empty" : "No matching tracks";
        const span = document.createElement("span");
        span.textContent =
          state.tracks.length === 0
            ? "Add songs to this playlist to search them here."
            : `Nothing in "${state.contextTitle}" matched "${state.query.trim()}".`;
        none.appendChild(strong);
        none.appendChild(span);
        resultsEl.appendChild(none);
        footerCountEl.textContent = "0 matches";
        return;
      }

      const playerData = getPlayerState();
      const highlightTokens = state.query
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean);

      const frag = document.createDocumentFragment();
      state.matches.forEach((track, idx) => {
        const row = document.createElement("div");
        row.className = "plearch-row";
        if (idx === state.activeIndex) row.classList.add("plearch-active");
        if (!track.isPlayable) row.classList.add("plearch-unplayable");
        if (isTrackCurrentlyPlaying(track, playerData)) row.classList.add("plearch-playing");
        row.title = track.isPlayable
          ? `#${track.index + 1} · Click to play in playlist`
          : `#${track.index + 1} · Unavailable`;

        row.addEventListener("mouseenter", () => {
          state.activeIndex = idx;
          const prev = resultsEl.querySelector(".plearch-row.plearch-active");
          if (prev && prev !== row) prev.classList.remove("plearch-active");
          row.classList.add("plearch-active");
        });

        row.addEventListener("click", (e) => {
          e.stopPropagation();
          if (track.isPlayable) {
            playTrackInContext(track);
          }
        });

        // Artwork thumbnail
        const art = document.createElement("div");
        art.className = "plearch-art";
        if (track.image) {
          const img = document.createElement("img");
          img.src = track.image;
          img.alt = "";
          img.loading = "lazy";
          img.onerror = () => {
            img.remove();
            art.innerHTML = ICONS.musicNote;
          };
          art.appendChild(img);
        } else {
          art.innerHTML = ICONS.musicNote;
        }
        const overlay = document.createElement("div");
        overlay.className = "plearch-art-overlay";
        overlay.innerHTML = ICONS.play;
        art.appendChild(overlay);
        row.appendChild(art);

        // Title + artist/album
        const meta = document.createElement("div");
        meta.className = "plearch-meta";

        const titleEl = document.createElement("div");
        titleEl.className = "plearch-title";
        appendHighlightedText(titleEl, track.name, highlightTokens);
        meta.appendChild(titleEl);

        const sub = document.createElement("div");
        sub.className = "plearch-sub";
        if (track.isExplicit) {
          const badge = document.createElement("span");
          badge.className = "plearch-explicit";
          badge.textContent = "E";
          sub.appendChild(badge);
        }
        const subText = document.createElement("span");
        subText.className = "plearch-sub-text";
        const artistAlbum =
          track.album && track.album !== track.name
            ? `${track.artists} • ${track.album}`
            : track.artists;
        appendHighlightedText(subText, artistAlbum, highlightTokens);
        sub.appendChild(subText);
        meta.appendChild(sub);
        row.appendChild(meta);

        // Duration
        if (track.durationMs > 0) {
          const dur = document.createElement("span");
          dur.className = "plearch-duration";
          dur.textContent = formatDuration(track.durationMs);
          row.appendChild(dur);
        }

        // Action buttons
        const actions = document.createElement("div");
        actions.className = "plearch-actions";

        const queueBtn = document.createElement("button");
        queueBtn.type = "button";
        queueBtn.className = "plearch-action-btn plearch-queue-btn";
        queueBtn.innerHTML = ICONS.queue;
        queueBtn.title = "Add to queue (Shift+Enter)";
        queueBtn.disabled = !track.isPlayable;
        queueBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          addTrackToQueue(track, queueBtn);
        });
        actions.appendChild(queueBtn);

        const playBtn = document.createElement("button");
        playBtn.type = "button";
        playBtn.className = "plearch-action-btn plearch-play-btn";
        playBtn.innerHTML = ICONS.play;
        playBtn.title = "Play in playlist (Enter)";
        playBtn.disabled = !track.isPlayable;
        playBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          playTrackInContext(track);
        });
        actions.appendChild(playBtn);

        row.appendChild(actions);
        frag.appendChild(row);
      });

      resultsEl.appendChild(frag);

      // Footer match summary
      const hasQuery = state.query.trim().length > 0;
      if (state.totalMatches > state.matches.length) {
        footerCountEl.textContent = `Showing ${state.matches.length} of ${state.totalMatches}`;
      } else if (hasQuery) {
        footerCountEl.textContent = `${state.totalMatches} ${state.totalMatches === 1 ? "match" : "matches"}`;
      } else {
        footerCountEl.textContent = `${state.totalMatches} ${state.totalMatches === 1 ? "track" : "tracks"}`;
      }
    }

    // -------------------------------------------------------------------------
    // Build & Mount UI
    // -------------------------------------------------------------------------
    function createPopupElement() {
      if (document.getElementById("plearch-popup")) {
        popupEl = document.getElementById("plearch-popup");
        return;
      }

      popupEl = document.createElement("div");
      popupEl.id = "plearch-popup";
      popupEl.setAttribute("role", "listbox");
      popupEl.setAttribute("aria-label", "Plearch playlist search results");

      // Prevent clicks inside popup from bubbling to global listeners
      popupEl.addEventListener("mousedown", (e) => {
        // Keep focus on the input when clicking scrollbar or header
        if (e.target.closest("button") || e.target.closest(".plearch-row")) {
          e.preventDefault();
        }
      });

      // Header
      const header = document.createElement("div");
      header.className = "plearch-header";

      headerIconEl = document.createElement("span");
      headerIconEl.className = "plearch-header-icon";
      headerIconEl.innerHTML = ICONS.playlist;
      header.appendChild(headerIconEl);

      headerTitleEl = document.createElement("span");
      headerTitleEl.className = "plearch-header-title";
      headerTitleEl.textContent = "Plearch";
      header.appendChild(headerTitleEl);

      headerBadgeEl = document.createElement("span");
      headerBadgeEl.className = "plearch-header-badge";
      header.appendChild(headerBadgeEl);

      refreshBtnEl = document.createElement("button");
      refreshBtnEl.type = "button";
      refreshBtnEl.className = "plearch-refresh-btn";
      refreshBtnEl.title = "Refresh playlist tracks";
      refreshBtnEl.innerHTML = ICONS.refresh;
      refreshBtnEl.addEventListener("click", (e) => {
        e.stopPropagation();
        syncContext({ forceRefresh: true });
      });
      header.appendChild(refreshBtnEl);

      popupEl.appendChild(header);

      // Results list
      resultsEl = document.createElement("div");
      resultsEl.className = "plearch-results";
      popupEl.appendChild(resultsEl);

      // Footer
      const footer = document.createElement("div");
      footer.className = "plearch-footer";

      footerCountEl = document.createElement("span");
      footerCountEl.textContent = "";
      footer.appendChild(footerCountEl);

      const hints = document.createElement("div");
      hints.className = "plearch-hints";
      hints.innerHTML = `<span><span class="plearch-kbd">↵</span> Play</span><span><span class="plearch-kbd">⇧↵</span> Queue</span><span><span class="plearch-kbd">Esc</span></span>`;
      footer.appendChild(hints);

      popupEl.appendChild(footer);

      document.body.appendChild(popupEl);
    }

    function createSearchBarElement() {
      const container = document.createElement("div");
      container.id = "plearch-container";

      const searchIcon = document.createElement("span");
      searchIcon.id = "plearch-search-icon";
      searchIcon.innerHTML = ICONS.search;
      container.appendChild(searchIcon);

      const input = document.createElement("input");
      input.id = "plearch-input";
      input.type = "text";
      input.autocomplete = "off";
      input.spellcheck = false;
      input.placeholder = "Search playlist...";
      input.setAttribute("aria-label", "Search playing playlist");
      container.appendChild(input);

      const clearBtn = document.createElement("button");
      clearBtn.id = "plearch-clear-btn";
      clearBtn.type = "button";
      clearBtn.title = "Clear search";
      clearBtn.innerHTML = ICONS.close;
      clearBtn.addEventListener("mousedown", (e) => e.preventDefault());
      clearBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        input.value = "";
        runFilter("");
        input.focus();
      });
      container.appendChild(clearBtn);

      container.addEventListener("click", (e) => {
        e.stopPropagation();
        if (document.activeElement !== input) {
          input.focus();
        } else if (!state.isOpen) {
          openPopup();
        }
      });

      input.addEventListener("focus", () => {
        openPopup();
      });

      input.addEventListener("input", () => {
        if (!state.isOpen) openPopup();
        clearTimeout(state.searchTimer);
        state.searchTimer = setTimeout(() => {
          runFilter(input.value);
        }, SEARCH_DEBOUNCE_MS);
      });

      // Prevent Spotify global hotkeys (Space, arrows, etc.) while typing
      const stopGlobalKey = (e) => {
        e.stopPropagation();
      };
      input.addEventListener("keyup", stopGlobalKey);
      input.addEventListener("keypress", stopGlobalKey);

      input.addEventListener("keydown", (e) => {
        e.stopPropagation();

        if (e.key === "ArrowDown") {
          e.preventDefault();
          if (!state.isOpen) openPopup();
          if (state.matches.length > 0) {
            state.activeIndex = (state.activeIndex + 1) % state.matches.length;
            updateActiveRowHighlight();
          }
          return;
        }

        if (e.key === "ArrowUp") {
          e.preventDefault();
          if (!state.isOpen) openPopup();
          if (state.matches.length > 0) {
            state.activeIndex =
              (state.activeIndex - 1 + state.matches.length) % state.matches.length;
            updateActiveRowHighlight();
          }
          return;
        }

        if (e.key === "Enter") {
          e.preventDefault();
          const selected = state.matches[state.activeIndex];
          if (!selected || !selected.isPlayable) return;
          if (e.shiftKey) {
            const activeRowBtn = resultsEl?.querySelectorAll(".plearch-queue-btn")[state.activeIndex];
            addTrackToQueue(selected, activeRowBtn || null);
          } else {
            playTrackInContext(selected);
          }
          return;
        }

        if (e.key === "Escape") {
          e.preventDefault();
          closePopup({ blur: true });
        }
      });

      containerEl = container;
      inputEl = input;
      clearBtnEl = clearBtn;
      return container;
    }

    function findNowPlayingLeftBar() {
      return (
        document.querySelector(".main-nowPlayingBar-left") ||
        document.querySelector('[data-testid="now-playing-bar"] [data-testid="now-playing-widget"]')?.parentElement ||
        null
      );
    }

    let barResizeObserver = null;
    let placementRafId = null;

    function updateBarPlacement() {
      if (!containerEl) return;
      const leftBar = containerEl.parentElement;
      if (!leftBar) return;

      const barRect = leftBar.getBoundingClientRect();
      if (barRect.width <= 0 || barRect.height <= 0) return;

      const coverEl =
        leftBar.querySelector('[data-testid="cover-art-button"]') ||
        leftBar.querySelector(".main-nowPlayingWidget-coverArtContainer") ||
        leftBar.querySelector(".main-nowPlayingWidget-coverArt");
      const trackInfoEl =
        leftBar.querySelector(".main-nowPlayingWidget-trackInfo") ||
        leftBar.querySelector(".main-trackInfo-container");
      const badgeEl = leftBar.querySelector(".main-trackInfo-xsmallBadges");
      const actionEl =
        leftBar.querySelector(".main-nowPlayingWidget-actionButtonWrapper") ||
        leftBar.querySelector('[data-testid="add-button"]');

      const badgeRect = badgeEl ? badgeEl.getBoundingClientRect() : null;
      const hasVisibleBadge = Boolean(
        badgeRect && badgeRect.width > 0 && badgeRect.height > 0
      );

      // Reserve bottom row inside trackInfo only when Spotify isn't already showing a badge row
      leftBar.classList.toggle("plearch-has-badge", hasVisibleBadge);
      leftBar.classList.toggle("plearch-no-badge", !hasVisibleBadge);

      const coverRect = coverEl ? coverEl.getBoundingClientRect() : null;
      const trackRect = trackInfoEl ? trackInfoEl.getBoundingClientRect() : null;
      const actionRect = actionEl ? actionEl.getBoundingClientRect() : null;

      // Horizontal start: right after the Lossless badge, or flush with track title/artist
      let leftPx = 70;
      if (hasVisibleBadge && badgeRect) {
        leftPx = Math.round(badgeRect.right - barRect.left + 8);
      } else if (trackRect && trackRect.width > 0) {
        leftPx = Math.round(trackRect.left - barRect.left);
      } else if (coverRect && coverRect.width > 0) {
        leftPx = Math.round(coverRect.right - barRect.left + 12);
      }
      leftPx = Math.max(0, Math.min(leftPx, Math.max(0, barRect.width - 34)));

      // Vertical bottom offset: centered on badge row, or aligned to bottom of cover art/track info
      const pillHeight = 22;
      let bottomPx = 4;
      if (hasVisibleBadge && badgeRect) {
        const badgeCenterY = badgeRect.top + badgeRect.height / 2;
        bottomPx = Math.round(barRect.bottom - badgeCenterY - pillHeight / 2);
      } else if (trackRect && trackRect.height > 0) {
        bottomPx = Math.round(barRect.bottom - trackRect.bottom);
      } else if (coverRect && coverRect.height > 0) {
        bottomPx = Math.round(barRect.bottom - coverRect.bottom);
      }
      bottomPx = Math.max(2, Math.min(bottomPx, Math.max(2, barRect.height - pillHeight - 2)));

      // Horizontal limit: strictly inside leftBar (never crosses into center playback controls!)
      const pillTop = barRect.bottom - bottomPx - pillHeight;
      let rightEdgePx = barRect.width - 12;
      if (actionRect && actionRect.width > 0 && actionRect.bottom > pillTop + 2) {
        // Only stop before the checkmark button if it overlaps vertically with our row
        rightEdgePx = Math.min(rightEdgePx, actionRect.left - barRect.left - 8);
      }

      // If checkmark leaves too little room, allow extending under the trackInfo right edge inside leftBar
      const availableWidth = Math.max(26, Math.floor(rightEdgePx - leftPx));
      const compact = availableWidth < 104;
      const targetWidth = compact ? Math.min(26, availableWidth) : Math.min(240, availableWidth);

      containerEl.classList.toggle("plearch-compact", compact);
      containerEl.style.left = `${leftPx}px`;
      containerEl.style.bottom = `${bottomPx}px`;
      containerEl.style.width = `${targetWidth}px`;
      containerEl.style.maxWidth = `${Math.max(26, Math.floor(barRect.width - leftPx - 8))}px`;

      if (state.isOpen) positionPopup();
    }

    function scheduleBarPlacement() {
      if (placementRafId !== null) return;
      placementRafId = requestAnimationFrame(() => {
        placementRafId = null;
        updateBarPlacement();
      });
    }

    function observeLeftBar(leftBar) {
      if (typeof ResizeObserver === "undefined") return;
      if (barResizeObserver) barResizeObserver.disconnect();
      barResizeObserver = new ResizeObserver(() => {
        scheduleBarPlacement();
      });
      barResizeObserver.observe(leftBar);
      const trackInfo =
        leftBar.querySelector(".main-nowPlayingWidget-trackInfo") ||
        leftBar.querySelector(".main-trackInfo-container");
      if (trackInfo) barResizeObserver.observe(trackInfo);
    }

    function mount() {
      const leftBar = findNowPlayingLeftBar();
      if (!leftBar) return false;

      injectStyles();
      createPopupElement();

      const existing = document.getElementById("plearch-container");
      if (existing && existing.parentElement === leftBar) {
        scheduleBarPlacement();
        return true;
      }
      if (existing) existing.remove();

      const barEl = createSearchBarElement();
      leftBar.appendChild(barEl);
      observeLeftBar(leftBar);
      syncContext();
      scheduleBarPlacement();
      // Re-measure once fonts/badges finish laying out
      setTimeout(scheduleBarPlacement, 150);
      return true;
    }

    // -------------------------------------------------------------------------
    // Global Event Listeners
    // -------------------------------------------------------------------------
    // Close popup on click outside
    document.addEventListener("mousedown", (e) => {
      if (!state.isOpen) return;
      if (containerEl?.contains(e.target) || popupEl?.contains(e.target)) return;
      closePopup({ blur: false });
    });

    // Reposition on window resize
    window.addEventListener("resize", () => {
      scheduleBarPlacement();
      if (state.isOpen) positionPopup();
    });

    // Keyboard shortcut: Ctrl+Shift+F (or Cmd+Shift+F on macOS) focuses Plearch
    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "f") {
        if (!inputEl) mount();
        if (inputEl) {
          e.preventDefault();
          e.stopPropagation();
          inputEl.focus();
          inputEl.select();
          openPopup();
        }
      }
    });

    // Keep track of song/context changes
    Spicetify.Player.addEventListener("songchange", () => {
      syncContext();
      scheduleBarPlacement();
      setTimeout(scheduleBarPlacement, 180);
      setTimeout(scheduleBarPlacement, 500);
      if (state.isOpen) renderPopup();
    });

    // Invalidate cache when the currently playing playlist is edited
    try {
      const playlistEvents = Spicetify.Platform?.PlaylistAPI?.getEvents?.();
      if (playlistEvents && typeof playlistEvents.addListener === "function") {
        playlistEvents.addListener("update", (event) => {
          const updatedUri = event?.data?.uri;
          if (!updatedUri) return;
          const normUpdated = canonicalPlaylistUri(updatedUri);
          for (const key of [...contextCache.keys()]) {
            if (canonicalPlaylistUri(key) === normUpdated) {
              contextCache.delete(key);
              if (canonicalPlaylistUri(state.contextUri || "") === normUpdated && state.isOpen) {
                syncContext({ forceRefresh: true });
              }
            }
          }
        });
      }
    } catch (err) {
      console.warn("[Plearch] Could not subscribe to PlaylistAPI update events:", err);
    }

    // Initial mount + MutationObserver to re-mount if Spotify re-renders the bar
    let remountScheduled = false;
    const observer = new MutationObserver(() => {
      if (remountScheduled) return;
      if (!document.getElementById("plearch-container")) {
        remountScheduled = true;
        requestAnimationFrame(() => {
          remountScheduled = false;
          mount();
        });
      }
    });

    function bootstrap() {
      if (!mount()) {
        setTimeout(bootstrap, 300);
        return;
      }
      observer.observe(document.body, { childList: true, subtree: true });
    }

    bootstrap();
  });
})();
