
import pytest

from scheduler import seed

from config_validation import (
    validate_config,
    validate_month,
    validate_day,
    validate_roster_entry
)


def test_valid_configuration():
    data = seed()
    assert validate_config(data)


def test_duplicate_employee():
    data = seed()

    data['employees'].append(
        data['employees'][0].copy()
    )

    with pytest.raises(ValueError):
        validate_config(data)


def test_invalid_pod():
    data = seed()

    data['employees'][0]['pod'] = 999

    with pytest.raises(ValueError):
        validate_config(data)


def test_negative_capacity():
    data = seed()

    data['employees'][0]['capacity'] = -8

    with pytest.raises(ValueError):
        validate_config(data)


def test_invalid_weekly_off():
    data = seed()

    data['employees'][0]['preferred'] = 9

    with pytest.raises(ValueError):
        validate_config(data)


def test_negative_staffing():
    data = seed()

    data['rules'][0]['minimum'] = -1

    with pytest.raises(ValueError):
        validate_config(data)


def test_invalid_calendar():
    data = seed()

    data['rules'][0]['calendar'] = 'invalid'

    with pytest.raises(ValueError):
        validate_config(data)


def test_invalid_shift():
    data = seed()

    data['rules'][0]['shift'] = 'invalid'

    with pytest.raises(ValueError):
        validate_config(data)


def test_invalid_assignment():
    data = seed()

    data['assignments'][0]['employee'] = 999

    with pytest.raises(ValueError):
        validate_config(data)


def test_duplicate_assignment():
    data = seed()

    data['assignments'].append(
        data['assignments'][0].copy()
    )

    with pytest.raises(ValueError):
        validate_config(data)


def test_invalid_holiday():
    data = seed()

    data['holidays'].append('2026-02-30')

    with pytest.raises(ValueError):
        validate_config(data)


def test_duplicate_absence():
    data = seed()

    absence = {
        'employee': 1,
        'date': '2026-12-04',
        'status': 'L'
    }

    data['leaves'] = [
        absence,
        absence.copy()
    ]

    with pytest.raises(ValueError):
        validate_config(data)


def test_invalid_month():

    with pytest.raises(ValueError):
        validate_month('2026-13')


def test_date_outside_month():

    with pytest.raises(ValueError):
        validate_day(
            '2026-12',
            '2027-01-01'
        )


def test_invalid_roster_status():
    data = seed()

    entry = {
        'status': {
            str(e['id']): 'W'
            for e in data['employees']
        },
        'allocations': []
    }

    entry['status']['1'] = 'INVALID'

    with pytest.raises(ValueError):
        validate_roster_entry(data, entry)
