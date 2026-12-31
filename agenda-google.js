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
        return rows.filter(cells => cells.some(Boolean));
    }

    function sheetDate(value = '') {
        const short = /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/.exec(value);
        return short ? `${short[3]}-${short[2].padStart(2, '0')}-${short[1].padStart(2, '0')}` : value;
    }

    function recordsFromCsv(csv) {
        const [header = [], ...rows] = readCsv(csv);
        const columns = header.map(value => value.toLowerCase());
        const [date, event, location, link] = ['fecha', 'evento', 'lugar', 'enlace'].map(name => columns.indexOf(name));
        if ([date, event, location, link].includes(-1)) throw new Error('Faltan las columnas Fecha, Evento, Lugar o Enlace');
        const records = rows.map(row => agenda.normalizeEvent({
            date: sheetDate(row[date]), event: row[event], location: row[location], ticketUrl: row[link]
        })).filter(Boolean);
        if (rows.length && !records.length) throw new Error('La hoja no contiene filas válidas');
        return records;
    }

    async function getSource() {
        const response = await fetch('agenda-fuente.json', { cache: 'no-cache' });
        if (!response.ok) return null;
        const config = await response.json();
        if (!config.googleSheetsCsv) return null;
        const address = new URL(config.googleSheetsCsv);
        if (address.origin !== 'https://docs.google.com'
            || !/^\/spreadsheets\/d\/e\/[\w-]+\/pub$/.test(address.pathname)
            || address.searchParams.get('output') !== 'csv'
            || !/^\d+$/.test(address.searchParams.get('gid') || '')) {
            throw new Error('Usa el enlace CSV de una pestaña publicada en Google Sheets');
        }
        return address.href;
    }

    async function load(address) {
        const response = await fetch(address, {
            cache: 'no-cache', credentials: 'omit', signal: AbortSignal.timeout(8000)
        });
        if (!response.ok) throw new Error('No se pudo leer Google Sheets');
        return recordsFromCsv(await response.text());
    }

    window.ZaphyGoogleAgenda = { getSource, load };
})();
