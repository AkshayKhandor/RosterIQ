
from datetime import date
from math import isfinite
from scheduler import PROCESSES


CALENDARS = {
    'all',
    'no_holidays',
    'no_sundays'
}

SHIFTS = {
    'General',
    'Morning',
    'Night'
}

ABSENCE_TYPES = {'L', 'CO', 'U', 'H'}

STATUSES = {'W', 'WO', 'L', 'CO', 'U', 'H'}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def integer(value, minimum=0):
    return type(value) is int and value >= minimum


def positive_number(value):
    return (
        type(value) in (int, float)
        and isfinite(value)
        and value > 0
    )


def nonempty(value):
    return isinstance(value, str) and bool(value.strip())


def valid_date(value):
    try:
        return (
            isinstance(value, str)
            and date.fromisoformat(value).isoformat() == value
        )
    except (ValueError, TypeError):
        return False


def validate_month(month):
    require(
        isinstance(month, str) and len(month) == 7,
        'Month must use YYYY-MM format.'
    )

    require(
        valid_date(month + '-01'),
        'Invalid roster month.'
    )


def validate_day(month, day):
    validate_month(month)

    require(valid_date(day), 'Invalid date.')

    require(
        day[:7] == month,
        'Date must belong to the selected month.'
    )


def unique_records(records, key, category):
    seen = set()

    for record in records:
        value = record.get(key)

        require(
            type(value) in (int, str),
            f'Invalid {category} identifier.'
        )

        require(
            value not in seen,
            f'Duplicate {category} identifier: {value}'
        )

        seen.add(value)

    return seen


def validate_config(data):

    categories = [
        'employees',
        'brands',
        'pods',
        'rules',
        'assignments',
        'holidays',
        'leaves'
    ]

    # Check the overall data structure

    for category in categories:
        require(
            category in data,
            f'Missing configuration: {category}'
        )

        require(
            isinstance(data[category], list),
            f'{category} must be a list.'
        )

        if category != 'holidays':
            require(
                all(
                    isinstance(record, dict)
                    for record in data[category]
                ),
                f'Invalid record in {category}.'
            )

    employees = data['employees']
    brands = data['brands']
    pods = data['pods']
    rules = data['rules']

    employee_ids = unique_records(
        employees, 'id', 'employee'
    )

    brand_ids = unique_records(
        brands, 'id', 'brand'
    )

    pod_ids = unique_records(
        pods, 'id', 'pod'
    )

    rule_ids = unique_records(
        rules, 'id', 'rule'
    )

    # ------------------------------------
    # Employee validation
    # ------------------------------------

    for employee in employees:
        eid = employee.get('id')

        require(
            integer(eid, 1),
            'Employee ID must be a positive integer.'
        )

        require(
            nonempty(employee.get('name')),
            f'Employee {eid}: name is required.'
        )

        require(
            integer(employee.get('pod'), 1)
            and employee['pod'] in pod_ids,
            f'Employee {eid}: invalid pod.'
        )

        preferred = employee.get('preferred')

        require(
            integer(preferred)
            and preferred <= 6,
            f'Employee {eid}: invalid weekly off.'
        )

        require(
            positive_number(employee.get('capacity')),
            f'Employee {eid}: invalid working capacity.'
        )

        skills = employee.get('skills')

        require(
            isinstance(skills, list)
            and len(skills) > 0
            and all(s in PROCESSES for s in skills),
            f'Employee {eid}: invalid skills.'
        )

    # ------------------------------------
    # Pod validation
    # ------------------------------------

    for pod in pods:
        pid = pod.get('id')

        require(
            integer(pid, 1),
            'Pod ID must be a positive integer.'
        )

        require(
            nonempty(pod.get('name')),
            f'Pod {pid}: name is required.'
        )

        require(
            integer(pod.get('lead'), 1)
            and pod['lead'] in employee_ids,
            f'Pod {pid}: invalid pod lead.'
        )

    # ------------------------------------
    # Brand validation
    # ------------------------------------

    for brand in brands:
        bid = brand.get('id')

        require(
            integer(bid, 1),
            'Brand ID must be a positive integer.'
        )

        require(
            nonempty(brand.get('name')),
            f'Brand {bid}: name is required.'
        )

        require(
            integer(brand.get('pod'), 1)
            and brand['pod'] in pod_ids,
            f'Brand {bid}: invalid pod.'
        )

    # ------------------------------------
    # Operating rule validation
    # ------------------------------------

    brand_process_pairs = set()

    for rule in rules:
        rid = rule.get('id')

        require(
            nonempty(rid),
            'Rule ID is required.'
        )

        require(
            integer(rule.get('brand'), 1)
            and rule['brand'] in brand_ids,
            f'Rule {rid}: invalid brand.'
        )

        require(
            rule.get('process') in PROCESSES,
            f'Rule {rid}: invalid process.'
        )

        pair = (rule['brand'], rule['process'])

        require(
            pair not in brand_process_pairs,
            f'Rule {rid}: duplicate brand-process rule.'
        )

        brand_process_pairs.add(pair)

        require(
            isinstance(rule.get('calendar'), str)
            and rule['calendar'] in CALENDARS,
            f'Rule {rid}: invalid operating calendar.'
        )

        require(
            integer(rule.get('minimum')),
            f'Rule {rid}: invalid minimum staffing.'
        )

        require(
            positive_number(rule.get('hours')),
            f'Rule {rid}: invalid allocation hours.'
        )

        shift = rule.get('shift', 'General')

        require(
            isinstance(shift, str)
            and shift in SHIFTS,
            f'Rule {rid}: invalid shift.'
        )

        day_min = rule.get('day_min', {})

        require(
            isinstance(day_min, dict),
            f'Rule {rid}: invalid weekday staffing.'
        )

        for weekday, minimum in day_min.items():

            require(
                weekday in [str(i) for i in range(7)],
                f'Rule {rid}: invalid weekday.'
            )

            require(
                integer(minimum),
                f'Rule {rid}: invalid weekday minimum.'
            )

    # ------------------------------------
    # Employee assignment validation
    # ------------------------------------

    employee_map = {
        e['id']: e for e in employees
    }

    rule_map = {
        r['id']: r for r in rules
    }

    seen_assignments = set()

    for assignment in data['assignments']:

        eid = assignment.get('employee')
        rid = assignment.get('rule')

        require(
            integer(eid, 1)
            and eid in employee_ids,
            'Assignment references an invalid employee.'
        )

        require(
            isinstance(rid, str)
            and rid in rule_ids,
            'Assignment references an invalid rule.'
        )

        pair = (eid, rid)

        require(
            pair not in seen_assignments,
            f'Duplicate assignment: {eid}, {rid}'
        )

        seen_assignments.add(pair)

        require(
            rule_map[rid]['process']
            in employee_map[eid]['skills'],
            f'Employee {eid} lacks the skill for {rid}.'
        )

    # ------------------------------------
    # Public holiday validation
    # ------------------------------------

    seen_holidays = set()

    for holiday in data['holidays']:

        require(
            valid_date(holiday),
            f'Invalid holiday date: {holiday}'
        )

        require(
            holiday not in seen_holidays,
            f'Duplicate holiday: {holiday}'
        )

        seen_holidays.add(holiday)

    # ------------------------------------
    # Approved absence validation
    # ------------------------------------

    seen_leaves = set()

    for leave in data['leaves']:

        eid = leave.get('employee')
        day = leave.get('date')
        status = leave.get('status')

        require(
            integer(eid, 1)
            and eid in employee_ids,
            'Absence references an invalid employee.'
        )

        require(
            valid_date(day),
            f'Invalid absence date: {day}'
        )

        require(
            isinstance(status, str)
            and status in ABSENCE_TYPES,
            f'Invalid absence type: {status}'
        )

        pair = (eid, day)

        require(
            pair not in seen_leaves,
            f'Duplicate absence: employee {eid}, {day}'
        )

        seen_leaves.add(pair)

    return True


def validate_roster_entry(data, entry):

    status = entry.get('status')
    allocations = entry.get('allocations')

    require(
        isinstance(status, dict),
        'Roster status must be an object.'
    )

    require(
        isinstance(allocations, list),
        'Roster allocations must be a list.'
    )

    employee_ids = {
        str(e['id']) for e in data['employees']
    }

    rule_ids = {
        r['id'] for r in data['rules']
    }

    require(
        set(status.keys()) == employee_ids,
        'Roster must contain every employee.'
    )

    for eid, value in status.items():

        require(
            isinstance(value, str)
            and value in STATUSES,
            f'Employee {eid}: invalid roster status.'
        )

    seen = set()

    for allocation in allocations:

        require(
            isinstance(allocation, dict),
            'Invalid allocation record.'
        )

        eid = allocation.get('employee')
        rid = allocation.get('rule')

        require(
            integer(eid, 1)
            and str(eid) in employee_ids,
            'Allocation references an invalid employee.'
        )

        require(
            isinstance(rid, str)
            and rid in rule_ids,
            'Allocation references an invalid rule.'
        )

        pair = (eid, rid)

        require(
            pair not in seen,
            'Duplicate roster allocation.'
        )

        seen.add(pair)

    return True
