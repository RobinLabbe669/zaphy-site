/* Lee la pestaña pública de Google Sheets. La agenda local respalda la carga inicial. */
(() => {
    'use strict';

    const agenda = window.ZaphyAgenda;

    function readCsv(text) {
        const rows = [];
        let row = [];
        let field = '';
        let quoted = false;
        let closedQuote = false;
        const csv = text.replace(/^\uFEFF/, '');

        function finishField() {
            row.push(field.trim());
            field = '';
            closedQuote = false;
        }

        for (let index = 0; index < csv.length; index++) {
            const char = csv[index];
            if (quoted) {
                if (char !== '"') field += char;
                else if (csv[index + 1] === '"') {
                    field += '"';
                    index++;
                } else {
                    quoted = false;
                    closedQuote = true;
                }
            } else if (char === ',' || char === '\r' || char === '\n') {
                finishField();
                if (char !== ',') {
                    rows.push(row);
                    row = [];
                    if (char === '\r' && csv[index + 1] === '\n') index++;
                }
            } else if (char === '"' && !field && !closedQuote) {
                quoted = true;
            } else {
                if (char === '"' || closedQuote) throw new Error('CSV inválido');
                field += char;
            }
        }
        if (quoted) throw new Error('CSV incompleto');
        finishField();
        rows.push(row);
        return rows;
    }

    function sheetDate(value = '') {
        const clean = value.trim();
        const dmy = /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/.exec(clean);
        if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
        const ymd = /^(\d{4})[/.\-](\d{1,2})(?:[/.\-](\d{1,2}))?$/.exec(clean);
        if (ymd) return `${ymd[1]}-${ymd[2].padStart(2, '0')}${ymd[3] ? '-' + ymd[3].padStart(2, '0') : ''}`;
        const my = /^(\d{1,2})[/.\-](\d{4})$/.exec(clean);
        return my ? `${my[2]}-${my[1].padStart(2, '0')}` : clean;
    }

    function normalizeSheetLink(raw = '') {
        const clean = raw.trim();
        if (!clean || /^https?:\/\//i.test(clean)) return clean;
        return /^[\w.-]+\.[a-z]{2,}(?:\/|$)/i.test(clean) ? `https://${clean}` : clean;
    }

    function readSheet(csv) {
        const table = readCsv(csv);
        const headerIndex = table.findIndex(row => row.some(Boolean));
        const header = table[headerIndex] || [];
        const columns = header.map(value => value.toLowerCase());
        const fields = ['fecha', 'evento', 'lugar', 'enlace'].map(name => columns.indexOf(name));
        if (fields.includes(-1)) throw new Error('Faltan las columnas Fecha, Evento, Lugar o Enlace');
        const rows = table.slice(headerIndex + 1).map((cells, index) => ({ cells, number: headerIndex + index + 2 }));
        return { fields, rows: rows.filter(({ cells }) => cells.some(Boolean)) };
    }

    async function getSource() {
        const response = await fetch('agenda-fuente.json?_zaphy=' + Date.now(), { cache: 'no-store' });
        if (!response.ok) return null;
        const config = await response.json();
        if (!config.googleSheetsCsv) return null;
        const address = new URL(config.googleSheetsCsv);
        const query = address.searchParams;
        const publishedCsv = /^\/spreadsheets\/d\/e\/[\w-]+\/pub$/.test(address.pathname)
            && query.get('output') === 'csv' && /^\d+$/.test(query.get('gid') || '');
        const sharedCsv = /^\/spreadsheets\/d\/[\w-]+\/gviz\/tq$/.test(address.pathname)
            && query.get('tqx') === 'out:csv' && query.get('headers') === '1'
            && query.get('range') === 'A1:D' && Boolean(query.get('sheet'));
        const exportedCsv = /^\/spreadsheets\/d\/[\w-]+\/export$/.test(address.pathname)
            && query.get('format') === 'csv' && /^\d+$/.test(query.get('gid') || '');
        if (address.origin !== 'https://docs.google.com' || (!publishedCsv && !sharedCsv && !exportedCsv)) {
            throw new Error('Configura un enlace CSV válido de Google Sheets');
        }
        return address.href;
    }

    async function fetchCsv(address) {
        const freshUrl = new URL(address);
        freshUrl.searchParams.set('_zaphy', String(Date.now()));
        const response = await fetch(freshUrl, {
            cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(12000)
        });
        if (!response.ok) throw new Error('No se pudo leer Google Sheets');
        return response.text();
    }

    async function readMixedDates(address, rows, [date, event, location]) {
        // Google puede omitir fechas guardadas como texto cuando la columna tiene fechas de calendario.
        const pending = rows.filter(({ cells }) => !cells[date] && cells[event] && cells[location]);
        for (let index = 0; index < pending.length; index += 6) {
            await Promise.all(pending.slice(index, index + 6).map(async ({ cells, number }) => {
                const rowUrl = new URL(address);
                rowUrl.searchParams.set('range', `A${number}:D${number}`);
                rowUrl.searchParams.set('headers', '0');
                const [result] = readCsv(await fetchCsv(rowUrl));
                if (result?.[event] === cells[event] && result[location] === cells[location]) {
                    cells[date] = result[date];
                }
            }));
        }
    }

    async function load(address) {
        const { fields, rows } = readSheet(await fetchCsv(address));
        if (new URL(address).pathname.endsWith('/gviz/tq')) await readMixedDates(address, rows, fields);
        const [date, event, location, link] = fields;
        const records = rows.map(({ cells }) => agenda.normalizeEvent({
            date: sheetDate(cells[date]),
            event: cells[event],
            location: cells[location],
            ticketUrl: normalizeSheetLink(cells[link])
        })).filter(Boolean);
        if (rows.length && !records.length) throw new Error('La hoja no contiene filas válidas');
        return records;
    }

    window.ZaphyGoogleAgenda = { getSource, load };
})();
