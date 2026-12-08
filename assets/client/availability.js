// ============================================================
//  THURAYA — 4b  Live Availability Engine
//  Replaces the slot logic in app.js (solo) and
//  group-booking.js (group) with a real 3-layer check:
//
//  Layer 1 — Staff_Schedules: is the tech scheduled to work?
//  Layer 2 — Staff_Leave:     does the tech have approved leave?
//  Layer 3 — Appointments:    is the tech already booked?
//
//  Add this file to index.html AFTER app.js and group-booking.js:
//    <script src="availability.js"></script>
// ============================================================


// ── Helper: convert "HH:MM" to minutes since midnight ────────
function av_toMins(str) {
    if (!str) return 0;
    const [h, m] = str.split(':').map(Number);
    return h * 60 + (m || 0);
}

const AV_SAME_DAY_SLOT_LEAD_MINS = 10;

function av_todayStr() {
    const n = new Date();
    return `${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}-${String(n.getDate()).padStart(2,'0')}`;
}

function av_currentMins() {
    const n = new Date();
    return n.getHours() * 60 + n.getMinutes();
}

// ── Helper: get day-of-week abbreviation from YYYY-MM-DD ─────
function av_dayAbbr(dateStr) {
    return window.ThurayaAvailabilitySchedulePolicy.weekday(dateStr);
}

function av_scheduleDateValue(value) {
    if (!value) return '';
    if (typeof value === 'string') return value.slice(0, 10);
    if (value && typeof value.toDate === 'function') {
        try { return value.toDate().toISOString().slice(0, 10); } catch(e) {}
    }
    if (value instanceof Date) return value.toISOString().slice(0, 10);
    return '';
}

function av_scheduleMillis(value) {
    if (!value) return 0;
    if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
    if (value && typeof value.toMillis === 'function') {
        try { return value.toMillis(); } catch(e) {}
    }
    if (value && typeof value.toDate === 'function') {
        try { return value.toDate().getTime(); } catch(e) {}
    }
    if (value instanceof Date) return value.getTime();
    if (typeof value === 'string') {
        const parsed = Date.parse(value);
        return Number.isFinite(parsed) ? parsed : 0;
    }
    return 0;
}

function av_scheduleRecord(data, sourceOrder) {
    if (!data) return null;
    return {
        workingDays: Array.isArray(data.workingDays) ? data.workingDays : [],
        startMins: av_toMins(data.startTime || '08:00'),
        endMins: av_toMins(data.endTime || '20:00'),
        effectiveFrom: av_scheduleDateValue(data.effectiveFrom) || '0000-00-00',
        _savedMillis: Math.max(av_scheduleMillis(data.savedAt), av_scheduleMillis(data.updatedAt), av_scheduleMillis(data.savedAtMs)),
        _sourceOrder: sourceOrder || 0
    };
}

function av_compareScheduleRecords(a, b) {
    const eff = String(b.effectiveFrom || '').localeCompare(String(a.effectiveFrom || ''));
    if (eff) return eff;
    const saved = (b._savedMillis || 0) - (a._savedMillis || 0);
    if (saved) return saved;
    return (b._sourceOrder || 0) - (a._sourceOrder || 0);
}

function av_defaultSchedule() {
    return { worksToday: true, startMins: 8 * 60, endMins: 20 * 60 };
}

function av_bookingWindowFromSettings(data) {
    const policy = window.ThurayaAvailabilitySchedulePolicy;
    const start = data?.bookingWindowStartTime || '';
    const end = data?.bookingWindowEndTime || '';
    const startMins = start ? policy.minutes(start) : 0;
    const endMins = end ? policy.minutes(end) : 24 * 60;
    if (!Number.isInteger(startMins) || !Number.isInteger(endMins) || startMins >= endMins) {
        throw new Error('Booking window could not be verified.');
    }
    return { startMins, endMins };
}

async function av_buildScheduleMapForDate(techEmails, dateStr) {
    const legacy = window.ThurayaAvailabilitySchedulePolicy;
    const effective = window.ThurayaEffectiveSchedule.create({ legacy, v2: window.ThurayaSchedulePolicy });
    const entries = await Promise.all([...new Set(techEmails)].map(async email => {
        const ref = db.collection('Staff_Schedules').doc(email);
        const [current, history, versions] = await Promise.all([
            ref.get({ source: 'server' }),
            ref.collection('history').limit(1001).get({ source: 'server' }),
            ref.collection('versions').limit(1001).get({ source: 'server' })
        ]);
        if ([current, history, versions].some(snap => snap.metadata?.fromCache ||
            snap.metadata?.hasPendingWrites || snap.size > 1000)) {
            throw new Error('Complete fresh working schedules could not be verified.');
        }
        const root = current.exists ? current.data() : null;
        const legacyRows = [
            ...legacy.records(root?.workingDays || root?.scheduleSegments ? root : null),
            ...history.docs.flatMap(doc => legacy.records(doc.data(), 1))
        ];
        const versionRows = versions.docs.map(doc => ({ ...doc.data(), versionId: doc.id }));
        return [email, effective.resolve({ root, legacyRows, versions: versionRows }, dateStr, email)];
    }));
    return Object.fromEntries(entries);
}


// ── Phase 8 helpers: formatting + smart slot scoring ───────
function av_formatTimeFromMins(t) {
    const hrs  = Math.floor(Number(t) / 60), mins = Number(t) % 60;
    const ampm = hrs >= 12 ? 'PM' : 'AM';
    const h12  = hrs % 12 || 12;
    return `${h12}:${String(mins).padStart(2, '0')} ${ampm}`;
}

function av_escapeAttr(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/'/g, '&#39;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function av_slotSmartScore(mins, techs, loadMap) {
    const techCount = (techs || []).length;
    const avgLoad = techCount ? techs.reduce((sum, email) => sum + (loadMap[email] || 0), 0) / techCount : 99;
    const preferred = (mins >= 10 * 60 && mins <= 15 * 60) ? 18 : 0;
    const avoidLate = mins >= 18 * 60 ? -8 : 0;
    const capacity  = Math.min(techCount, 6) * 12;
    const fairness  = Math.max(0, 18 - (avgLoad * 4));
    return Math.round(capacity + fairness + preferred + avoidLate);
}

function av_rankSlotMap(slotMap, loadMap) {
    const ranked = Object.entries(slotMap || {}).map(([mins, techs]) => ({
        mins: Number(mins),
        techs: [...new Set(techs || [])].sort((a, b) => (loadMap[a] || 0) - (loadMap[b] || 0)),
        score: av_slotSmartScore(Number(mins), techs || [], loadMap || {})
    })).sort((a, b) => b.score - a.score || a.mins - b.mins);
    const normalized = {};
    ranked.slice().sort((a, b) => a.mins - b.mins).forEach(r => { normalized[r.mins] = r.techs; });
    return { ranked, normalized };
}

async function av_getDailyLoadMap(dateStr) {
    const loadMap = {};
    try {
        const snap = await db.collection('Appointments')
            .where('dateString', '==', dateStr)
            .where('status', 'in', ['Scheduled', 'Arrived', 'In Progress', 'Ready for Payment'])
            .get();
        snap.forEach(doc => {
            const a = doc.data() || {};
            const email = a.assignedTechEmail;
            if (email) loadMap[email] = (loadMap[email] || 0) + 1;
        });
    } catch (e) {
        console.warn('Availability smart load map skipped:', e.message || e);
    }
    return loadMap;
}

function av_renderSmartHeader(ranked, container, onSelect) {
    if (!ranked || !ranked.length) return '';
    const best = ranked[0];
    const alternatives = ranked.slice(1, 3);
    const altHtml = alternatives.length
        ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">${alternatives.map(r => {
            const hh = String(Math.floor(r.mins / 60)).padStart(2, '0');
            const mm = String(r.mins % 60).padStart(2, '0');
            const t24 = `${hh}:${mm}`;
            return `<button type="button" class="btn-outline btn-sm" style="font-size:0.76rem;padding:7px 10px;" onclick="${onSelect}('${t24}', document.querySelector('[data-time=&quot;${t24}&quot;]'))">${av_formatTimeFromMins(r.mins)}</button>`;
        }).join('')}</div>`
        : '';
    const best24 = `${String(Math.floor(best.mins / 60)).padStart(2, '0')}:${String(best.mins % 60).padStart(2, '0')}`;
    return `
        <div class="smart-booking-card" style="grid-column:1/-1;border:1px solid rgba(180,132,58,.28);background:linear-gradient(135deg,rgba(180,132,58,.10),rgba(255,255,255,.92));border-radius:16px;padding:14px;margin-bottom:6px;box-shadow:0 8px 24px rgba(0,0,0,.04);">
            <div style="display:flex;align-items:flex-start;gap:10px;">
                <div style="width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:rgba(180,132,58,.16);">✨</div>
                <div style="flex:1;min-width:0;">
                    <div style="font-weight:700;color:var(--primary);font-size:.92rem;">Smart Booking recommends ${av_formatTimeFromMins(best.mins)}</div>
                    <div style="color:var(--text-muted);font-size:.78rem;line-height:1.35;margin-top:3px;">Best balance of technician availability, workload and client-friendly timing.</div>
                    ${altHtml}
                </div>
                <button type="button" class="btn-primary btn-sm" style="padding:8px 11px;font-size:.76rem;white-space:nowrap;" onclick="${onSelect}('${best24}', document.querySelector('[data-time=&quot;${best24}&quot;]'))">Pick</button>
            </div>
        </div>`;
}

// ── Helper: render slot buttons into a container ─────────────
function av_getSlotLabel(t, info, slotMap) {
    const techCount = (slotMap[t] || []).length;
    if (info.rank === 1) return { text: 'Best Time', cls: 'smart-best' };
    const firstSlot = Math.min(...Object.keys(slotMap).map(Number));
    if (t === firstSlot) return { text: 'Earliest', cls: 'smart-earliest' };
    if (techCount >= 3) return { text: 'More Choice', cls: 'smart-choice' };
    if (t >= 10 * 60 && t <= 15 * 60) return { text: 'Quiet Time', cls: 'smart-quiet' };
    return null;
}

function av_injectSmartStyles() {
    if (document.getElementById('thuraya-phase8b-smart-style')) return;
    const style = document.createElement('style');
    style.id = 'thuraya-phase8b-smart-style';
    style.textContent = `
        .slot-btn.smart-recommended {
            border-color: rgba(180,132,58,.85) !important;
            box-shadow: 0 8px 22px rgba(180,132,58,.16);
            transform: translateY(-1px);
        }
        .slot-btn .slot-smart-tag {
            display:block;
            font-size:.61rem;
            line-height:1;
            margin-top:4px;
            font-weight:800;
            letter-spacing:.02em;
            color:var(--gold-dark,#9a6a18);
        }
        .smart-booking-card {
            animation: thurayaSmartFade .28s ease both;
        }
        @keyframes thurayaSmartFade {
            from { opacity:0; transform:translateY(6px); }
            to { opacity:1; transform:translateY(0); }
        }
    `;
    document.head.appendChild(style);
}

// ── Helper: render slot buttons into a container ─────────────
function av_renderSlots(slotMap, container, onSelect, smartOptions = {}) {
    av_injectSmartStyles();

    const loadMap = smartOptions.loadMap || {};
    const rankedInput = smartOptions.ranked || av_rankSlotMap(slotMap, loadMap).ranked;
    const rankedByMin = {};
    rankedInput.forEach((r, idx) => { rankedByMin[r.mins] = { ...r, rank: idx + 1 }; });

    const slots = Object.keys(slotMap).map(Number).sort((a, b) => a - b);
    if (!slots.length) {
        container.innerHTML = '<p style="color:var(--error);font-size:0.875rem;grid-column:1/-1;">No available times for this date. Try a different date.</p>';
        return;
    }

    const smartHeader = smartOptions.showSmartHeader === false ? '' : av_renderSmartHeader(rankedInput, container, onSelect);
    container.innerHTML = smartHeader + slots.map(t => {
        const t24  = `${String(Math.floor(t / 60)).padStart(2,'0')}:${String(t % 60).padStart(2,'0')}`;
        const info = rankedByMin[t] || { score: 0, rank: 99 };
        const techList = av_escapeAttr(JSON.stringify(slotMap[t] || []));
        const label = av_getSlotLabel(t, info, slotMap);
        const labelHtml = label ? `<span class="slot-smart-tag ${label.cls}">${label.text}</span>` : '';
        const manyTechs = (slotMap[t] || []).length > 1 ? ` title="${slotMap[t].length} technicians available"` : '';
        return `<button class="slot-btn ${info.rank === 1 ? 'smart-recommended' : ''}" data-time="${t24}" data-smart-score="${info.score}" data-techs='${techList}'${manyTechs}
            onclick="${onSelect}('${t24}', this)">${av_formatTimeFromMins(t)}${labelHtml}</button>`;
    }).join('');
}


// ============================================================
//  CORE ENGINE
//  Fetches all 4 layers in parallel and returns a slotMap:
//  { minutesSinceMidnight: [availableTechEmail, ...] }
//
//  Layer 0 — Calendar_Blocks: full day / time range / tech blocks
//  Layer 1 — Staff_Schedules: working days + hours
//  Layer 2 — Staff_Leave:     approved leave
//  Layer 3 — Appointments:    existing bookings
// ============================================================
async function av_eligibleTechnician(email) {
    const identity = await db.collection('Users').doc(email).get({ source: 'server' });
    const user = identity.exists && !identity.metadata?.fromCache && !identity.metadata?.hasPendingWrites ? identity.data() : null;
    const roles = user && (Array.isArray(user.roles) ? user.roles : [user.role]);
    return window.ThurayaAvailabilitySchedulePolicy.technicianAssignable(user) && user.visibleToClients !== false &&
        roles.some(role => /^(tech|technician|test tech)$/i.test(String(role || '').trim()));
}

async function av_getSlotMap(dateStr, techEmails, totalMins) {
    dateStr = window.ThurayaAvailabilitySchedulePolicy.calendarDate(dateStr);
    if (!dateStr || !Number.isInteger(Number(totalMins)) || Number(totalMins) <= 0) throw new Error('Invalid appointment date or duration.');
    techEmails = [...new Set((techEmails || []).filter(Boolean))];
    totalMins = parseInt(totalMins || 0, 10);

    const today = av_todayStr();
    if (dateStr < today) return {};
    const eligible = await Promise.all(techEmails.map(av_eligibleTechnician));
    techEmails = techEmails.filter((_, index) => eligible[index]);
    if (!techEmails.length) return {};
    const isToday = dateStr === today;
    const nowMins  = isToday ? av_currentMins() + AV_SAME_DAY_SLOT_LEAD_MINS : -1;

    // ── Fetch all 4 layers in parallel ───────────────────────
    const [blockSnap, scheduleMap, leaveSnap, apptSnap, opsSnap] = await Promise.all([
        // Layer 0: fetch ALL calendar blocks and filter client-side.
        // This supports full_day, time_range, tech_specific and date_range blocks.
        // Calendar_Blocks is expected to be small; this avoids missing date_range records.
        db.collection('Calendar_Blocks').get({ source: 'server' }),

        // Layer 1: resolve each candidate's current effective schedule.
        av_buildScheduleMapForDate(techEmails, dateStr),

        // Layer 2: approved leave — single where, filter dates client-side
        db.collection('Staff_Leave')
            .where('status', '==', 'Approved')
            .get({ source: 'server' }),

        // Layer 3: existing appointments on this date
        db.collection('Appointments')
            .where('dateString', '==', dateStr)
            .where('status', 'in', ['Scheduled', 'Arrived', 'In Progress', 'Action Required'])
            .get({ source: 'server' }),

        // Global booking window shared with Staff Operations Timing Rules
        db.collection('Settings').doc('operations_engine')
            .get({ source: 'server' })
    ]);

    // ── Layer 0: parse calendar blocks ───────────────────────
    let fullDayBlock  = false;           // blocks ALL techs all day
    const techBlocked = new Set();       // techs blocked all day
    const timeBlocks  = [];              // [{ startMins, endMins, techEmail }] — '' = all

    blockSnap.forEach(doc => {
        const b = doc.data() || {};
        const type = b.type || '';

        const appliesByDate =
            (b.dateString && b.dateString === dateStr) ||
            (b.rangeStart && b.rangeEnd && b.rangeStart <= dateStr && b.rangeEnd >= dateStr);

        if (!appliesByDate) return;

        if (type === 'full_day' && !b.techEmail) {
            fullDayBlock = true;
        } else if ((type === 'full_day' || type === 'tech_specific' || type === 'date_range') && b.techEmail) {
            techBlocked.add(b.techEmail);
        } else if (type === 'time_range') {
            timeBlocks.push({
                startMins: av_toMins(b.startTime),
                endMins:   av_toMins(b.endTime),
                techEmail: b.techEmail || ''   // '' means all techs
            });
        }
    });

    // If full day block — return empty slot map immediately
    if (fullDayBlock) return {};

    // ── Build schedule map: techEmail → { startMins, endMins, worksToday } ──
    if (!opsSnap.exists || opsSnap.metadata?.fromCache || opsSnap.metadata?.hasPendingWrites) {
        throw new Error('Current booking policy could not be verified.');
    }
    const settings = opsSnap.data();
    const prepMins = settings.applyPrepTimeToAvailability === false ? 0 : Number(settings.prepTimeMinutes ?? 10);
    if (!Number.isInteger(prepMins) || prepMins < 0 || prepMins > 1440) {
        throw new Error('Booking preparation time could not be verified.');
    }
    const bookingWindow = av_bookingWindowFromSettings(settings);

    // Missing schedules cannot establish availability.
    techEmails.forEach(email => {
        if (!scheduleMap[email]) {
            scheduleMap[email] = { worksToday: false };
        }
    });

    // ── Build leave set: Set of techEmails on leave this date ─
    const onLeave = new Set();
    leaveSnap.forEach(doc => {
        const l = doc.data();
        // Filter client-side: leave must cover dateStr
        if (l.startDate <= dateStr && l.endDate >= dateStr && l.techEmail) {
            onLeave.add(l.techEmail);
        }
    });

    // ── Build busy map: techEmail → [{ start, end }] ─────────
    const busyMap = {};
    apptSnap.forEach(doc => {
        const a = doc.data() || {};
        const email = a.assignedTechEmail;
        if (!email) {
            console.warn('Availability: appointment missing assignedTechEmail and was ignored:', doc.id, a);
            return;
        }

        const startMins = av_toMins(a.timeString);
        const duration = parseInt(a.bookedDuration || a.duration || a.totalDuration || 0, 10);
        if (!a.timeString || !duration) {
            console.warn('Availability: appointment missing time or duration and was ignored:', doc.id, a);
            return;
        }

        if (!busyMap[email]) busyMap[email] = [];
        busyMap[email].push({
            start: startMins,
            end:   startMins + duration + prepMins
        });
    });

    // ── Build slot map ────────────────────────────────────────
    const slotMap = {};

    techEmails.forEach(email => {
        const sched = scheduleMap[email];

        // Layer 1: skip if not working today
        if (!sched.worksToday) return;

        // Layer 2: skip if on approved leave
        if (onLeave.has(email)) return;

        // Layer 0a: skip if tech is blocked all day
        if (techBlocked.has(email)) return;

        const busy = busyMap[email] || [];
        const periods = sched.periods || [{ startMins: sched.startMins, endMins: sched.endMins }];
        for (const period of periods) {
            const openTime = Math.max(period.startMins, bookingWindow.startMins);
            const closeTime = Math.min(period.endMins, bookingWindow.endMins);
            for (let t = openTime; t + totalMins + prepMins <= closeTime; t += 30) {
                if (isToday && t <= nowMins) continue;
                const slotEnd = t + totalMins + prepMins;
                const blockedByTimeRange = timeBlocks.some(b =>
                    (b.techEmail === '' || b.techEmail === email) && slotEnd > b.startMins && t < b.endMins);
                if (blockedByTimeRange || busy.some(b => slotEnd > b.start && t < b.end)) continue;
                if (!slotMap[t]) slotMap[t] = [];
                if (!slotMap[t].includes(email)) slotMap[t].push(email);
            }
        }
    });

    console.log('Availability slot map', {
        dateStr,
        totalMins,
        techsChecked: techEmails.length,
        slotCount: Object.keys(slotMap).length,
        techs: techEmails
    });

    return slotMap;
}




// ── THURAYA SOLO TIME CONTINUE CTA PATCH ──────────────────
// Safe: availability.js owns the time slot render, so the CTA belongs here.
function av_ensureSoloTimeContinueCTA(active = false) {
    const slots = document.getElementById('bk_slots');
    const container = document.getElementById('bk_slotsContainer');
    const anchor = slots || container;
    if (!anchor) return null;

    let wrap = document.getElementById('bk_timeContinueWrap');
    let btn = document.getElementById('btnToConfirm');

    if (!btn) {
        btn = document.createElement('button');
        btn.id = 'btnToConfirm';
        btn.type = 'button';
    }

    btn.textContent = 'Continue →';
    btn.className = 'btn-primary full';
    btn.disabled = !active;
    btn.onclick = function () {
        if (btn.disabled) return;
        if (typeof goToStep === 'function') goToStep('screen-confirm');
    };

    btn.style.display = 'flex';
    btn.style.alignItems = 'center';
    btn.style.justifyContent = 'center';
    btn.style.width = '100%';
    btn.style.minHeight = '56px';
    btn.style.borderRadius = '22px';
    btn.style.fontWeight = '900';
    btn.style.letterSpacing = '.14em';
    btn.style.textTransform = 'uppercase';
    btn.style.background = active ? 'linear-gradient(180deg,#151515 0%,#050505 100%)' : '#CEC8BE';
    btn.style.color = active ? '#fff' : '#756F66';
    btn.style.border = active ? '1px solid #050505' : '1px solid #CEC8BE';
    btn.style.boxShadow = active ? '0 18px 40px rgba(10,10,10,.24)' : 'none';
    btn.style.cursor = active ? 'pointer' : 'not-allowed';
    btn.style.opacity = '1';

    if (!wrap) {
        wrap = document.createElement('div');
        wrap.id = 'bk_timeContinueWrap';
        wrap.className = 'step-footer bk-time-continue';
    }

    wrap.style.cssText = 'margin:28px 0 140px;width:100%;display:block;background:transparent;border:none;box-shadow:none;padding:0;';
    if (!wrap.contains(btn)) wrap.appendChild(btn);

    if (anchor && (wrap.parentElement !== anchor.parentElement || wrap.previousElementSibling !== anchor)) {
        anchor.insertAdjacentElement('afterend', wrap);
    }

    return btn;
}
// ── END THURAYA SOLO TIME CONTINUE CTA PATCH ──────────────


// ============================================================
//  SOLO FLOW — replaces bk_generateSlots in app.js
// ============================================================
window.bk_generateSlots = async function() {
    const dateEl    = document.getElementById('bk_date');
    const date      = dateEl?.value || '';
    const timeEl    = document.getElementById('bk_time');
    const slotsEl   = document.getElementById('bk_slots');
    const container = document.getElementById('bk_slotsContainer');
    const nextBtn   = document.getElementById('btnToConfirm');
    const today     = av_todayStr();

    if (dateEl) dateEl.min = today;

    timeEl.value    = '';
    nextBtn.disabled = true;

    if (!date) { container.style.display = 'none'; return; }
    if (date < today) {
        container.style.display = 'block';
        slotsEl.innerHTML = '<p style="color:var(--error);font-size:0.875rem;">Cannot book in the past.</p>';
        return;
    }

    const totalMins = bk_selectedServices.reduce((s, x) => s + (x.dur * (x.qty || 1)), 0);
    if (window.ThurayaMenuHierarchy.validateSelection(bk_selectedServices,bk_menuServices)) {
        container.style.display = 'none';
        toast('Review treatment compatibility, duration and prices before choosing a time.', 'warning');
        return;
    }

    const mode          = document.getElementById('bk_techMode').value;
    const specificEmail = document.getElementById('bk_techEmail').value;
    const techsToCheck  = (mode === 'specific' && specificEmail)
        ? [specificEmail]
        : bk_techs.map(t => t.email);

    if (!techsToCheck.length) {
        container.style.display = 'none';
        toast('No technicians available for this date.', 'warning');
        return;
    }

    container.style.display = 'block';
    slotsEl.innerHTML = '<div class="loading-pulse" style="grid-column:1/-1;">Checking availability…</div>';

    try {
        // Firestore 'in' operator supports max 30 items; chunk if needed
        const chunks   = av_chunkArray(techsToCheck, 30);
        const [maps, loadMap] = await Promise.all([
            Promise.all(chunks.map(chunk => av_getSlotMap(date, chunk, totalMins))),
            av_getDailyLoadMap(date)
        ]);
        const slotMap  = av_mergeSlotMaps(maps);
        const rankedResult = av_rankSlotMap(slotMap, loadMap);

        if (!Object.keys(rankedResult.normalized).length) {
            slotsEl.innerHTML = '<p style="color:var(--error);font-size:0.875rem;grid-column:1/-1;">No available times for this date. Try a different date.</p>';
            return;
        }

        window.av_lastSlotContext = { date, loadMap, ranked: rankedResult.ranked, slotMap: rankedResult.normalized };
        av_renderSlots(rankedResult.normalized, slotsEl, 'bk_selectSlot', { loadMap, ranked: rankedResult.ranked });
        av_ensureSoloTimeContinueCTA(false);

    } catch (e) {
        slotsEl.innerHTML = `<p style="color:var(--error);font-size:0.875rem;grid-column:1/-1;">Error loading slots: ${e.message}</p>`;
        console.error('av solo slots error:', e);
    }
};

// bk_selectSlot stays the same — auto-assigns tech from data-techs attribute
window.bk_selectSlot = function(time, btn) {
    document.querySelectorAll('#bk_slots .slot-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    document.getElementById('bk_time').value = time;

    const mode = document.getElementById('bk_techMode').value;
    if (mode === 'any') {
        try {
            const available = JSON.parse(btn.getAttribute('data-techs') || '[]');
            if (available.length) {
                const loadMap = window.av_lastSlotContext?.loadMap || {};
                const assignedEmail = [...available].sort((a, b) => (loadMap[a] || 0) - (loadMap[b] || 0))[0];
                const tech = bk_techs.find(t => t.email === assignedEmail);
                document.getElementById('bk_techEmail').value = assignedEmail;
                document.getElementById('bk_techName').value  = tech?.name || assignedEmail;
            }
        } catch (e) { /* silent */ }
    }
    document.getElementById('btnToConfirm').disabled = false;
    av_ensureSoloTimeContinueCTA(true);
};


// ============================================================
//  GROUP FLOW — replaces grp_generateSlots in group-booking.js
//  For group: a slot is only shown if ALL members can be
//  served simultaneously (one free tech per member).
// ============================================================
window.grp_generateSlots = async function() {
    const dateEl  = document.getElementById('grp_date');
    const dateStr = dateEl?.value;
    if (!dateStr) return;

    const container = document.getElementById('grp_slotsContainer');
    const grid      = document.getElementById('grp_slots');
    if (!grid || !container) return;

    container.style.display = 'block';
    grid.innerHTML = '<div class="loading-pulse" style="grid-column:1/-1;">Checking availability…</div>';

    document.getElementById('grp_time').value = '';
    const confirmBtn = document.getElementById('grp_toConfirmBtn');
    if (confirmBtn) confirmBtn.disabled = true;

    try {
        const allTechEmails = bk_techs.map(t => t.email);
        if (!allTechEmails.length) {
            grid.innerHTML = '<p style="color:var(--error);grid-column:1/-1;">No technicians found.</p>';
            return;
        }

        if (!grp_hasBookableSelections()) {
            grid.textContent = 'Review treatment compatibility, duration and prices for each member.';
            return;
        }
        // Keep the booking window policy and use the longest actual member duration.
        const memberDurations = grp_members.map(grp_memberDuration);
        const maxDuration = Math.max(...memberDurations);

        // Fetch availability using the longest duration as the window
        // (conservative — ensures the slot fits everyone)
        const chunks  = av_chunkArray(allTechEmails, 30);
        const [maps, loadMap] = await Promise.all([
            Promise.all(chunks.map(chunk => av_getSlotMap(dateStr, chunk, maxDuration))),
            av_getDailyLoadMap(dateStr)
        ]);
        const slotMap = av_mergeSlotMaps(maps);

        // Filter: slot must have at least as many free techs as group members
        const groupSize    = grp_members.length;
        const filteredMap  = {};
        Object.entries(slotMap).forEach(([t, techs]) => {
            if (techs.length >= groupSize) filteredMap[t] = techs;
        });
        const rankedResult = av_rankSlotMap(filteredMap, loadMap);

        if (!Object.keys(rankedResult.normalized).length) {
            grid.innerHTML = '<p style="color:var(--error);grid-column:1/-1;text-align:center;padding:16px 0;">No slots available for your group on this date. Try a different date.</p>';
            return;
        }

        window.av_lastGroupSlotContext = { date: dateStr, loadMap, ranked: rankedResult.ranked, slotMap: rankedResult.normalized };
        // Render with grp_selectSlot handler
        av_renderSlots(rankedResult.normalized, grid, 'grp_selectSlot', { loadMap, ranked: rankedResult.ranked });

    } catch (e) {
        grid.innerHTML = `<p style="color:var(--error);grid-column:1/-1;">Could not load slots: ${e.message}</p>`;
        console.error('av group slots error:', e);
    }
};


// ============================================================
//  PHASE 8B SAFETY — GROUP SLOT SELECTOR FALLBACK
//  Keeps group slots clickable even if group-booking.js does not
//  expose grp_selectSlot globally before availability.js renders.
// ============================================================
window.grp_selectSlot = window.grp_selectSlot || function(time, btn) {
    try {
        document.querySelectorAll('#grp_slots .slot-btn').forEach(b => b.classList.remove('selected'));
        if (btn) btn.classList.add('selected');

        const timeEl = document.getElementById('grp_time');
        if (timeEl) timeEl.value = time;

        let availableTechs = [];
        try {
            availableTechs = JSON.parse(btn?.getAttribute('data-techs') || '[]');
        } catch (e) {
            availableTechs = [];
        }

        const loadMap = window.av_lastGroupSlotContext?.loadMap || {};
        window.grp_selectedTime = time;
        window.grp_selectedSlotTechs = [...availableTechs].sort((a, b) => (loadMap[a] || 0) - (loadMap[b] || 0));

        const confirmBtn = document.getElementById('grp_toConfirmBtn');
        if (confirmBtn) confirmBtn.disabled = false;

        console.log('Phase 8B group slot selected:', { time, availableTechs: window.grp_selectedSlotTechs });
    } catch (e) {
        console.error('grp_selectSlot fallback failed:', e);
        if (typeof toast === 'function') toast('Could not select this time. Please try again.', 'error');
    }
};



// ============================================================
//  UTILITIES
// ============================================================

// Split array into chunks (Firestore 'in' max is 30)
function av_chunkArray(arr, size) {
    const chunks = [];
    for (let i = 0; i < arr.length; i += size) chunks.push(arr.slice(i, i + size));
    return chunks;
}

// Merge multiple slotMaps from chunked queries into one
function av_mergeSlotMaps(maps) {
    const merged = {};
    maps.forEach(map => {
        Object.entries(map).forEach(([t, techs]) => {
            if (!merged[t]) merged[t] = [];
            merged[t].push(...techs);
        });
    });
    return merged;
}

// Re-read authoritative availability at confirmation; selection-time results are not a save permit.
window.av_validateBookingAssignments = async function(assignments) {
    const policy = window.ThurayaAvailabilitySchedulePolicy;
    if (!Array.isArray(assignments) || !assignments.length) throw new Error('Please choose a technician and time.');
    const checked = [];
    for (const row of assignments) {
        const date = policy.calendarDate(row.date);
        const start = policy.minutes(row.time);
        if (!date || !Number.isInteger(start) || !Number.isInteger(row.duration) || row.duration <= 0 ||
            !bk_techs.some(tech => tech.email === row.techEmail)) throw new Error('Please choose an available technician and time.');
        const map = await av_getSlotMap(date, [row.techEmail], row.duration);
        if (!(map[start] || []).includes(row.techEmail)) throw new Error('This technician or time is no longer available. Please choose another technician or time.');
        const busy = await bk_buildBusyByTechForDate(date, { requireFresh: true });
        if (!bk_intervalFreeForTech(busy, row.techEmail, start, start + row.duration)) throw new Error('This time has just become unavailable. Please choose another time.');
        if (checked.some(other => other.date === date && other.techEmail === row.techEmail &&
            start < other.end && start + row.duration > other.start)) throw new Error('Group members need separate available technician times.');
        checked.push({ date, techEmail: row.techEmail, start, end: start + row.duration });
    }
    return true;
};

// ── Expose av_getSlotMap globally for future use (Phase 4c) ──
window.av_getSlotMap   = av_getSlotMap;
window.av_chunkArray   = av_chunkArray;
window.av_mergeSlotMaps= av_mergeSlotMaps;
window.av_toMins       = av_toMins;
window.av_dayAbbr      = av_dayAbbr;
window.av_getDailyLoadMap = av_getDailyLoadMap;
window.av_rankSlotMap  = av_rankSlotMap;
window.av_formatTimeFromMins = av_formatTimeFromMins;
window.av_getSlotLabel = av_getSlotLabel;

console.log('Thuraya availability engine 4b loaded.');


// Phase 5.5E: Unified solo/group availability alignment loaded.
console.log('Thuraya availability engine Phase 8B Client Intelligence loaded.');


// Backup: make sure selecting any solo slot activates the Continue CTA.
document.addEventListener('click', function(e) {
    if (e.target && e.target.closest && e.target.closest('#bk_slots .slot-btn, #bk_slots button')) {
        setTimeout(function() {
            av_ensureSoloTimeContinueCTA(true);
        }, 40);
    }
});
