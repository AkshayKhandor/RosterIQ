
# RosterIQ – Smart Roster Management System

## Project Overview

RosterIQ is a browser-based roster management application developed for the Datastraw Tech Internship Assessment.

The application helps operations managers generate, manage and validate monthly employee rosters across multiple brands, processes and operational pods.

The primary objective is to ensure adequate client coverage while respecting employee availability, weekly offs, public holidays, approved leaves and operational requirements.

## Live Application

- Application URL: https://rosteriq-fy4e.onrender.com
- GitHub Repository: https://github.com/AkshayKhandor/RosterIQ
- Demo Video: To be added

The application is deployed on Render. The free
hosting instance may take time to start after
inactivity. JSON data changes may reset after
server restarts or redeployment.

## Key Features

- Monthly roster generation
- Management of employees, brands and pods
- Brand-specific and process-specific working rules
- Configurable minimum staffing requirements
- Employee availability and leave management
- Weekly-off preference handling
- Public holiday management
- Comp-off management
- Automatic conflict detection
- Incompatible shift detection
- Employee working capacity validation
- Backup employee recommendations
- Manual schedule editing
- Manual process allocation editing
- Targeted roster repair
- CSV export
- Persistent JSON data storage

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | HTML, CSS, JavaScript |
| Backend | Python, FastAPI |
| Scheduling | Greedy algorithm |
| Storage | JSON |
| Testing | Pytest |
| API Documentation | Swagger UI |
| Version Control | Git and GitHub |

## Sample Dataset

The initial sample dataset contains:

- 36 employees
- 25 brands
- 4 operational pods
- 4 pod leads
- 4 process categories
- 20 single-resource brands
- 5 multi-resource brands
- 4 floating backup employees

80% of the brands are managed by a single dedicated employee.

The remaining brands have two or three dedicated employees, including shared process responsibilities.

Supported process categories:

- Customer Support (CS)
- Abandoned Cart Conversion (ACC)
- Non-Delivery Report Management (NDR)
- Retention

## System Architecture

Browser Interface
        |
        v
FastAPI Backend
        |
        v
Scheduling and Validation Engine
        |
        v
JSON Data Storage

The frontend communicates with the backend through REST APIs.

The scheduling engine generates employee schedules and process allocations.

The validation engine independently checks the generated roster for conflicts and coverage gaps.

## Project Structure

    RosterIQ/
    ├── main.py
    ├── scheduler.py
    ├── config_validation.py
    ├── data.json
    ├── requirements.txt
    ├── README.md
    ├── .env.example
    ├── .gitignore
    ├── static/
    │   ├── index.html
    │   └── app.js
    └── tests/
        ├── test_scheduler.py
        └── test_validation.py

## Installation and Setup

### 1. Clone the repository

    git clone YOUR_REPOSITORY_URL
    cd RosterIQ

### 2. Create a virtual environment

    python3 -m venv .venv

### 3. Activate the virtual environment

For macOS and Linux:

    source .venv/bin/activate

For Windows:

    .venv\Scripts\activate

### 4. Install dependencies

    python -m pip install -r requirements.txt

### 5. Run the application

    python -m uvicorn main:app --reload

Open the application at:

    http://127.0.0.1:8000

API documentation:

    http://127.0.0.1:8000/docs

## Roster Status Codes

| Code | Meaning |
|---|---|
| W | Working |
| WO | Weekly Off |
| L | Approved Leave |
| CO | Comp-Off |
| H | Holiday |
| U | Unavailable |

## Supported Operating Calendars

1. Operations on all days, including public holidays.
2. Daily operations excluding public holidays.
3. Operations excluding Sundays and public holidays.

Each brand-process can have its own operating calendar, staffing requirement, working hours and shift category.

Staffing requirements can also vary according to the day of the week.

## Stakeholder Views

### Company View

Displays the complete monthly roster across all employees.

### Pod View

Displays employees and schedules belonging to a selected operational pod.

### Brand View

Displays employees, processes and daily coverage for a selected brand.

### Process View

Displays staffing information for a selected process across brands.

### Employee View

Displays an individual employee's working days, weekly offs, holidays and approved absences.

## Scheduling Algorithm

The application uses a deterministic greedy scheduling approach.

The scheduling process involves:

1. Selecting the requested month.
2. Calculating daily demand for each brand-process.
3. Identifying employee availability.
4. Assigning weekly offs based on employee preferences.
5. Prioritising processes with higher staffing requirements.
6. Allocating eligible dedicated employees.
7. Using eligible floating employees where additional coverage is required.
8. Checking employee working capacity and shift compatibility.
9. Adjusting weekly offs where doing so improves coverage.
10. Validating the generated roster.

The algorithm does not guarantee a globally optimal solution.

When requirements cannot be satisfied, the application reports the unresolved conflicts instead of presenting the roster as valid.

## Conflict Detection

The validation engine identifies:

- Insufficient process staffing
- Missing employee schedules
- Invalid employee allocations
- Duplicate allocations
- Approved absence violations
- Incompatible shift assignments
- Employee working capacity violations
- Missing weekly offs
- Allocations to closed processes
- Ineligible employee assignments

The application displays coverage gaps and eligible backup candidates where available.

## Handling Changes

An operations manager can update employee availability after generating a roster.

For example:

1. Generate a monthly roster.
2. Add approved leave for a dedicated employee.
3. Load the existing roster to identify affected allocations.
4. Review the resulting coverage conflicts.
5. Repair the affected date or manually allocate an eligible backup.
6. Validate the updated roster.

Targeted repair recalculates the selected date without regenerating the entire month.

Manual allocation changes can also be saved and validated directly.

## Assessment Questions

### 1. How did you model employees, brands, processes, pods, and their relationships?

I used a structured JSON data model with unique identifiers for employees, brands and pods.

Each employee belongs to a pod and has defined skills, working capacity and a preferred weekly-off day.

Each brand has an associated pod.

Brand-process rules connect a brand with its operational processes and define the required staffing, operating calendar, working hours and shift category.

A separate assignment structure connects employees with brand-process rules.

This approach supports multiple employees working on the same process and employees handling multiple processes or brands without duplicating employee information.

### 2. How does your system generate a roster and determine whether it satisfies the required constraints?

The system calculates the staffing demand for every brand-process on each date of the selected month.

It identifies available employees, assigns weekly offs and allocates employees according to eligibility, staffing requirements, working capacity and shift compatibility.

Dedicated employees are preferred over floating backup employees.

The algorithm attempts to adjust preferred weekly offs when doing so improves coverage.

After generation, a separate validation function checks the roster against the configured requirements.

If any mandatory requirement is violated, the application displays the relevant conflict.

### 3. How did you handle the difference between single-resource brands and brands with multiple employees?

The application uses the same brand-process assignment model for both types of brands.

For single-resource brands, one dedicated employee is assigned to all configured processes of that brand.

For multi-resource brands, different employees can handle different processes, and multiple employees can share responsibility for the same process.

Minimum staffing requirements determine whether sufficient employees are allocated.

When dedicated employees are unavailable, eligible floating employees can provide backup coverage.

### 4. What happens when an employee manages all processes for a brand but is unavailable on a required working day?

The validation engine identifies the employee's unavailability and flags each affected brand-process that does not have sufficient coverage.

The application identifies eligible backup employees based on their skills, availability, remaining working capacity and shift compatibility.

The operations manager can repair the affected date or manually allocate an appropriate backup.

If no suitable backup is available, the coverage conflict remains visible for managerial action.

### 5. How does your system handle conflicting requirements or insufficient staffing?

Mandatory requirements include approved employee absences, process coverage, employee eligibility, working capacity and shift compatibility.

Preferred weekly-off days are treated as flexible preferences.

The scheduling algorithm attempts to move weekly offs when doing so improves operational coverage.

However, it does not override approved absences or intentionally exceed employee capacity to satisfy demand.

If all requirements cannot be satisfied, the system reports the unresolved conflict and identifies the affected date and process.

The operations manager can then decide how to resolve the issue.

### 6. Which parts of the process did you automate, and which did you leave under human control? Why?

The application automates:

- Daily staffing demand calculation
- Monthly roster generation
- Weekly-off placement
- Employee allocation
- Coverage validation
- Conflict detection
- Backup recommendations
- Targeted roster repair

The operations manager remains responsible for:

- Approving employee absences
- Configuring client requirements
- Managing employee assignments
- Reviewing unresolved conflicts
- Making manual roster changes
- Accepting the final operational schedule

This approach reduces repetitive scheduling work while preserving human control over important operational decisions.

### 7. If the company doubled its team and brand count, what would you change about your solution?

I would first measure the scheduling engine's performance using the larger dataset.

I would replace JSON storage with a relational database such as PostgreSQL to improve data integrity, concurrent access and scalability.

I would also optimise employee eligibility lookups and scheduling calculations.

If the scheduling requirements became significantly more complex, I would consider a constraint optimisation library such as Google OR-Tools.

The existing separation between the frontend, backend and scheduling engine would make these improvements easier to implement.

### 8. If you had one additional week to work on this, what would you improve first?

My first priority would be improving scheduling accuracy for more complex operational scenarios.

I would focus on:

- Exact shift start and end times
- Improved detection of overlapping responsibilities
- Weekly-off continuity across months
- Fairer distribution of backup workloads
- Database-backed persistence
- Additional automated and integration tests

I would prioritise scheduling reliability over adding unnecessary interface features.

## Testing

The project includes automated tests for scheduling and configuration validation.

Test scenarios include:

- Sample dataset structure
- Approved leave handling
- Targeted roster repair
- Operating calendars
- Public holiday handling
- Insufficient staffing
- Flexible weekly offs
- Incompatible shifts
- Employee capacity violations
- Invalid configuration values
- Duplicate assignments
- Invalid dates
- Invalid roster entries

Run the tests using:

    python -m pytest -v

Manual browser testing includes:

- Monthly roster generation
- All five stakeholder views
- Holiday configuration
- Weekday-specific staffing
- Manual schedule editing
- Manual process allocation editing
- Conflict detection and resolution
- CSV export
- Persistence after refreshing the browser

## Assumptions and Limitations

- Employee and brand information is fictional.
- Employee capacity is represented using daily working hours.
- Shift compatibility is based on shift categories rather than exact start and end times.
- Process hours are assumed to be additive within a compatible shift.
- Floating employees can cover processes for which they have the required skills.
- The greedy algorithm does not guarantee an optimal roster.
- Weekly-off handling at month boundaries is simplified.
- JSON storage is suitable for this prototype but is not intended for concurrent enterprise usage.
- Manual allocations may be overwritten during roster repair or regeneration.
- Final roster approval remains a managerial responsibility.

## Development Approach

I chose a lightweight architecture to keep the application understandable, maintainable and easy to demonstrate.

The scheduling logic is separated from the interface and API layer, allowing the algorithm to be tested independently.

AI-assisted development tools were used to support implementation, debugging and testing.

The main focus was solving the operational scheduling problem rather than introducing unnecessary architectural complexity.

## Conclusion

RosterIQ provides a practical solution for managing monthly employee rosters across multiple brands, processes and operational pods.

It combines automated scheduling, configurable operational rules, conflict detection and manual managerial control in a lightweight browser-based application.
## Live Application