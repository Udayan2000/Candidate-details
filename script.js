/**
 * CandidateOS — Shared Script
 * Handles: Storage, Security, Sync adapter, Utilities
 */
'use strict';

/* ═══════════════════════════════════════════════════════════
   CONSTANTS
═══════════════════════════════════════════════════════════ */
const STORAGE_KEY      = 'cms_candidates_v3';
const DELETED_KEY      = 'cms_deleted_count';
const MAX_PHOTO_BYTES  = 10 * 1024 * 1024;   // 10 MB
const ALLOWED_TYPES    = ['image/jpeg','image/png','image/webp','image/gif'];
const MAX_FIELD_LEN    = 300;
const MAX_ADDR_LEN     = 600;

/* ═══════════════════════════════════════════════════════════
   SECURITY UTILITIES
═══════════════════════════════════════════════════════════ */
const Security = (() => {
  /** HTML-encode a string to prevent XSS */
  function esc(str) {
    if (str == null) return '';
    const d = document.createElement('div');
    d.textContent = String(str);
    return d.innerHTML;
  }

  /** Strip all HTML tags and dangerous characters */
  function sanitize(str) {
    if (str == null) return '';
    return String(str)
      .replace(/<[^>]*>/g, '')         // strip tags
      .replace(/[<>"'`]/g, '')         // strip risky chars
      .replace(/javascript:/gi, '')    // strip js: protocol
      .replace(/on\w+\s*=/gi, '')      // strip event handlers
      .trim()
      .slice(0, MAX_FIELD_LEN);
  }

  /** Sanitize address (longer limit) */
  function sanitizeAddr(str) {
    if (str == null) return '';
    return String(str)
      .replace(/<[^>]*>/g, '')
      .replace(/[<>"'`]/g, '')
      .trim()
      .slice(0, MAX_ADDR_LEN);
  }

  /** Validate email */
  function validEmail(v) {
    return !v || /^[^\s@]{1,64}@[^\s@]{1,200}\.[^\s@]{2,}$/.test(v);
  }

  /** Validate phone */
  function validPhone(v) {
    return !v || /^[\d\s\-\+\(\)\.]{7,20}$/.test(v);
  }

  /** Validate file type and size */
  function validImage(file) {
    if (!file) return { ok:true };
    if (!ALLOWED_TYPES.includes(file.type)) return { ok:false, msg:'Only JPEG, PNG, WebP or GIF images allowed.' };
    if (file.size > MAX_PHOTO_BYTES)        return { ok:false, msg:`Image must be under ${MAX_PHOTO_BYTES/1024/1024}MB.` };
    return { ok:true };
  }

  /** Check if a base64 data URL looks like a valid image */
  function validDataUrl(src) {
    return typeof src === 'string' && /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(src);
  }

  return { esc, sanitize, sanitizeAddr, validEmail, validPhone, validImage, validDataUrl };
})();

/* ═══════════════════════════════════════════════════════════
   LOCAL STORAGE ADAPTER
   Swappable with Firebase / Supabase later by replacing these methods
═══════════════════════════════════════════════════════════ */
const DB = (() => {
  let _candidates = [];
  let _deletedCount = 0;

  function _writeLocal() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(_candidates));
      localStorage.setItem(DELETED_KEY,  String(_deletedCount));
    } catch(e) {
      if (e.name === 'QuotaExceededError') {
        alert('Storage quota exceeded. Please export and clear older records.');
      }
    }
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      _candidates = raw ? JSON.parse(raw) : [];
      // Validate structure
      _candidates = _candidates.filter(c => c && typeof c.id === 'string');
    } catch { _candidates = []; }
    try {
      _deletedCount = parseInt(localStorage.getItem(DELETED_KEY) || '0', 10) || 0;
    } catch { _deletedCount = 0; }
  }

  function getAll()          { return [..._candidates]; }
  function getDeletedCount() { return _deletedCount;     }

  function findById(id) {
    return _candidates.find(c => c.id === id) || null;
  }

  function upsert(record) {
    // record must have a truthy .id
    const idx = _candidates.findIndex(c => c.id === record.id);
    if (idx >= 0) {
      _candidates[idx] = { ..._candidates[idx], ...record, updatedAt: new Date().toISOString() };
    } else {
      _candidates.push({ ...record, timestamp: record.timestamp || new Date().toISOString() });
    }
    _writeLocal();
  }

  function remove(id) {
    const before = _candidates.length;
    _candidates = _candidates.filter(c => c.id !== id);
    if (_candidates.length < before) { _deletedCount++; _writeLocal(); return true; }
    return false;
  }

  function removeAll() {
    _deletedCount += _candidates.length;
    _candidates = [];
    _writeLocal();
  }

  /** Check if candidateId already exists (for dupe prevention) */
  function candidateIdExists(candidateId, excludeInternalId = null) {
    return _candidates.some(c =>
      c.candidateId.toLowerCase() === candidateId.toLowerCase() &&
      c.id !== excludeInternalId
    );
  }

  /*
   * ── CLOUD INTEGRATION HOOKS ──────────────────────────────
   * To enable Firebase or Supabase, replace the methods above
   * (or supplement with these stubs) without changing callers.
   *
   * Firebase example:
   *   import { initializeApp } from 'firebase/app';
   *   import { getFirestore, collection, doc, setDoc, deleteDoc, onSnapshot } from 'firebase/firestore';
   *   const db = getFirestore(initializeApp(FIREBASE_CONFIG));
   *
   *   async function upsert(record) {
   *     await setDoc(doc(db, 'candidates', record.id), record, { merge: true });
   *   }
   *   function subscribeAll(callback) {
   *     return onSnapshot(collection(db, 'candidates'), snap => {
   *       callback(snap.docs.map(d => d.data()));
   *     });
   *   }
   *
   * Supabase example:
   *   import { createClient } from '@supabase/supabase-js';
   *   const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
   *
   *   async function upsert(record) {
   *     await supabase.from('candidates').upsert(record);
   *   }
   *   function subscribeAll(callback) {
   *     return supabase.from('candidates')
   *       .on('*', payload => load().then(() => callback(getAll())))
   *       .subscribe();
   *   }
   *
   * Call subscribeAll(cb) during init() to receive real-time updates
   * across devices whenever any record changes.
   */

  return { load, getAll, getDeletedCount, findById, upsert, remove, removeAll, candidateIdExists };
})();

/* ═══════════════════════════════════════════════════════════
   UTILITY HELPERS
═══════════════════════════════════════════════════════════ */
function formatDate(iso) {
  if (!iso) return '—';
  try { return new Date(iso).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}); }
  catch { return iso; }
}

function formatDateTime(iso) {
  if (!iso) return '—';
  try { return new Date(iso).toLocaleString('en-IN',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}); }
  catch { return iso; }
}

function genId() {
  return 'c_' + Date.now() + '_' + Math.random().toString(36).slice(2, 9);
}

function hlText(text, query) {
  const safe = Security.esc(text);
  if (!query || !safe) return safe;
  const q = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return safe.replace(new RegExp(`(${q})`, 'gi'), '<mark>$1</mark>');
}

function compressImage(src, maxDim = 880) {
  return new Promise(res => {
    const img = new Image();
    img.onload = () => {
      let w = img.width, h = img.height;
      if (Math.max(w, h) > maxDim) {
        if (w > h) { h = Math.round(h * maxDim / w); w = maxDim; }
        else       { w = Math.round(w * maxDim / h); h = maxDim; }
      }
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      c.getContext('2d').drawImage(img, 0, 0, w, h);
      res(c.toDataURL('image/jpeg', 0.78));
    };
    img.onerror = () => res(src); // fallback
    img.src = src;
  });
}

// Number counter animation
const _numCache = {};
function animateNumber(id, target) {
  const el = document.getElementById(id);
  if (!el) return;
  const start = _numCache[id] || 0;
  _numCache[id] = target;
  if (start === target) { el.textContent = target; return; }
  const dur = 400, step = 16;
  let cur = start, t = 0;
  const ticker = setInterval(() => {
    t += step;
    cur = Math.round(start + (target - start) * Math.min(t / dur, 1));
    el.textContent = cur;
    if (t >= dur) { el.textContent = target; clearInterval(ticker); }
  }, step);
}

// Lazy script loader
function loadScript(src) {
  return new Promise((res, rej) => {
    if (document.querySelector(`script[src="${src}"]`)) { res(); return; }
    const s = document.createElement('script');
    s.src = src; s.onload = res; s.onerror = rej;
    document.head.appendChild(s);
  });
}

function tick() { return new Promise(r => setTimeout(r, 30)); }

/* ═══════════════════════════════════════════════════════════
   TOAST
═══════════════════════════════════════════════════════════ */
let _toastTimer;
function showToast(type, icon, msg) {
  const t = document.getElementById('toast');
  if (!t) return;
  document.getElementById('toastIcon').textContent = icon;
  document.getElementById('toastMsg').textContent  = msg;
  t.className = `toast ${type} show`;
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => t.classList.remove('show'), 3500);
}

/* ═══════════════════════════════════════════════════════════
   MODAL HELPERS
═══════════════════════════════════════════════════════════ */
function openModal(id)  { const m = document.getElementById(id); if(m) m.classList.add('open'); }
function closeModal(id) { const m = document.getElementById(id); if(m) m.classList.remove('open'); }

function initModalListeners() {
  document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
    backdrop.addEventListener('click', e => {
      if (e.target === backdrop) closeModal(backdrop.id);
    });
  });
  document.querySelectorAll('[data-close]').forEach(btn => {
    btn.addEventListener('click', () => closeModal(btn.dataset.close));
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-backdrop.open')
        .forEach(m => m.classList.remove('open'));
    }
  });
}