/* Shared helpers for the static DFA app: dropdown options, admin access,
   DFA IDs and revisions, and TC Number validation. */
(function (global) {
    'use strict';

    function readJSON(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            return raw == null ? fallback : JSON.parse(raw);
        } catch (e) {
            return fallback;
        }
    }

    function writeJSON(key, value) {
        localStorage.setItem(key, JSON.stringify(value));
    }

    function escapeHtml(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    /* ---------------- Dropdown options ---------------- */

    const OPTIONS_KEY = 'dfaDropdownOptions';

    const plain = (list) => list.map((v) => ({ value: v, label: v }));

    // keepValue: editing an option only renames its label, because other code
    // relies on the stored value (scoring, category catalogs, impact toggle).
    const DROPDOWNS = [
        {
            key: 'platform',
            label: 'Platform',
            usedOn: 'NEW DFA, REVUP, Report',
            legacyKey: 'platforms',
            defaults: plain(['Platform A', 'Platform B', 'EV Platform', 'Hybrid Platform'])
        },
        {
            key: 'swimlanes',
            label: 'Swimlanes',
            usedOn: 'NEW DFA, REVUP, Report',
            legacyKey: 'swimlanes',
            defaults: plain(['Chassis', 'Body', 'Powertrain', 'Interior', 'Electrical'])
        },
        {
            key: 'milestone',
            label: 'Build Milestone',
            usedOn: 'REVUP milestone selector, Report, All DFAs filter (order is the upgrade sequence)',
            locked: ['POC'],
            defaults: plain(['POC', 'MK1', 'MK2', 'MK3', 'X1', 'LVPT', 'HVPT', 'SOP', 'Post SOP'])
        },
        {
            key: 'amrStatus',
            label: 'AMR Status',
            usedOn: 'AMR Requirements',
            note: 'Only the built-in Fail and Conditionally Passed statuses affect the DFA score. Editing a built-in status renames its label.',
            keepValue: true,
            defaults: [
                { value: 'Pass', label: '✅ Pass' },
                { value: 'Fail', label: '❌ Fail' },
                { value: 'NA', label: '⊘ Not Applicable' },
                { value: 'Conditionally Passed', label: '◐ Conditionally Passed' }
            ]
        },
        {
            key: 'amrCategory',
            label: 'AMR Category/Swimlanes',
            usedOn: 'AMR Requirements',
            note: 'Built-in Category/Swimlanes load their AMR catalog. Newly added ones start with no requirements. This list is separate from the Swimlanes field on the DFA form.',
            keepValue: true,
            defaults: [
                { value: 'AMR_CF', label: 'Chassis & Frame' },
                { value: 'AMR_T', label: 'Powertrain' },
                { value: 'AMR_WH', label: 'Wiring & Harness' },
                { value: 'AMR_BST', label: 'Brakes, Suspension & Tyres' },
                { value: 'AMR_EP', label: 'Electrical Peripherals' },
                { value: 'AMR_BP', label: 'Bodyworks & Plastics' }
            ]
        },
        {
            key: 'facilityImpact',
            label: 'Facility Impact?',
            usedOn: 'AMR Facility Analysis',
            note: 'Only Yes opens the facility details form. Other choices are saved and shown in the report as selections without facility details.',
            keepValue: true,
            locked: ['No', 'Yes'],
            defaults: plain(['No', 'Yes'])
        },
        {
            key: 'facilityStatus',
            label: 'Facility AMR Status',
            usedOn: 'AMR Facility Analysis (HOSUR, AURIC)',
            keepValue: true,
            defaults: [
                { value: 'Pass', label: '✅ Pass' },
                { value: 'Fail', label: '❌ Fail' },
                { value: 'Partially Passed', label: '◐ Partially Passed' }
            ]
        },
        {
            key: 'impactCategory',
            label: 'Impact Category',
            usedOn: 'AMR Facility Analysis (HOSUR, AURIC)',
            defaults: plain(['Gauges and Fixture', 'Tools', 'Machines'])
        },
        {
            key: 'alignmentFT',
            label: 'Alignment with F and T',
            usedOn: 'AMR Facility Analysis (HOSUR, AURIC)',
            defaults: plain(['Pending', 'Done'])
        }
    ];

    function getDropdown(key) {
        return DROPDOWNS.find((d) => d.key === key);
    }

    function seedDropdown(def, all) {
        let list = def.defaults.map((o) => Object.assign({}, o));
        if (def.legacyKey) {
            const legacy = readJSON(def.legacyKey, null);
            if (Array.isArray(legacy)) {
                list = [];
                legacy.forEach((v) => addUnique(list, v));
            }
            // Carry over values already used on saved DFAs once, at seed time.
            Object.values(all).forEach((dfa) => {
                const src = (dfa && (dfa.revup || dfa.newdfa)) || {};
                addUnique(list, src[def.key]);
            });
        }
        return list;
    }

    function addUnique(list, value) {
        const v = String(value == null ? '' : value).trim();
        if (!v) return;
        if (list.some((o) => o.value.toLowerCase() === v.toLowerCase())) return;
        list.push({ value: v, label: v });
    }

    function loadAllOptions() {
        const stored = readJSON(OPTIONS_KEY, {}) || {};
        let changed = false;
        const all = getAllDFAs();
        DROPDOWNS.forEach((def) => {
            if (!Array.isArray(stored[def.key])) {
                stored[def.key] = seedDropdown(def, all);
                changed = true;
            }
        });
        if (changed) {
            try { writeJSON(OPTIONS_KEY, stored); } catch (e) { /* storage full: use in memory */ }
        }
        return stored;
    }

    function getOptions(key) {
        const stored = readJSON(OPTIONS_KEY, null);
        const list = stored && Array.isArray(stored[key]) ? stored[key] : loadAllOptions()[key];
        return (list || []).map((o) => ({ value: String(o.value), label: String(o.label || o.value) }));
    }

    function saveOptions(key, list) {
        if (!isAdmin()) throw new Error('Admin access required');
        const stored = loadAllOptions();
        stored[key] = list.map((o) => ({ value: String(o.value), label: String(o.label || o.value) }));
        writeJSON(OPTIONS_KEY, stored);
    }

    function optionLabel(key, value, fallback) {
        const found = getOptions(key).find((o) => o.value === String(value));
        return found ? found.label : (fallback != null ? fallback : value);
    }

    // Text for read-only views: reflects an admin rename of a built-in option.
    function displayValue(key, value) {
        if (value == null || value === '') return '';
        const def = getDropdown(key);
        const found = getOptions(key).find((o) => o.value === String(value));
        if (!found) return String(value);
        const builtin = def && def.defaults.find((o) => o.value === found.value);
        return builtin && builtin.label === found.label ? String(value) : found.label;
    }

    function optionsWithSaved(key, saved, savedLabel) {
        const list = getOptions(key);
        const v = saved == null ? '' : String(saved);
        if (v && !list.some((o) => o.value === v)) {
            list.push({ value: v, label: `${savedLabel || v} (saved value)`, saved: true });
        }
        return list;
    }

    function optionsHtml(key, selected, saved) {
        return optionsWithSaved(key, saved != null ? saved : selected).map((o) =>
            `<option value="${escapeHtml(o.value)}"${o.value === selected ? ' selected' : ''}>${escapeHtml(o.label)}</option>`
        ).join('');
    }

    function fillSelect(select, key, selected) {
        if (!select) return;
        const placeholder = Array.from(select.options).find((o) => o.value === '');
        const prev = selected != null ? String(selected) : '';
        select.innerHTML = '';
        if (placeholder) select.appendChild(placeholder);
        optionsWithSaved(key, prev).forEach((o) => {
            const opt = document.createElement('option');
            opt.value = o.value;
            opt.textContent = o.label;
            select.appendChild(opt);
        });
        select.value = prev;
    }

    /* ---------------- Admin access ---------------- */

    const ADMIN_KEY = 'dfaAdminPasscode';
    const ADMIN_SESSION = 'dfaAdminSession';

    function sha256K() {
        const K = [];
        const H0 = [];
        const frac = (x) => (x - Math.floor(x)) * 4294967296 | 0;
        for (let n = 2; K.length < 64; n++) {
            let prime = true;
            for (let d = 2; d * d <= n; d++) if (n % d === 0) { prime = false; break; }
            if (!prime) continue;
            if (H0.length < 8) H0.push(frac(Math.pow(n, 1 / 2)));
            K.push(frac(Math.pow(n, 1 / 3)));
        }
        return { K, H0 };
    }

    function digest(bytes, consts) {
        const len = bytes.length;
        const total = ((len + 9 + 63) >> 6) << 6;
        const buf = new Uint8Array(total);
        buf.set(bytes);
        buf[len] = 0x80;
        const view = new DataView(buf.buffer);
        view.setUint32(total - 4, (len * 8) >>> 0);
        view.setUint32(total - 8, Math.floor(len / 0x20000000));
        const H = consts.H0.slice();
        const K = consts.K;
        const W = new Int32Array(64);
        const rot = (x, n) => (x >>> n) | (x << (32 - n));
        for (let off = 0; off < total; off += 64) {
            for (let i = 0; i < 16; i++) W[i] = view.getInt32(off + i * 4);
            for (let i = 16; i < 64; i++) {
                const a = W[i - 15], b = W[i - 2];
                W[i] = (W[i - 16] + (rot(a, 7) ^ rot(a, 18) ^ (a >>> 3)) + W[i - 7] + (rot(b, 17) ^ rot(b, 19) ^ (b >>> 10))) | 0;
            }
            let [a, b, c, d, e, f, g, h] = H;
            for (let i = 0; i < 64; i++) {
                const t1 = (h + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0;
                const t2 = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
                h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
            }
            [a, b, c, d, e, f, g, h].forEach((v, i) => { H[i] = (H[i] + v) | 0; });
        }
        return H.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
    }

    async function hashPasscode(passcode, record) {
        if (record.algo === 'PBKDF2-SHA256') {
            if (!global.crypto || !crypto.subtle) {
                throw new Error('This admin passcode must be checked on localhost or https.');
            }
            const enc = new TextEncoder();
            const base = await crypto.subtle.importKey('raw', enc.encode(passcode), 'PBKDF2', false, ['deriveBits']);
            const bits = await crypto.subtle.deriveBits(
                { name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(record.salt), iterations: record.iterations },
                base, 256
            );
            return Array.from(new Uint8Array(bits)).map((b) => b.toString(16).padStart(2, '0')).join('');
        }
        const consts = sha256K();
        const enc = new TextEncoder();
        let out = digest(enc.encode(record.salt + ':' + passcode), consts);
        for (let i = 1; i < record.iterations; i++) out = digest(enc.encode(out + record.salt), consts);
        return out;
    }

    function hasAdminPasscode() {
        const rec = readJSON(ADMIN_KEY, null);
        return !!(rec && rec.hash);
    }

    async function setAdminPasscode(passcode) {
        if (hasAdminPasscode() && !isAdmin()) throw new Error('Admin access required');
        const saltBytes = new Uint8Array(16);
        crypto.getRandomValues(saltBytes);
        const secure = !!(global.crypto && crypto.subtle);
        const record = {
            algo: secure ? 'PBKDF2-SHA256' : 'SHA256-iter',
            iterations: secure ? 150000 : 20000,
            salt: Array.from(saltBytes).map((b) => b.toString(16).padStart(2, '0')).join('')
        };
        record.hash = await hashPasscode(passcode, record);
        writeJSON(ADMIN_KEY, record);
        startAdminSession(record);
    }

    async function unlockAdmin(passcode) {
        const record = readJSON(ADMIN_KEY, null);
        if (!record || !record.hash) return false;
        const hash = await hashPasscode(passcode, record);
        if (hash !== record.hash) return false;
        startAdminSession(record);
        return true;
    }

    function startAdminSession(record) {
        sessionStorage.setItem(ADMIN_SESSION, record.salt);
    }

    function isAdmin() {
        const record = readJSON(ADMIN_KEY, null);
        return !!(record && record.hash && sessionStorage.getItem(ADMIN_SESSION) === record.salt);
    }

    function lockAdmin() {
        sessionStorage.removeItem(ADMIN_SESSION);
    }

    function deleteAllDFAs() {
        if (!isAdmin()) throw new Error('Admin access required');
        localStorage.removeItem('allDFAData');
        localStorage.removeItem('dfaList');
        localStorage.removeItem('currentDFA');
    }

    /* ---------------- DFA IDs and revisions ---------------- */

    const ID_RE = /^(DFA-\d{8}-\d{6})-V(\d+)$/;

    function getAllDFAs() {
        const all = readJSON('allDFAData', {});
        return all && typeof all === 'object' ? all : {};
    }

    function pad(n) { return String(n).padStart(2, '0'); }

    function baseFromDate(date) {
        const d = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
        const t = `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
        return `DFA-${d}-${t}`;
    }

    function parseId(id) {
        const m = ID_RE.exec(String(id || ''));
        return m ? { base: m[1], rev: parseInt(m[2], 10) } : null;
    }

    function baseOf(dfa) {
        const p = parseId(dfa && dfa.dfaId);
        return p ? p.base : (dfa && (dfa.dfaBaseId || dfa.dfaId)) || '';
    }

    function versionNumberOf(value) {
        const m = /^\s*v?\s*(\d+)(?:\.\d+)?\s*$/i.exec(String(value == null ? '' : value));
        return m ? parseInt(m[1], 10) : 0;
    }

    function revOf(dfa) {
        const p = parseId(dfa && dfa.dfaId);
        if (p) return p.rev;
        const src = (dfa && (dfa.revup || dfa.newdfa)) || {};
        return versionNumberOf(dfa && dfa.revision) || versionNumberOf(src.versionNumber) || 1;
    }

    function makeId(base, rev) {
        return `${base}-V${rev}`;
    }

    function usedBases(all) {
        const bases = new Set(Object.values(all).map(baseOf));
        const current = readJSON('currentDFA', null);
        if (current) bases.add(baseOf(current));
        return bases;
    }

    function newBase(date, taken) {
        const used = taken || usedBases(getAllDFAs());
        let t = (date || new Date()).getTime();
        let base = baseFromDate(new Date(t));
        while (used.has(base)) {
            t += 1000;
            base = baseFromDate(new Date(t));
        }
        used.add(base);
        return base;
    }

    function revisionsOf(dfa, all) {
        const base = baseOf(dfa);
        return Object.values(all || getAllDFAs())
            .filter((d) => d && baseOf(d) === base)
            .sort((a, b) => revOf(a) - revOf(b));
    }

    function latestOf(dfa, all) {
        const revs = revisionsOf(dfa, all);
        return revs.length ? revs[revs.length - 1] : dfa;
    }

    function isSuperseded(dfa, all) {
        if (!dfa) return false;
        const latest = latestOf(dfa, all);
        return revOf(latest) > revOf(dfa);
    }

    function blockSupersededEdit() {
        const current = readJSON('currentDFA', null);
        if (current && isSuperseded(current)) {
            alert(`${current.dfaId} is an earlier revision and is kept read-only. Edit ${latestOf(current).dfaId} instead, or create a new REVUP.`);
            window.location.replace('report.html');
            return true;
        }
        return false;
    }

    function migrateLegacyIds() {
        const all = getAllDFAs();
        const current = readJSON('currentDFA', null);
        const entries = Object.entries(all).filter(([, d]) => d && typeof d === 'object');
        const legacy = entries.filter(([k, d]) => !parseId(d.dfaId || k));
        const currentLegacy = current && current.dfaId && !parseId(current.dfaId);
        if (!legacy.length && !currentLegacy) return;

        const map = {};
        const taken = new Set(entries.map(([, d]) => baseOf(d)).filter(Boolean));
        const next = {};
        entries.forEach(([k, d]) => { if (parseId(d.dfaId || k)) next[k] = d; });

        const createdOf = (d) => {
            const t = Date.parse((d.metadata && d.metadata.createdAt) || '');
            return isNaN(t) ? Date.now() : t;
        };
        legacy.sort((a, b) => createdOf(a[1]) - createdOf(b[1]));

        const assign = (oldId, d) => {
            const parent = (d.metadata && d.metadata.upgradedFrom) || (d.revup && d.revup.previousDfaId);
            const parentId = parent && (map[parent] || (parseId(parent) ? parent : null));
            let base;
            let rev = revOf(d);
            if (parentId && next[parentId]) {
                base = baseOf(next[parentId]);
                const highest = revOf(latestOf(next[parentId], next));
                if (rev <= highest) rev = highest + 1;
            } else {
                base = newBase(new Date(createdOf(d)), taken);
            }
            const id = makeId(base, rev);
            map[oldId] = id;
            d.legacyDfaId = oldId;
            d.dfaId = id;
            d.dfaBaseId = base;
            d.revision = `V${rev}`;
            const src = d.revup && Object.keys(d.revup).length ? d.revup : (d.newdfa && Object.keys(d.newdfa).length ? d.newdfa : null);
            if (src) {
                if (src.versionNumber && src.versionNumber !== d.revision) src.legacyVersionNumber = src.versionNumber;
                src.versionNumber = d.revision;
            }
            return d;
        };

        legacy.forEach(([k, d]) => {
            const oldId = d.dfaId || k;
            d.dfaId = oldId;
            assign(oldId, d);
            if (k !== oldId) map[k] = d.dfaId;
            next[d.dfaId] = d;
        });

        const remap = (d) => {
            if (d.metadata && map[d.metadata.upgradedFrom]) d.metadata.upgradedFrom = map[d.metadata.upgradedFrom];
            if (d.revup && map[d.revup.previousDfaId]) d.revup.previousDfaId = map[d.revup.previousDfaId];
        };
        Object.values(next).forEach(remap);

        try {
            if (legacy.length) writeJSON('allDFAData', next);
            const list = readJSON('dfaList', null);
            if (Array.isArray(list)) {
                list.forEach((item) => { if (item && map[item.dfaId]) item.dfaId = map[item.dfaId]; });
                writeJSON('dfaList', list);
            }
            if (currentLegacy) {
                const migrated = map[current.dfaId] ? next[map[current.dfaId]] : assign(current.dfaId, current);
                remap(migrated);
                writeJSON('currentDFA', migrated);
            }
        } catch (e) {
            console.warn('Could not migrate legacy DFA IDs', e);
        }
    }

    function latestRevisions(all) {
        const source = all || getAllDFAs();
        const byBase = new Map();
        Object.values(source).forEach((d) => {
            if (!d) return;
            const base = baseOf(d);
            const prev = byBase.get(base);
            if (!prev || revOf(d) > revOf(prev)) byBase.set(base, d);
        });
        return Array.from(byBase.values());
    }

    /* ---------------- TC Number ---------------- */

    const TC_MESSAGE = 'TC Number (Part Number) must be exactly 10 digits (numbers 0-9 only).';

    function isValidTc(value) {
        return /^\d{10}$/.test(String(value == null ? '' : value));
    }

    /* ---------------- Facility fields ---------------- */

    const COST_MESSAGE = 'Cost Impact must be a number (digits with an optional decimal point, e.g. 1500 or 1500.50).';

    function isValidCost(value) {
        return /^\d+(\.\d+)?$/.test(String(value == null ? '' : value).trim());
    }

    function machineCtqText(entry) {
        if (!entry) return '';
        const detail = String(entry.machineCTQ || '').trim();
        if (entry.machineCTQApplicability === 'Not Applicable') return 'Not Applicable';
        if (entry.machineCTQApplicability === 'Applicable') return detail ? `Applicable: ${detail}` : 'Applicable';
        return detail;
    }

    /* ---------------- Export ---------------- */

    // Older records may still hold a platformId; it stays in storage but is left out of exports.
    function exportJson(data) {
        return JSON.stringify(data, (key, value) => (key === 'platformId' ? undefined : value), 2);
    }

    migrateLegacyIds();
    loadAllOptions();

    global.DFA = {
        readJSON, writeJSON, escapeHtml,
        DROPDOWNS, getDropdown, getOptions, saveOptions, optionLabel, displayValue, optionsWithSaved, optionsHtml, fillSelect,
        hasAdminPasscode, setAdminPasscode, unlockAdmin, isAdmin, lockAdmin, deleteAllDFAs,
        getAllDFAs, parseId, baseOf, revOf, versionNumberOf, makeId, newBase,
        revisionsOf, latestOf, latestRevisions, isSuperseded, blockSupersededEdit,
        TC_MESSAGE, isValidTc,
        COST_MESSAGE, isValidCost, machineCtqText,
        exportJson
    };
})(window);
