
# RosterIQ – Approach Note

## Problem Understanding

The main challenge is to generate monthly employee
rosters while maintaining client-specific operational
coverage and respecting employee availability.

The solution must accommodate both single-resource
and multi-resource brands, different operating
calendars, weekly offs and staffing requirements.

## Solution Approach

RosterIQ uses a deterministic greedy scheduling
algorithm supported by an independent validation
engine.

The algorithm prioritises dedicated employees,
checks their availability and working capacity,
and allocates eligible backup employees when
additional coverage is required.

Weekly-off preferences are adjusted where possible
to improve operational coverage.

Unresolved conflicts are clearly displayed for
managerial intervention.

## Architecture

Frontend: HTML, CSS and Vanilla JavaScript

Backend: Python and FastAPI

Scheduling Engine: Greedy allocation with
weekly-off adjustment

Storage: JSON-based persistent storage

Testing: Pytest

## Key Design Decisions

- A lightweight technology stack was selected to
  maintain simplicity and readability.

- Scheduling and validation logic are separated
  from the user interface.

- Mandatory constraints are prioritised over
  employee preferences.

- Managers retain control over manual changes
  and final scheduling decisions.

- Targeted roster repair avoids unnecessary
  regeneration of the entire monthly roster.

## Trade-offs and Limitations

The greedy algorithm is computationally simple
but does not guarantee a globally optimal solution.

Shift conflicts are evaluated using shift categories
and daily working capacity rather than exact
time intervals.

JSON storage simplifies development but would
need to be replaced with a relational database
for concurrent enterprise usage.

## Future Improvements

- Exact time-based scheduling
- Database-backed storage
- Improved workload distribution
- Cross-month scheduling continuity
- Constraint-based optimisation for larger teams

## Conclusion

RosterIQ prioritises reliable scheduling,
accurate coverage, clear conflict detection
and operational flexibility over unnecessary
architectural complexity.
