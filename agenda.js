/* Formato de la agenda compartido por el sitio y el editor. */
(() => {
    'use strict';

    const months = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    const clean = value => typeof value === 'string' ? value.trim() : '';
    const twoDigits = value => String(value).padStart(2, '0');

    function normalizeDate(value) {
        let date = clean(value).toLowerCase();
        const legacy = /^(?:(\d{1,2})\s+(?:de\s+)?)?([a-záéíóú]+)(?:\s+(?:de\s+)?(\d{4}))?$/.exec(date);
        if (legacy) {
            const month = months.indexOf(legacy[2]);
            if (month < 0) return '';
            date = `${legacy[3] || '2026'}-${twoDigits(month + 1)}${legacy[1] ? '-' + twoDigits(legacy[1]) : ''}`;
        }
        const shortNumeric = /^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?$/.exec(date);
        if (shortNumeric) {
            date = `${shortNumeric[1]}-${twoDigits(shortNumeric[2])}${shortNumeric[3] ? '-' + twoDigits(shortNumeric[3]) : ''}`;
        }
        if (!/^\d{4}-(0[1-9]|1[0-2])(?:-(0[1-9]|[12]\d|3[01]))?$/.test(date) || date.startsWith('0000')) return '';
        if (date.length === 7) return date;
        const calendar = new Date(`${date}T12:00:00Z`);
        return Number.isFinite(+calendar) && calendar.toISOString().slice(0, 10) === date ? date : '';
    }

    function normalizeUrl(value) {
        try {
            const url = new URL(clean(value));
            return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
        } catch {
            return '';
        }
    }

    function normalizeEvent(record) {
        const date = normalizeDate(record?.date || record?.iso);
        const event = clean(record?.event);
        const location = clean(record?.location).replace(/^,\s*/, '');
        const ticketUrl = normalizeUrl(record?.ticketUrl);
        return date && event && location ? { date, event, location, ticketUrl } : null;
    }

    function isUpcoming(event, now = new Date()) {
        const today = `${now.getFullYear()}-${twoDigits(now.getMonth() + 1)}-${twoDigits(now.getDate())}`;
        return event.date >= today.slice(0, event.date.length);
    }

    function formatDate(date, language = 'es') {
        const hasDay = date.length === 10;
        return new Intl.DateTimeFormat(language, {
            timeZone: 'UTC', year: 'numeric', month: 'short', day: hasDay ? '2-digit' : undefined
        }).format(new Date(`${hasDay ? date : date + '-01'}T12:00:00Z`));
    }

    window.ZaphyAgenda = { normalizeDate, normalizeUrl, normalizeEvent, isUpcoming, formatDate };
})();
