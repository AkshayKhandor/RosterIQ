
import json
import os

from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles

from scheduler import seed, generate, validate

from config_validation import (
    validate_config,
    validate_month,
    validate_day,
    validate_roster_entry
)


app = FastAPI(
    title='RosterIQ',
    description='Smart Roster Management System',
    version='1.2.0'
)

path = Path(
    os.getenv('ROSTER_DATA', 'data.json')
)


# ========================================
# DATA PERSISTENCE
# ========================================

def load():
    if path.exists():
        return json.loads(path.read_text())

    return seed()


def save(data):
    path.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    tmp = path.with_suffix('.tmp')

    tmp.write_text(
        json.dumps(data, indent=2)
    )

    tmp.replace(path)


# ========================================
# REQUEST VALIDATION
# ========================================

def check(function, *args):
    try:
        return function(*args)

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        ) from error


# ========================================
# CONFIGURATION ENDPOINTS
# ========================================

@app.get('/api/data')
def get():
    return load()


@app.put('/api/data')
def update(data: dict):

    old = load()

    # Preserve existing saved rosters
    data['rosters'] = old['rosters']

    # Reject invalid configuration
    check(validate_config, data)

    save(data)

    return data


# ========================================
# ROSTER RESPONSE
# ========================================

def result(data, month):

    roster = data['rosters'].get(
        month, {}
    )

    validation = validate(
        data,
        month,
        roster
    )

    return dict(
        roster=roster,
        **validation
    )


# ========================================
# GENERATE MONTHLY ROSTER
# ========================================

@app.post('/api/generate/{month}')
def gen(month: str):

    check(validate_month, month)

    data = load()

    check(validate_config, data)

    roster = generate(
        data,
        month
    )

    data['rosters'][month] = roster

    save(data)

    return result(data, month)


# ========================================
# LOAD SAVED ROSTER
# ========================================

@app.get('/api/roster/{month}')
def get_roster(month: str):

    check(validate_month, month)

    return result(
        load(),
        month
    )


# ========================================
# MANUAL ROSTER EDITING
# ========================================

@app.put('/api/roster/{month}/{day}')
def edit(month: str, day: str, entry: dict):

    check(validate_day, month, day)

    data = load()

    if month not in data['rosters']:
        raise HTTPException(
            status_code=404,
            detail='Generate the roster before editing.'
        )

    check(
        validate_roster_entry,
        data,
        entry
    )

    data['rosters'][month][day] = entry

    save(data)

    return result(data, month)


# ========================================
# SINGLE-DAY ROSTER REPAIR
# ========================================

@app.post('/api/repair/{month}/{day}')
def repair(month: str, day: str):

    check(validate_day, month, day)

    data = load()

    check(validate_config, data)

    if month not in data['rosters']:
        raise HTTPException(
            status_code=404,
            detail='Generate the roster before repairing.'
        )

    data['rosters'][month] = generate(
        data,
        month,
        data['rosters'][month],
        {day}
    )

    save(data)

    return result(data, month)


# ========================================
# SERVE FRONTEND
# ========================================

app.mount(
    '/',
    StaticFiles(
        directory=Path(__file__).parent / 'static',
        html=True
    ),
    name='static'
)
