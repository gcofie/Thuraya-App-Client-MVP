'use strict';
(function (root) {
    const ordinary = root.ThurayaOrdinaryStaging;
    ordinary.requireReady();
    const kinds = ['individual', 'group'];
    const scope = () => ordinary.config.projectId + '.' + (ordinary.sessionUid() || 'guest');
    const keyFor = kind => 'thuraya.ordinary.client-booking.' + scope() + '.' + kind;
    const reviewKey = kind => 'thuraya.booking.review.' + scope() + ':' + kind;
    const settledKey = kind => 'thuraya.booking.settled.' + scope() + ':' + kind;
    const changed = () => root.dispatchEvent(new Event('thuraya-booking-recovery-changed'));
    const exactId = id => typeof id === 'string' && /^[a-f0-9]{64}$/.test(id);
    const terminal = result => ['NOT_COMMITTED_STALE_REVIEW', 'NOT_COMMITTED_RETIRED'].includes(result?.outcome);

    async function readPending(raw, actor, kind) {
        if (raw === null) return null;
        const pending = JSON.parse(raw);
        const data = pending?.data;
        if (pending?.uid !== actor || data?.kind !== kind || !exactId(data.requestId) ||
            !Array.isArray(data.members) || !data.members.length || data.members.length > 12 ||
            (data.members.length === 1 ? 'individual' : 'group') !== kind ||
            !data.priceQuote?.menuSourceVersions || await ordinary.digest(data) !== pending.fingerprint) {
            throw Error('The saved booking needs operator reconciliation.');
        }
        return pending;
    }

    function clearSettledReview(kind) {
        const settled = root.localStorage.getItem(settledKey(kind));
        const raw = root.sessionStorage.getItem(reviewKey(kind));
        if (!exactId(settled) || raw === null) return;
        let review;
        try { review = JSON.parse(raw); } catch { return; }
        if (review?.requestId === settled) root.sessionStorage.removeItem(reviewKey(kind));
    }

    function clearExact(kind, key, raw, pending) {
        ordinary.requireSession(pending.uid);
        if (root.localStorage.getItem(key) !== raw) throw Error('The saved booking changed. Check it again.');
        // Other tabs may still hold the matching secondary review guard.
        root.localStorage.setItem(settledKey(kind), pending.data.requestId);
        if (root.localStorage.getItem(settledKey(kind)) !== pending.data.requestId) {
            throw Error('Could not preserve the verified booking outcome.');
        }
        root.localStorage.removeItem(key);
        clearSettledReview(kind);
        changed();
    }

    async function commit(kind, key, raw, pending) {
        const result = await ordinary.call(ordinary.config.endpoints.client, pending.data);
        ordinary.requireSession(pending.uid);
        if (!(terminal(result) && result.requestId === pending.data.requestId)) {
            if (typeof root.bk_verifyTrustedBookingReceipt !== 'function') throw Error('Booking receipt verification unavailable.');
            root.bk_verifyTrustedBookingReceipt(pending.data, result);
        }
        clearExact(kind, key, raw, pending);
        return result;
    }

    async function submit(data, beforeDispatch) {
        const actor = ordinary.sessionUid(), kind = data?.kind;
        if (!kinds.includes(kind) || !exactId(data.requestId)) throw Error('Original booking identity required.');
        const key = keyFor(kind);
        try {
            return await root.navigator.locks.request(key, {mode: 'exclusive'}, async () => {
                ordinary.requireSession(actor);
                let raw = root.localStorage.getItem(key);
                const fingerprint = await ordinary.digest(data);
                let pending = await readPending(raw, actor, kind);
                if (pending && pending.fingerprint !== fingerprint) {
                    throw Error('An earlier booking is unresolved. Use Booking recovery to check the saved request.');
                }
                if (!pending) {
                    pending = {uid: actor, fingerprint, data};
                    raw = JSON.stringify(pending);
                    root.localStorage.setItem(key, raw);
                    if (root.localStorage.getItem(key) !== raw) throw Error('Could not preserve original booking.');
                }
                ordinary.requireSession(actor);
                beforeDispatch?.();
                return commit(kind, key, raw, pending);
            });
        } finally {
            changed();
        }
    }

    function withPending(kind, handle) {
        const actor = ordinary.sessionUid();
        if (!kinds.includes(kind)) throw Error('Original booking type required.');
        const key = keyFor(kind);
        return root.navigator.locks.request(key, {mode: 'exclusive'}, async () => {
            ordinary.requireSession(actor);
            const raw = root.localStorage.getItem(key);
            const pending = await readPending(raw, actor, kind);
            if (!pending) throw Error('No original booking is pending.');
            return handle(key, raw, pending);
        });
    }

    function describePending(kind) {
        return withPending(kind, (_key, _raw, pending) => ({
            requestId: pending.data.requestId,
            schedule: [...new Set(pending.data.members.map(row => [row.date, row.time].join(' ')))].join(', ')
        }));
    }

    function resumePending(kind, expectedRequestId) {
        return withPending(kind, async (key, raw, pending) => {
            if (expectedRequestId && expectedRequestId !== pending.data.requestId) throw Error('The saved booking changed. Check it again.');
            const result = await commit(kind, key, raw, pending);
            if (terminal(result)) {
                throw Error('The original request did not book. Review current availability and prices.');
            }
            return result;
        });
    }

    function recoverPending(kind, mode, expectedRequestId) {
        if (mode !== 'status' && mode !== 'retire') throw Error('A saved booking recovery action is required.');
        return withPending(kind, async (key, raw, pending) => {
            if (expectedRequestId && expectedRequestId !== pending.data.requestId) throw Error('The saved booking changed. Check it again.');
            if (mode === 'retire' && (!pending.uid || pending.data.guest || expectedRequestId !== pending.data.requestId)) {
                throw Error('Check the exact authenticated booking before closing it.');
            }
            const result = await ordinary.call(ordinary.config.endpoints.client, {
                bookingRecovery: mode, originalRequest: pending.data
            });
            ordinary.requireSession(pending.uid);
            if (result?.requestId !== pending.data.requestId) throw Error('The saved booking outcome could not be verified.');
            if (mode === 'status' && result.outcome === 'BOOKING_UNRESOLVED') return result;
            const ids = result.appointmentIds;
            if (!terminal(result) && (result.outcome !== 'COMMITTED' || result.committed !== true ||
                !Array.isArray(ids) || ids.length !== pending.data.members.length || new Set(ids).size !== ids.length ||
                result.appointmentId !== ids[0] ||
                ids.some(id => typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(id)))) {
                throw Error('The saved booking receipt could not be verified.');
            }
            clearExact(kind, key, raw, pending);
            return result;
        });
    }

    function canRetire(kind) {
        if (!ordinary.sessionUid()) return false;
        try { return JSON.parse(root.localStorage.getItem(keyFor(kind)))?.data?.guest === false; }
        catch { return false; }
    }

    root.ThurayaTrustedClientBooking = Object.freeze({
        quote: data => ordinary.call(ordinary.config.endpoints.quote, data),
        submit, sessionScope: scope, clearSettledReview, describePending,
        pendingKinds: () => kinds.filter(kind => root.localStorage.getItem(keyFor(kind)) !== null),
        resumePending, recoverPending, canRetire
    });
})(window);
