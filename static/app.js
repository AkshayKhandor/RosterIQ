
// ========================================
// ROSTERIQ - APPLICATION
// ========================================

const $ = id => document.getElementById(id);

let data, result;
let selectedRecord = -1;

const month = () => $('month').value;

const weekdays = [
    'Monday', 'Tuesday', 'Wednesday',
    'Thursday', 'Friday', 'Saturday', 'Sunday'
];

const processes = ['CS', 'ACC', 'NDR', 'Retention'];


// ========================================
// API COMMUNICATION
// ========================================

async function api(url, method = 'GET', body) {
    const response = await fetch('/api/' + url, {
        method,
        headers: {
            'Content-Type': 'application/json'
        },
        ...(body ? {
            body: JSON.stringify(body)
        } : {})
    });

    if (!response.ok) {
        throw Error(await response.text());
    }

    return response.json();
}

function action(id, fn) {
    $(id).onclick = () =>
        Promise.resolve()
            .then(fn)
            .catch(e => alert(e.message));
}

function options(el, items) {
    el.replaceChildren(
        ...items.map(([value, text]) =>
            new Option(text, value)
        )
    );
}


// ========================================
// STAKEHOLDER FILTERS
// ========================================

function filters() {
    const view = $('view').value;

    const list =
        view === 'Pod' ? data.pods :
        view === 'Brand' ? data.brands :
        view === 'Employee' ? data.employees :
        view === 'Process' ?
            [...new Set(data.rules.map(r => r.process))]
                .map(p => ({ id: p, name: p })) :
        [];

    options(
        $('filter'),
        list.map(x => [x.id, x.name])
    );

    render();
}


// ========================================
// MONTHLY ROSTER
// ========================================

function render() {
    if (!result) return;

    const dates = Object.keys(result.roster);
    const view = $('view').value;
    const filter = $('filter').value;

    const rules = data.rules.filter(r =>
        view === 'Brand' ?
            String(r.brand) === filter :
        view === 'Process' ?
            r.process === filter :
        true
    );

    const ids = new Set(
        data.assignments
            .filter(a => rules.some(r => r.id === a.rule))
            .map(a => a.employee)
    );

    const employees = data.employees.filter(e => {
        if (view === 'Pod') {
            return String(e.pod) === filter;
        }

        if (view === 'Employee') {
            return String(e.id) === filter;
        }

        if (['Brand', 'Process'].includes(view)) {
            return ids.has(e.id) ||
                dates.some(d =>
                    result.roster[d].allocations.some(a =>
                        a.employee === e.id &&
                        rules.some(r => r.id === a.rule)
                    )
                );
        }

        return true;
    });

    $('summary').textContent =
        `${result.covered}/${result.required} staffing slots covered` +
        ` · ${result.conflicts.length} conflicts` +
        ` · ${result.valid ? 'Valid' : 'Draft / invalid'}`;

    const table = document.createElement('table');
    const head = table.insertRow();

    ['Employee', ...dates].forEach(date => {
        const cell = document.createElement('th');

        cell.textContent = date;

        if (data.holidays.includes(date)) {
            cell.className = 'holiday';
            cell.textContent = date + ' (PH)';
            cell.title = 'Public holiday';
        }

        head.append(cell);
    });

    for (const employee of employees) {
        const row = table.insertRow();

        row.insertCell().textContent = employee.name;

        for (const date of dates) {
            const cell = row.insertCell();
            const day = result.roster[date];
            const status = day.status[employee.id] || '?';

            cell.textContent = status;
            cell.className = status;

            cell.title = day.allocations
                .filter(a => a.employee === employee.id)
                .map(a => a.rule)
                .join(', ');

            cell.onclick = async () => {
                try {
                    let next = prompt(
                        'Status: W, WO, L, CO, U, H',
                        status
                    );

                    if (!next) return;

                    next = next.trim().toUpperCase();

                    if (!['W', 'WO', 'L', 'CO', 'U', 'H']
                        .includes(next)) {
                        throw Error('Invalid employee status.');
                    }

                    const updatedDay = {
                        ...day,
                        status: {
                            ...day.status,
                            [employee.id]: next
                        },
                        allocations: [...day.allocations]
                    };

                    if (next !== 'W') {
                        updatedDay.allocations =
                            updatedDay.allocations.filter(
                                a => a.employee !== employee.id
                            );
                    }

                    result = await api(
                        `roster/${month()}/${date}`,
                        'PUT',
                        updatedDay
                    );

                    render();

                } catch (error) {
                    alert(error.message);
                }
            };
        }
    }

    $('grid').replaceChildren(table);

    renderCoverage(rules, dates, view);
    renderConflicts();
}


// ========================================
// DAILY PROCESS COVERAGE
// ========================================

function requiredStaff(rule, date) {
    const weekday = (
        new Date(date + 'T00:00:00Z').getUTCDay() + 6
    ) % 7;

    if (
        rule.calendar !== 'all' &&
        data.holidays.includes(date)
    ) {
        return 0;
    }

    if (
        rule.calendar === 'no_sundays' &&
        weekday === 6
    ) {
        return 0;
    }

    return Number(
        rule.day_min?.[weekday] ?? rule.minimum
    );
}

function renderCoverage(rules, dates, view) {
    const panel = $('coveragePanel');

    panel.hidden = !['Brand', 'Process'].includes(view);

    if (panel.hidden) return;

    const table = document.createElement('table');
    const header = table.insertRow();

    for (const label of [
        'Brand / process',
        'Assigned employees',
        ...dates
    ]) {
        const th = document.createElement('th');

        th.textContent = label;

        if (data.holidays.includes(label)) {
            th.className = 'holiday';
            th.textContent += ' (PH)';
        }

        header.append(th);
    }

    const name = id =>
        data.employees.find(e => e.id === id)?.name ??
        String(id);

    for (const rule of rules) {
        const row = table.insertRow();

        const brandName =
            data.brands.find(b => b.id === rule.brand)?.name ??
            rule.brand;

        row.insertCell().textContent =
            brandName + ' / ' + rule.process;

        const owners = data.assignments
            .filter(a => a.rule === rule.id)
            .map(a => a.employee);

        row.insertCell().textContent =
            owners.map(name).join(', ') || 'None';

        for (const date of dates) {
            const cell = row.insertCell();
            const day = result.roster[date];

            const need = requiredStaff(rule, date);

            const ids = [...new Set(
                day.allocations
                    .filter(a =>
                        a.rule === rule.id &&
                        day.status[a.employee] === 'W'
                    )
                    .map(a => a.employee)
            )];

            const issue = result.conflicts.find(c =>
                c.date === date &&
                c.kind === 'coverage' &&
                c.rule === rule.id
            );

            const have = issue ?
                Number(
                    issue.message.match(/: (\d+)\//)?.[1] ?? 0
                ) :
                ids.length;

            cell.textContent =
                need === 0 ? 'Closed' : `${have}/${need}`;

            cell.className =
                need === 0 ? 'WO' :
                have < need ? 'L' : 'W';

            const employeeNames = ids.map(id =>
                name(id) +
                (owners.includes(id) ? '' : ' (backup)')
            ).join(', ');

            cell.title =
                employeeNames || 'No allocation';

            if (ids.length) {
                const detail = document.createElement('small');

                detail.textContent = employeeNames;

                cell.append(
                    document.createElement('br'),
                    detail
                );
            }
        }
    }

    $('coverageGrid').replaceChildren(table);
}


// ========================================
// CONFLICT DETECTION
// ========================================

function renderConflicts() {
    $('conflicts').replaceChildren();

    for (const conflict of result.conflicts) {
        const paragraph = document.createElement('p');

        paragraph.textContent =
            `${conflict.date} · ${conflict.kind}` +
            ` · ${conflict.message}` +
            (
                conflict.backups?.length ?
                ' · Available backups: ' +
                conflict.backups.join(', ') :
                ''
            );

        $('conflicts').append(paragraph);
    }

    if (!result.conflicts.length) {
        $('conflicts').textContent =
            'No conflicts detected.';
    }
}


// ========================================
// ROSTER GENERATION AND LOADING
// ========================================

async function refresh() {
    result = await api('roster/' + month());
    render();
}

action('generate', async () => {
    result = await api(
        'generate/' + month(),
        'POST'
    );

    render();
});

action('load', refresh);


// ========================================
// CONFIGURATION FORM SCHEMAS
// ========================================

const schemas = {
    employees: [
        ['id', 'Employee ID', 'number'],
        ['name', 'Employee name', 'text'],
        ['pod', 'Pod', 'pod'],
        ['preferred', 'Preferred weekly off', 'weekday'],
        ['capacity', 'Daily working capacity (hours)', 'number'],
        ['skills', 'Skills (comma separated)', 'list']
    ],

    brands: [
        ['id', 'Brand ID', 'number'],
        ['name', 'Brand name', 'text'],
        ['pod', 'Pod', 'pod']
    ],

    pods: [
        ['id', 'Pod ID', 'number'],
        ['name', 'Pod name', 'text'],
        ['lead', 'Pod lead', 'employee']
    ],

    rules: [
        ['id', 'Rule ID', 'text'],
        ['brand', 'Brand', 'brand'],
        ['process', 'Process', 'process'],
        ['calendar', 'Operating calendar', 'calendar'],
        ['minimum', 'Minimum staffing', 'number'],
        ['hours', 'Hours per allocation', 'number'],
        ['shift', 'Shift', 'shift'],
        ['day_min', 'Weekday staffing overrides', 'daymin']
    ],

    assignments: [
        ['employee', 'Employee', 'employee'],
        ['rule', 'Brand-process rule', 'rule']
    ],

    leaves: [
        ['employee', 'Employee', 'employee'],
        ['date', 'Date', 'date'],
        ['status', 'Absence type', 'absence']
    ],

    holidays: [
        ['date', 'Holiday date', 'date']
    ]
};


// ========================================
// CONFIGURATION DROPDOWN OPTIONS
// ========================================

function dropdownItems(type) {
    const named = items =>
        items.map(x => [x.id, x.name]);

    switch (type) {
        case 'pod':
            return named(data.pods);

        case 'employee':
            return named(data.employees);

        case 'brand':
            return named(data.brands);

        case 'rule':
            return data.rules.map(r => [r.id, r.id]);

        case 'weekday':
            return weekdays.map((day, i) => [i, day]);

        case 'process':
            return processes.map(p => [p, p]);

        case 'calendar':
            return [
                ['all', '365 days'],
                ['no_holidays', 'Public holidays off'],
                ['no_sundays', 'Sundays and holidays off']
            ];

        case 'shift':
            return [
                ['General', 'General'],
                ['Morning', 'Morning'],
                ['Night', 'Night']
            ];

        case 'absence':
            return [
                ['L', 'Approved leave'],
                ['CO', 'Comp-off'],
                ['U', 'Unavailable'],
                ['H', 'Holiday']
            ];

        default:
            return null;
    }
}

function recordName(record) {
    if (typeof record === 'string') {
        return record;
    }

    const employeeName =
        data.employees.find(e =>
            e.id === record.employee
        )?.name ?? record.employee;

    return record.name ||
        record.id ||
        `${employeeName} - ${record.rule || record.date}`;
}


// ========================================
// CONFIGURATION SYNCHRONIZATION
// ========================================

function config() {
    const category = $('entity').value;

    $('config').value = JSON.stringify(
        data[category],
        null,
        2
    );

    refreshRecords();
}

function refreshRecords() {
    if (!data) return;

    const category = $('entity').value;
    const records = data[category] || [];

    options(
        $('record'),
        [
            [-1, 'New record'],
            ...records.map((record, i) =>
                [i, recordName(record)]
            )
        ]
    );

    selectedRecord = records.length ? 0 : -1;

    $('record').value = selectedRecord;

    const previousEmployee = $('eid').value;

    options(
        $('eid'),
        data.employees.map(e => [e.id, e.name])
    );

    if (
        data.employees.some(e =>
            String(e.id) === previousEmployee
        )
    ) {
        $('eid').value = previousEmployee;
    }

    renderConfigForm();
}


// ========================================
// DYNAMIC CONFIGURATION FORMS
// ========================================

function renderConfigForm() {
    const category = $('entity').value;
    const schema = schemas[category] || [];
    const records = data[category] || [];

    let record = records[selectedRecord] || {};

    if (category === 'holidays') {
        record = {
            date: records[selectedRecord] || ''
        };
    }

    const container = $('formFields');

    container.replaceChildren();

    for (const [key, label, type] of schema) {
        const wrapper = document.createElement('label');

        wrapper.textContent = label;

        // Individual staffing requirements by weekday

        if (type === 'daymin') {
            weekdays.forEach((day, i) => {
                const dayLabel =
                    document.createElement('small');

                dayLabel.textContent = day;

                const input =
                    document.createElement('input');

                input.type = 'number';
                input.min = '0';
                input.step = '1';
                input.id = `field_day_min_${i}`;
                input.placeholder = 'Use default minimum';
                input.value = record.day_min?.[i] ?? '';

                wrapper.append(dayLabel, input);
            });

            container.append(wrapper);

            continue;
        }

        const choices = dropdownItems(type);

        let input;

        if (choices) {
            input = document.createElement('select');
            options(input, choices);

        } else {
            input = document.createElement('input');

            input.type =
                type === 'list' ? 'text' : type;

            if (type === 'number') {
                input.min = '0';

                input.step =
                    ['hours', 'capacity'].includes(key) ?
                    '0.5' : '1';
            }
        }

        input.id = 'field_' + key;

        let value = record[key];

        if (key === 'shift' && !value) {
            value = 'General';
        }

        if (key === 'capacity' && value == null) {
            value = 8;
        }

        if (key === 'minimum' && value == null) {
            value = 1;
        }

        if (key === 'hours' && value == null) {
            value = 2;
        }

        if (Array.isArray(value)) {
            value = value.join(', ');
        }

        if (value != null) {
            input.value = value;
        }

        // Prevent breaking existing relationships

        if (key === 'id' && selectedRecord >= 0) {
            input.readOnly = true;
        }

        wrapper.append(input);
        container.append(wrapper);
    }

    const linkedCategories = [
        'employees', 'brands', 'pods', 'rules'
    ];

    $('deleteRecord').disabled =
        selectedRecord === -1 ||
        linkedCategories.includes(category);
}


// ========================================
// READ AND VALIDATE FORM INPUTS
// ========================================

function readConfigForm() {
    const category = $('entity').value;
    const schema = schemas[category];
    const record = {};

    for (const [key, label, type] of schema) {

        if (type === 'daymin') {
            record[key] = {};

            weekdays.forEach((day, i) => {
                const value =
                    $('field_day_min_' + i).value;

                if (value !== '') {
                    const number = Number(value);

                    if (
                        !Number.isInteger(number) ||
                        number < 0
                    ) {
                        throw Error(
                            'Invalid staffing for ' + day
                        );
                    }

                    record[key][i] = number;
                }
            });

            continue;
        }

        const value = $('field_' + key).value.trim();

        if (!value) {
            throw Error(label + ' is required.');
        }

        if ([
            'number',
            'employee',
            'pod',
            'brand',
            'weekday'
        ].includes(type)) {

            const number = Number(value);

            if (
                !Number.isFinite(number) ||
                number < 0
            ) {
                throw Error('Invalid ' + label);
            }

            if (
                key !== 'hours' &&
                key !== 'capacity' &&
                !Number.isInteger(number)
            ) {
                throw Error(
                    label + ' must be a whole number.'
                );
            }

            if (
                ['id', 'hours', 'capacity'].includes(key) &&
                number <= 0
            ) {
                throw Error(
                    label + ' must be greater than zero.'
                );
            }

            record[key] = number;

        } else if (type === 'list') {

            record[key] = value
                .split(',')
                .map(x => x.trim())
                .filter(Boolean);

            if (!record[key].length) {
                throw Error('Enter at least one skill.');
            }

            if (
                record[key].some(skill =>
                    !processes.includes(skill)
                )
            ) {
                throw Error(
                    'Valid skills: ' + processes.join(', ')
                );
            }

        } else {
            record[key] = value;
        }
    }

    if (category === 'assignments') {
        const employee = data.employees.find(
            e => e.id === record.employee
        );

        const rule = data.rules.find(
            r => r.id === record.rule
        );

        if (!employee || !rule) {
            throw Error('Invalid employee or rule.');
        }

        if (!employee.skills.includes(rule.process)) {
            throw Error(
                'Employee does not have the required skill.'
            );
        }
    }

    return category === 'holidays' ?
        record.date : record;
}


// ========================================
// SAVE CONFIGURATION RECORDS
// ========================================

async function persistRecords(category, records) {
    const updated = {
        ...data,
        [category]: records
    };

    data = await api('data', 'PUT', updated);

    config();
    filters();

    await refresh();

    $('configMessage').textContent =
        'Configuration saved. Repair or regenerate the roster.';
}


// ========================================
// ADD NEW RECORD
// ========================================

action('newRecord', () => {
    selectedRecord = -1;

    $('record').value = '-1';

    $('configMessage').textContent = '';

    renderConfigForm();
});


// ========================================
// ADD OR EDIT RECORD
// ========================================

action('saveRecord', async () => {
    const category = $('entity').value;
    const record = readConfigForm();

    const records = [...data[category]];

    const duplicate = records.some((r, i) => {
        if (i === selectedRecord) {
            return false;
        }

        if (category === 'holidays') {
            return r === record;
        }

        if (category === 'assignments') {
            return r.employee === record.employee &&
                r.rule === record.rule;
        }

        if (category === 'leaves') {
            return r.employee === record.employee &&
                r.date === record.date;
        }

        return r.id === record.id;
    });

    if (duplicate) {
        throw Error('This record already exists.');
    }

    if (
        selectedRecord >= 0 &&
        record.id != null &&
        records[selectedRecord].id !== record.id
    ) {
        throw Error(
            'Existing record IDs cannot be changed.'
        );
    }

    if (selectedRecord === -1) {
        records.push(record);

    } else if (category === 'holidays') {
        records[selectedRecord] = record;

    } else {
        records[selectedRecord] = {
            ...records[selectedRecord],
            ...record
        };
    }

    await persistRecords(category, records);
});


// ========================================
// DELETE RECORD
// ========================================

action('deleteRecord', async () => {
    const category = $('entity').value;

    if (selectedRecord === -1) return;

    if ([
        'employees',
        'brands',
        'pods',
        'rules'
    ].includes(category)) {

        throw Error(
            'Deletion is disabled for linked records ' +
            'to protect existing relationships.'
        );
    }

    if (!confirm('Delete this record?')) {
        return;
    }

    const records = [...data[category]];

    records.splice(selectedRecord, 1);

    await persistRecords(category, records);
});


// ========================================
// ADVANCED JSON CONFIGURATION
// ========================================

action('save', async () => {
    const category = $('entity').value;

    const records = JSON.parse(
        $('config').value
    );

    if (!Array.isArray(records)) {
        throw Error(
            'Configuration must be a JSON array.'
        );
    }

    await persistRecords(category, records);
});


// ========================================
// APPROVED ABSENCE MANAGEMENT
// ========================================

action('leave', async () => {
    const employee = Number($('eid').value);
    const date = $('absence').value;
    const status = $('kind').value;

    if (!date) {
        throw Error('Please select an absence date.');
    }

    if (!data.employees.some(e => e.id === employee)) {
        throw Error('Invalid employee.');
    }

    const leaves = [...data.leaves];

    const existing = leaves.findIndex(l =>
        l.employee === employee &&
        l.date === date
    );

    const absence = {
        employee,
        date,
        status
    };

    // Update an existing absence instead of duplicating it

    if (existing >= 0) {
        leaves[existing] = absence;
    } else {
        leaves.push(absence);
    }

    await persistRecords('leaves', leaves);

    $('configMessage').textContent =
        'Absence saved. Check conflicts or repair the date.';
});


// ========================================
// SINGLE-DAY ROSTER REPAIR
// ========================================

action('repair', async () => {
    const date = $('absence').value;

    if (!date) {
        throw Error('Please select a repair date.');
    }

    if (date.slice(0, 7) !== month()) {
        throw Error(
            'The selected date must belong to the roster month.'
        );
    }

    result = await api(
        `repair/${month()}/${date}`,
        'POST'
    );

    render();

    $('configMessage').textContent =
        'Selected date repaired and roster revalidated.';
});


// ========================================
// CSV EXPORT
// ========================================

action('export', () => {
    if (!result || !Object.keys(result.roster).length) {
        throw Error('Generate a roster before exporting.');
    }

    const dates = Object.keys(result.roster);

    const rows = [
        ['Employee', ...dates],

        ...data.employees.map(employee => [
            employee.name,

            ...dates.map(date =>
                result.roster[date].status[employee.id]
            )
        ])
    ];

    const csv = rows.map(row =>
        row.map(value =>
            '"' +
            String(value ?? '').replaceAll('"', '""') +
            '"'
        ).join(',')
    ).join('\n');

    const link = document.createElement('a');

    const url = URL.createObjectURL(
        new Blob([csv], {
            type: 'text/csv;charset=utf-8;'
        })
    );

    link.href = url;
    link.download = month() + '.csv';

    link.click();

    URL.revokeObjectURL(url);
});


// ========================================
// EVENT LISTENERS
// ========================================

$('view').onchange = filters;

$('filter').onchange = render;

$('entity').onchange = () => {
    $('configMessage').textContent = '';
    config();
};

$('record').onchange = () => {
    selectedRecord = Number($('record').value);

    $('configMessage').textContent = '';

    renderConfigForm();
};


// ========================================
// APPLICATION INITIALIZATION
// ========================================

async function initialize() {
    data = await api('data');

    const categories = [
        ['employees', 'Employees'],
        ['brands', 'Brands'],
        ['pods', 'Pods'],
        ['rules', 'Operating rules'],
        ['assignments', 'Assignments'],
        ['holidays', 'Public holidays'],
        ['leaves', 'Approved absences']
    ];

    options($('entity'), categories);

    config();
    filters();

    await refresh();
}

initialize().catch(error => {
    alert(error.message);
});

// ========================================
// MANUAL PROCESS ALLOCATION EDITOR
// ========================================

function allocationDates() {

    return Object.keys(result?.roster || {})
        .filter(date => date.slice(0, 7) === month())
        .sort();

}


// ========================================
// REFRESH ALLOCATION EDITOR
// ========================================

function refreshAllocationEditor() {

    if (!data) return;

    const dates = allocationDates();

    const dateInput = $('allocationDate');

    const previousDate = dateInput.value;

    dateInput.min = dates[0] || '';

    dateInput.max = dates[dates.length - 1] || '';

    dateInput.value = dates.includes(previousDate)
        ? previousDate
        : dates[0] || '';

    const previousBrand = $('allocationBrand').value;

    options(
        $('allocationBrand'),
        data.brands.map(b => [b.id, b.name])
    );

    if (
        data.brands.some(
            b => String(b.id) === previousBrand
        )
    ) {
        $('allocationBrand').value = previousBrand;
    }

    refreshAllocationRules();

}


// ========================================
// FILTER PROCESSES BY BRAND
// ========================================

function refreshAllocationRules() {

    if (!data) return;

    const brand = Number(
        $('allocationBrand').value
    );

    const previousRule = $('allocationRule').value;

    const rules = data.rules.filter(
        r => r.brand === brand
    );

    options(
        $('allocationRule'),
        rules.map(r => [r.id, r.process])
    );

    if (
        rules.some(r => r.id === previousRule)
    ) {
        $('allocationRule').value = previousRule;
    }

    renderAllocationEmployees();

}


// ========================================
// EMPLOYEE ELIGIBILITY
// ========================================

function allocationEligibility(employee, rule) {

    const assignments = data.assignments.filter(
        a => a.employee === employee.id
    );

    const owner = assignments.some(
        a => a.rule === rule.id
    );

    const skilled = employee.skills.includes(
        rule.process
    );

    return {
        owner,
        skilled,
        eligible: skilled && (
            owner || assignments.length === 0
        )
    };

}


// ========================================
// RENDER EMPLOYEE SELECTION
// ========================================

function renderAllocationEmployees() {

    const container = $('allocationEmployees');

    const summary = $('allocationSummary');

    const saveButton = $('saveAllocation');

    container.replaceChildren();

    $('allocationMessage').textContent = '';

    saveButton.disabled = true;

    const date = $('allocationDate').value;

    const rule = data?.rules.find(
        r => r.id === $('allocationRule').value
    );

    const day = result?.roster?.[date];

    if (
        !day ||
        !rule ||
        date.slice(0, 7) !== month()
    ) {

        summary.textContent =
            'Generate or load a roster first.';

        return;

    }

    const required = requiredStaff(rule, date);

    const allocated = new Set(
        day.allocations
            .filter(a => a.rule === rule.id)
            .map(a => a.employee)
    );

    summary.textContent =
        `Required staff: ${required}` +
        ` | Currently allocated: ${allocated.size}` +
        ` | Shift: ${rule.shift || 'General'}`;

    const employees = [...data.employees];

    employees.sort((a, b) => {

        const rank = e => {

            if (allocated.has(e.id)) return 0;

            const info = allocationEligibility(
                e, rule
            );

            const working =
                day.status[e.id] === 'W';

            const absent = data.leaves.some(
                l => l.employee === e.id &&
                     l.date === date
            );

            if (
                info.eligible &&
                working &&
                !absent
            ) return 1;

            if (info.eligible) return 2;

            return 3;

        };

        return rank(a) - rank(b) ||
            a.id - b.id;

    });

    for (const employee of employees) {

        const info = allocationEligibility(
            employee, rule
        );

        const status =
            day.status[employee.id] || '?';

        const absence = data.leaves.find(
            l => l.employee === employee.id &&
                 l.date === date
        );

        const otherAllocations =
            day.allocations.filter(
                a => a.employee === employee.id &&
                     a.rule !== rule.id
            );

        const otherRules = otherAllocations
            .map(a =>
                data.rules.find(
                    r => r.id === a.rule
                )
            )
            .filter(Boolean);

        const usedHours = otherRules.reduce(
            (total, r) => total + Number(r.hours),
            0
        );

        const capacityExceeded =
            usedHours + Number(rule.hours) >
            employee.capacity;

        const shiftConflict = otherRules.some(
            r => (r.shift || 'General') !==
                 (rule.shift || 'General')
        );

        const row = document.createElement('label');

        row.style.display = 'flex';

        row.style.alignItems = 'center';

        row.style.padding = '7px';

        row.style.borderBottom =
            '1px solid #e2e8f0';

        const checkbox =
            document.createElement('input');

        checkbox.type = 'checkbox';

        checkbox.className = 'allocationChoice';

        checkbox.value = employee.id;

        checkbox.checked =
            allocated.has(employee.id);

        const notes = [];

        if (info.owner) {

            notes.push('Assigned owner');

        } else if (info.eligible) {

            notes.push('Backup');

        } else {

            notes.push('Not eligible');

        }

        if (!info.skilled) {

            notes.push('Missing skill');

        }

        if (status !== 'W') {

            notes.push('Not working');

        }

        if (absence) {

            notes.push(
                'Approved absence: ' +
                absence.status
            );

        }

        if (capacityExceeded) {

            notes.push('Capacity exceeded');

        }

        if (shiftConflict) {

            notes.push('Shift conflict');

        }

        if (required === 0) {

            notes.push('Process closed');

        }

        const available =
            info.eligible &&
            status === 'W' &&
            !absence &&
            !capacityExceeded &&
            !shiftConflict &&
            required > 0;

        const text = document.createElement('span');

        text.textContent =
            employee.name +
            ` | ${status}` +
            ` | ${usedHours}/${employee.capacity} hours` +
            ' | ' + notes.join(', ');

        if (!available) {

            text.style.color = '#b91c1c';

        } else {

            text.style.color = '#166534';

        }

        row.append(checkbox, text);

        container.append(row);

        checkbox.onchange = () => {

            const selected =
                document.querySelectorAll(
                    '.allocationChoice:checked'
                ).length;

            summary.textContent =
                `Required staff: ${required}` +
                ` | Selected staff: ${selected}` +
                ` | Shift: ${rule.shift || 'General'}`;

        };

    }

    saveButton.disabled = false;

}


// ========================================
// SAVE MANUAL ALLOCATION
// ========================================

action('saveAllocation', async () => {

    const date = $('allocationDate').value;

    const ruleId = $('allocationRule').value;

    if (!date || !ruleId) {

        throw Error(
            'Select a date and process.'
        );

    }

    if (date.slice(0, 7) !== month()) {

        throw Error(
            'Selected date must belong to the roster month.'
        );

    }

    const day = result?.roster?.[date];

    if (!day) {

        throw Error(
            'Generate or load the roster first.'
        );

    }

    const selected = [
        ...document.querySelectorAll(
            '.allocationChoice:checked'
        )
    ].map(input => Number(input.value));

    const updatedDay = {

        ...day,

        status: {
            ...day.status
        },

        allocations: [

            ...day.allocations.filter(
                a => a.rule !== ruleId
            ),

            ...selected.map(employee => ({
                employee,
                rule: ruleId
            }))

        ]

    };

    $('saveAllocation').disabled = true;

    try {

        result = await api(

            `roster/${month()}/${date}`,

            'PUT',

            updatedDay

        );

        render();

        const conflicts = result.conflicts.filter(
            c => c.date === date
        );

        const message = $('allocationMessage');

        if (conflicts.length) {

            message.textContent =
                'Allocation saved as a draft. ' +
                `${conflicts.length} conflict(s) ` +
                'detected on the selected date. ' +
                'Review the conflicts section.';

            message.style.color = '#b91c1c';

        } else {

            message.textContent =
                'Allocation saved successfully. ' +
                'No conflicts detected on this date.';

            message.style.color = '#166534';

        }

    } finally {

        $('saveAllocation').disabled = false;

    }

});


// ========================================
// RESET UNSAVED SELECTION
// ========================================

action('resetAllocation', () => {

    renderAllocationEmployees();

    $('allocationMessage').textContent =
        'Selection reset to the saved allocation.';

    $('allocationMessage').style.color =
        '#64748b';

});


// ========================================
// ALLOCATION EVENT LISTENERS
// ========================================

$('allocationDate').onchange =
    renderAllocationEmployees;

$('allocationBrand').onchange =
    refreshAllocationRules;

$('allocationRule').onchange =
    renderAllocationEmployees;


// ========================================
// KEEP EDITOR SYNCHRONIZED WITH ROSTER
// ========================================

const originalRosterRender = render;

render = function () {

    originalRosterRender();

    refreshAllocationEditor();

};


// ========================================
// PREVENT EDITING A DIFFERENT MONTH
// ========================================

$('month').onchange = () => {

    result = null;

    $('grid').replaceChildren();

    $('coverageGrid').replaceChildren();

    $('coveragePanel').hidden = true;

    $('conflicts').replaceChildren();

    $('summary').textContent =
        'Generate or load the selected month.';

    refreshAllocationEditor();

};


// ========================================
// INITIAL ALLOCATION EDITOR SETUP
// ========================================

refreshAllocationEditor();
