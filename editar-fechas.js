(() => {
    'use strict';

    const agenda = window.ZaphyAgenda;
    const form = document.getElementById('agenda-form');
    const fields = form.elements;
    const heading = document.getElementById('editor-heading');
    const eventsHeading = document.getElementById('events-heading');
    const list = document.getElementById('agenda-list');
    const status = document.getElementById('agenda-status');
    const monthOnly = document.getElementById('month-only');
    const monthField = document.getElementById('event-month-field');
    const save = document.getElementById('save-event');
    const cancel = document.getElementById('cancel-edit');
    const importButton = document.getElementById('import-dates');
    const upload = document.getElementById('dates-file');
    const download = document.getElementById('export-dates');

    let events = [];
    let selected = null;
    let ready = false;
    let changed = false;

    function setDateMode() {
        const byMonth = monthOnly.checked;
        monthField.hidden = !byMonth;
        fields.date.closest('.field').hidden = byMonth;
        fields.date.disabled = byMonth;
        fields.month.disabled = !byMonth;
        fields.month.required = byMonth;
    }

    function resetForm() {
        form.reset();
        selected = null;
        heading.textContent = 'Agregar evento';
        save.textContent = 'Agregar a la lista';
        cancel.hidden = true;
        fields.date.setCustomValidity('');
        fields.month.setCustomValidity('');
        fields.ticketUrl.setCustomValidity('');
        setDateMode();
    }

    function edit(event) {
        resetForm();
        selected = event;
        heading.textContent = 'Editar evento';
        save.textContent = 'Guardar cambios';
        cancel.hidden = false;
        fields.event.value = event.event;
        fields.location.value = event.location;
        fields.ticketUrl.value = event.ticketUrl;
        monthOnly.checked = event.date.length === 7;
        fields[monthOnly.checked ? 'month' : 'date'].value = event.date;
        setDateMode();
        fields.event.focus();
    }

    function render() {
        events.sort((a, b) => a.date.localeCompare(b.date));
        list.replaceChildren();
        for (const item of events) {
            const row = document.createElement('li');
            row.className = 'agenda-event';
            const details = document.createElement('div');
            const title = document.createElement('h3');
            title.textContent = item.event;
            const description = document.createElement('p');
            description.className = 'body-sm';
            description.textContent = `${agenda.formatDate(item.date)} · ${item.location} · ${agenda.isUpcoming(item) ? 'Próximo' : 'Pasado'}`;
            details.append(title, description);

            const actions = document.createElement('div');
            actions.className = 'actions';
            const editButton = document.createElement('button');
            editButton.type = 'button';
            editButton.className = 'btn';
            editButton.textContent = 'Editar';
            editButton.setAttribute('aria-label', `Editar ${item.event}`);
            editButton.addEventListener('click', () => edit(item));
            const removeButton = document.createElement('button');
            removeButton.type = 'button';
            removeButton.className = 'btn';
            removeButton.textContent = 'Retirar';
            removeButton.setAttribute('aria-label', `Retirar ${item.event}`);
            removeButton.addEventListener('click', () => {
                if (!window.confirm(`¿Retirar «${item.event}» de la agenda?`)) return;
                events = events.filter(event => event !== item);
                if (selected === item) resetForm();
                changed = true;
                render();
                status.textContent = 'Evento retirado del borrador.';
                eventsHeading.focus();
            });
            actions.append(editButton, removeButton);
            row.append(details, actions);
            list.append(row);
        }
        download.disabled = !ready;
        save.disabled = !ready;
    }

    function loadRecords(data) {
        if (!Array.isArray(data)) throw new Error('Selecciona un archivo de la agenda de ZAPHY.');
        const records = data.map((row, index) => {
            const item = agenda.normalizeEvent(row);
            if (!item || (row.ticketUrl && !agenda.normalizeUrl(row.ticketUrl))) {
                throw new Error(`Revisa la fecha, el nombre, el lugar o el enlace del evento ${index + 1}.`);
            }
            return item;
        });
        events = records;
        ready = true;
        changed = false;
        resetForm();
        render();
        status.textContent = events.length ? `Eventos cargados: ${events.length}.` : 'La agenda está vacía. Agrega el primer evento.';
    }

    form.addEventListener('input', event => event.target.setCustomValidity?.(''));
    monthOnly.addEventListener('change', setDateMode);
    cancel.addEventListener('click', () => {
        resetForm();
        fields.event.focus();
    });

    form.addEventListener('submit', event => {
        event.preventDefault();
        if (!ready) return;
        const dateField = fields[monthOnly.checked ? 'month' : 'date'];
        const data = {
            date: dateField.value,
            event: fields.event.value.trim(),
            location: fields.location.value.trim(),
            ticketUrl: fields.ticketUrl.value.trim()
        };
        const invalid = [
            [fields.event, !data.event, 'Escribe el nombre del evento.'],
            [fields.location, !data.location, 'Escribe el lugar.'],
            [dateField, !agenda.normalizeDate(data.date), 'Ingresa una fecha válida.'],
            [fields.ticketUrl, data.ticketUrl && !agenda.normalizeUrl(data.ticketUrl), 'Ingresa un enlace web que empiece con https:// o http://.']
        ].find(([, invalid]) => invalid);
        if (invalid) {
            const [field, , message] = invalid;
            field.setCustomValidity(message);
            field.reportValidity();
            return;
        }
        const item = agenda.normalizeEvent(data);
        if (selected) Object.assign(selected, item);
        else events.push(item);
        changed = true;
        resetForm();
        render();
        status.textContent = `«${item.event}» guardado en el borrador.`;
        eventsHeading.focus();
    });

    importButton.addEventListener('click', () => upload.click());
    upload.addEventListener('change', async () => {
        const file = upload.files[0];
        upload.value = '';
        if (!file || (changed && !window.confirm('¿Reemplazar los cambios del borrador con el archivo seleccionado?'))) return;
        try {
            loadRecords(JSON.parse((await file.text()).replace(/^\uFEFF/, '')));
        } catch (error) {
            status.textContent = error instanceof SyntaxError ? 'No se pudo leer el archivo. Selecciona un dates.json válido.' : error.message;
        }
    });

    download.addEventListener('click', () => {
        const file = new Blob([JSON.stringify(events, null, 2) + '\n'], { type: 'application/json' });
        const url = URL.createObjectURL(file);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'dates.json';
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        status.textContent = 'Archivo preparado. Sube dates.json a la carpeta principal del sitio para publicar los cambios.';
    });

    render();
    importButton.disabled = true;
    fetch('dates.json', { cache: 'no-cache' })
        .then(response => {
            if (!response.ok) throw new Error();
            return response.json();
        })
        .then(loadRecords)
        .catch(() => { status.textContent = 'No se pudo cargar la agenda del sitio. Usa «Cargar archivo» y selecciona tu copia de dates.json.'; })
        .finally(() => { importButton.disabled = false; });
})();
