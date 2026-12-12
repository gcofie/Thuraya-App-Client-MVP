'use strict';

(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.ThurayaMenuHierarchy = api;
})(typeof window === 'object' ? window : globalThis, function () {
    const suites = ['Hand', 'Foot'];
    const houseNumbers = ['I', 'II', 'III'];
    const inactive = new Set(['inactive', 'disabled', 'deleted', 'archived', 'draft',
        'approved', 'scheduled', 'returned', 'pending', 'awaiting approval', 'false', 'no']);
    const validLabel = value => typeof value === 'string' && value === value.trim() &&
        value.length > 0 && value.length <= 100 && !/[<>\u0000-\u001f]/.test(value);
    const validRank = value => Number.isSafeInteger(value) && value >= 0 && value <= 9999;
    const validId = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,200}$/.test(value);
    const has = (row, field) => Object.hasOwn(row || {}, field);
    function houseLabel(suite, house) {
        const titles = [suite + ' Therapy Rituals', 'The Pleiades Studio', 'Design Canvas'];
        return 'House ' + houseNumbers[house - 1] + ' · ' + titles[house - 1];
    }
    function serviceSuites(row) {
        const name = String(row?.department ?? row?.Department ?? row?.appliesTo ?? 'Hand').toLowerCase();
        return name.includes('both') ? suites : [name.includes('foot') ? 'Foot' : 'Hand'];
    }
    function validPlacement(value, row) {
        if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
        const allowed = serviceSuites(row);
        const keys = Object.keys(value);
        return keys.length > 0 && keys.every(suite => {
            const path = value[suite];
            return allowed.includes(suite) && path && typeof path === 'object' &&
                Object.keys(path).length === 5 && [1, 2, 3].includes(path.house) &&
                validLabel(path.department) && validLabel(path.collection) &&
                validRank(path.departmentOrder) && validRank(path.collectionOrder);
        });
    }
    function validRules(rules) {
        if (!rules || typeof rules !== 'object' || Array.isArray(rules)) return false;
        const allowed = new Set(['requiresAny', 'excludesAny', 'exclusiveGroup', 'maxQuantity', 'includesPreparation', 'consultationPrice', 'included', 'autoIncluded']);
        return Object.keys(rules).every(key => allowed.has(key)) &&
            ['requiresAny','excludesAny'].every(key => !has(rules, key) || (Array.isArray(rules[key]) &&
                rules[key].length > 0 && rules[key].length <= 25 &&
                new Set(rules[key]).size === rules[key].length && rules[key].every(validId))) &&
            (!has(rules, 'exclusiveGroup') || validId(rules.exclusiveGroup)) &&
            (!has(rules, 'maxQuantity') || (Number.isInteger(rules.maxQuantity) && rules.maxQuantity >= 1 && rules.maxQuantity <= 99)) &&
            (!has(rules, 'includesPreparation') || typeof rules.includesPreparation === 'boolean') &&
            (!has(rules, 'consultationPrice') || typeof rules.consultationPrice === 'boolean') &&
            (!has(rules, 'included') || typeof rules.included === 'boolean') &&
            (!has(rules, 'autoIncluded') || typeof rules.autoIncluded === 'boolean') &&
            (!rules.included || !!rules.requiresAny?.length) &&
            (!rules.autoIncluded || rules.included === true) &&
            !(rules.included && rules.consultationPrice);
    }
    function choiceType(row) {
        const value = String(row.inputType ?? row['Input Type'] ?? row.selection ?? 'radio').toLowerCase();
        return value.includes('counter') || value.includes('quantity') ? 'counter' :
            value.includes('check') ? 'checkbox' : 'radio';
    }
    function minutes(row) {
        return Number(row.duration ?? row.Duration ?? row.durationMins ?? row.minutes ?? 0);
    }
    function unitPrice(row) {
        return Number(String(row.price ?? row.Price ?? row.priceGHC ?? 0).replace(/^(?:GHS|GHC)\s*/i, '').replaceAll(',', ''));
    }
    function timedComplimentary(row) {
        const rules = row?.bookingRules;
        return !!row && unitPrice(row) === 0 && Number.isSafeInteger(minutes(row)) && minutes(row) > 0 &&
            choiceType(row) === 'checkbox' && validRules(rules) && !!rules.requiresAny?.length &&
            !rules.included && !rules.autoIncluded && !rules.consultationPrice;
    }
    function hasPaidFoundation(row, catalogue) {
        return row.bookingRules.requiresAny.some(id => id !== row.id && catalogue.some(item => item.id === id &&
            unitPrice(item) > 0 && minutes(item) > 0 && available(item) &&
            serviceSuites(row).some(suite => serviceSuites(item).includes(suite))));
    }
    function available(row) {
        if (!row || row.deleted === true || row.isActive === false ||
            ['false', 'no', '0'].includes(String(row.isActive).toLowerCase()) ||
            inactive.has(String(row.status ?? row.Status ?? '').trim().toLowerCase())) return false;
        if (has(row, 'menuPlacement') && !validPlacement(row.menuPlacement, row)) return false;
        if (has(row, 'bookingRules') && !validRules(row.bookingRules)) return false;
        if (row.managementApprovalRequired === true && row.managementApproved !== true) return false;
        if (row.bookingRules?.consultationPrice === true || row.bookingRules?.autoIncluded === true) return false;
        if (row.bookingRules?.included === true &&
            (minutes(row) !== 0 || unitPrice(row) !== 0 || choiceType(row) !== 'checkbox')) return false;
        if ((has(row,'bookingRules') || has(row,'menuPlacement')) && unitPrice(row) === 0 &&
            minutes(row) > 0 && !timedComplimentary(row)) return false;
        // An included zero-minute enhancement can accompany a positive service.
        return !(minutes(row) === 0 && (unitPrice(row) > 0 || choiceType(row) === 'radio'));
    }
    function includedStepsFor(base, candidates) {
        if (!available(base) || unitPrice(base) <= 0 || minutes(base) <= 0) return [];
        return candidates.filter(row => row.bookingRules?.autoIncluded === true && validRules(row.bookingRules) &&
            unitPrice(row) === 0 && minutes(row) === 0 && choiceType(row) === 'checkbox' && hasPaidFoundation(row,[base]));
    }
    function quantityLimit(row) {
        const limit=row?.bookingRules?.maxQuantity;
        return Number.isInteger(limit) && limit>=1 && limit<=99 ? limit : Infinity;
    }
    function replacedSelections(id, catalogue) {
        const group=catalogue.find(row=>row.id===id)?.bookingRules?.exclusiveGroup;
        return group ? catalogue.filter(row=>row.id!==id && row.bookingRules?.exclusiveGroup===group).map(row=>row.id) : [];
    }
    function placement(row, suite) {
        const configured = row?.menuPlacement;
        return validPlacement(configured, row) ? configured[suite] || null : null;
    }
    function renderPlaced(rows, suite, renderService, renderLegacy, legacyPlacement = () => null) {
        const houses = [new Map(), new Map(), new Map()];
        const unplaced = [];
        const escape = value => String(value).replace(/[&<>"']/g, c =>
            ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
        const sorted = nodes => [...nodes].sort(([a, x], [b, y]) => x.order - y.order || a.localeCompare(b));
        for (const row of rows) {
            const path = placement(row, suite) || (!has(row, 'menuPlacement') && legacyPlacement(row));
            if (!path) { unplaced.push(row); continue; }
            const departments = houses[path.house - 1];
            if (!departments.has(path.department)) departments.set(path.department, { order: path.departmentOrder, collections: new Map() });
            const department = departments.get(path.department);
            department.order = Math.min(department.order, path.departmentOrder);
            if (!department.collections.has(path.collection)) department.collections.set(path.collection, { order: path.collectionOrder, rows: [] });
            const collection = department.collections.get(path.collection);
            collection.order = Math.min(collection.order, path.collectionOrder);
            collection.rows.push(row);
        }
        const html = houses.map((departments, i) => {
            const sections = sorted(departments).map(([name, department]) => {
                const collections = sorted(department.collections).map(([label, collection]) => {
                    const services = collection.rows.sort((a, b) => Number(a.sortOrder ?? 9999) - Number(b.sortOrder ?? 9999) ||
                        String(a.id).localeCompare(String(b.id)));
                    return '<section class="th-ritual-submenu"><h4>' + escape(label) + '</h4>' +
                        services.map(service => renderService(service, name, label)).join('') + '</section>';
                }).join('');
                return '<section><h3>' + escape(name) + '</h3>' + collections + '</section>';
            }).join('');
            return '<details class="ms-house th-ritual-main"' + (i === 0 ? ' open' : '') + '><summary>' +
                escape(houseLabel(suite, i + 1)) + '</summary>' +
                (sections || '<p>No treatments are placed here.</p>') + '</details>';
        }).join('');
        return html + (unplaced.length ? '<details class="ms-unmapped" open><summary>Existing classifications</summary>' +
            renderLegacy(unplaced) + '</details>' : '');
    }
    function validateSelection(selections, catalogue, { allowEmpty = false } = {}) {
        const lookup = id => Array.isArray(catalogue) ? catalogue.find(row => row.id === id) : catalogue.get(id);
        const rows = selections.map(selection => ({ id: selection.id, row: lookup(selection.id),
            quantity: Number(selection.quantity ?? selection.qty ?? 1),
            observedDuration: selection.dur ?? selection.duration, observedPrice: selection.price }));
        const selectedIds = new Set(rows.map(entry => entry.id));
        const groups = new Set();
        let duration = 0;
        for (const { id, row, quantity, observedDuration, observedPrice } of rows) {
            if (!available(row)) return 'MENU_SERVICE_NOT_BOOKABLE';
            if ((observedDuration != null && Number(observedDuration) !== minutes(row)) ||
                (observedPrice != null && Number(observedPrice) !== unitPrice(row))) {
                return 'MENU_SERVICE_CHANGED';
            }
            const rules = row.bookingRules || {};
            const configured = has(row, 'menuPlacement') || has(row, 'bookingRules');
            if (!Number.isInteger(quantity) || quantity < 1 ||
                (configured && quantity > (choiceType(row) === 'counter' ? (rules.maxQuantity ?? 99) : 1))) {
                return 'MENU_SERVICE_INVALID_QUANTITY';
            }
            if (rules.exclusiveGroup) {
                if (groups.has(rules.exclusiveGroup)) return 'MENU_INCOMPATIBLE_SERVICES';
                groups.add(rules.exclusiveGroup);
            }
            if (rules.excludesAny?.some(other => other !== id && selectedIds.has(other))) return 'MENU_INCOMPATIBLE_SERVICES';
            if (timedComplimentary(row) && !hasPaidFoundation({...row,id},rows.map(entry=>({...entry.row,id:entry.id})))) {
                return 'MENU_SERVICE_REQUIRES_FOUNDATION';
            }
            if (rules.requiresAny && !rules.requiresAny.some(required => required !== id && selectedIds.has(required))) {
                return 'MENU_SERVICE_REQUIRES_FOUNDATION';
            }
            const canvasSuites = serviceSuites(row).filter(suite => placement(row, suite)?.house === 3);
            if (canvasSuites.length && !rules.includesPreparation && !rows.some(other =>
                other.id !== id && other.row && minutes(other.row) > 0 &&
                canvasSuites.some(suite => [1, 2].includes(placement(other.row, suite)?.house)) &&
                choiceType(other.row) === 'radio')) return 'MENU_SERVICE_REQUIRES_FOUNDATION';
            const time = minutes(row);
            if (!Number.isSafeInteger(time) || time < 0) return 'MENU_SERVICE_INVALID_DURATION';
            duration += time * quantity;
        }
        return !allowEmpty && duration <= 0 ? 'MENU_BOOKING_REQUIRES_POSITIVE_DURATION' : null;
    }
    return Object.freeze({ suites, houseLabel, serviceSuites, validPlacement, validRules,
        placement, renderPlaced, available, timedComplimentary, hasPaidFoundation, includedStepsFor, quantityLimit, replacedSelections, validateSelection });
});
