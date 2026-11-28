# PropManager

A commercial property maintenance portal for a one-month on-the-job training demo by two students. Tenants submit requests. A property manager tracks assignments, reviews overdue work and records completion.

## Run

Open `index.html` in a current browser. Enable local storage. Bootstrap 5.3.9 loads from its CDN when an internet connection is available. The local scripts use plain script tags. There is no install or build step.

For GitHub Pages, push the project to a GitHub repository. In Settings → Pages, choose deployment from a branch and select the branch and its root folder. If the files are inside `propmanager/`, open the published site at `propmanager/`. If the files are at the repository root, open the site root. Local files and Pages keep separate browser data.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Portal screens and tenant setup, navigation, forms and alerts |
| `css/style.css` | Palette, forms, focus and responsive layout |
| `js/data.js` | Sample records and dropdown choices |
| `js/storage.js` | LocalDataStore reads, saves and resets |
| `js/rules.js` | DispatchEngine, workload, counts, permissions, filters and CSV |
| `js/validation.js` | Request and completion checks |
| `js/app.js` | Screen rendering and button actions |
| `tests.html`, `js/tests.js` | Fixed rule tests and results |
| `docs/wireframes.md` | Phone and laptop sketches for each screen |
| `docs/usability-notes.md` | Blank observation sheet |
| `.gitignore` | Local files excluded from Git |

## Stored data

Dates are ISO strings. Each list uses one localStorage key. Preferences are one object.

| Key | Record fields |
| --- | --- |
| `propmanager_units` | unitId, name, floor, tenantId |
| `propmanager_tenants` | tenantId, name, company, contactLabel |
| `propmanager_requests` | requestId, unitId, tenantId, category, priority, description, status, technicianId, createdAt, updatedAt, targetResponseAt, completedAt, completionNote, comments |
| `propmanager_technicians` | technicianId, name, trade, available, removed (for former technicians) |
| `propmanager_dispatch_log` | entryId, timestamp, requestId, technicianId, action, note |
| `propmanager_prefs` | role, tenantId, unitId, lastScreen, sortOrder |

Each comment has author, text and createdAt. A missing technicianId or completedAt is null. New request and log IDs use the highest existing number plus one. Request IDs start at R-1001. Log IDs start at L-0001.

## Dispatch rule

Match available technicians by exact trade. HVAC maps to HVAC, Plumbing to Plumbing, Electrical to Electrical, Cleaning to Cleaning and General to General. Elevator has no sample technician. Choose the smallest open workload, then the lowest technician ID. Record Dispatched or Unassigned. Manual assignment and reassignment each append a log entry.

| Priority | Target after creation |
| --- | --- |
| Emergency | 1 hour |
| High | 4 hours |
| Normal | 24 hours |
| Low | 72 hours |

After the target, an unfinished request also shows Overdue. Overdue is calculated when displaying records. The dashboard average uses minutes from Created to the first Dispatched entry for each qualifying request.

## Decisions

1. Trade names equal category names. The optional example has no elevator technician. Managers can add one.
2. A tie goes to the lowest technicianId.
3. Open jobs are calculated from Dispatched and In progress requests. They are never stored on a technician.
4. The target is createdAt plus the priority hours. Reassignment keeps that time.
5. A manager marks a request In progress with a button. The action is logged.
6. A manager can assign or reassign to any available technician. The log says Assigned or Reassigned.
7. Each browser remembers one personal tenant profile. The tenant enters a name and unit or room ID on first entering Tenant mode. There is no login.
8. Only managers complete requests. Tenants can add comments.
9. Requests also hold updatedAt, comments and completionNote. Preferences also hold tenantId.

A new workspace starts empty. My requests → Edit details lets a tenant correct their name or change rooms. Each new request uses their saved room. Moving rooms preserves the unit on earlier requests. Installing the update keeps existing records and asks for personal details before the first tenant request.

Managers add a name and trade under Technicians. New technicians are available immediately for new matching requests. Removing one returns their open jobs to Unassigned and logs the change. Completed requests and earlier log entries still show the technician’s name.

Managers can choose About / Help → Load sample data for the training example, or Start empty to clear the workspace. Both actions require confirmation and replace all six keys.

## Interface

Tenants can report an issue from the phone tab bar. Each request card shows the technician, status, last update and time left to respond. Managers can select a dashboard count to filter the queue. Selecting the same count again clears that status filter. Export CSV uses the filtered queue.

At 768 px, tenant requests open beside the list and filters sit inline. At 992 px, the tab bar becomes a sidebar. The dashboard shows two count cards per row on phones and three per row from 768 px, forming two rows on tablets and laptops. Managers see request cards beside the detail panel on tablets and a table beside it on laptops. Needs attention lists unassigned and overdue requests once each. The status chart counts each request once, and category bars show counts out of the total. A long detail panel scrolls independently so the list stays available. On smaller screens Back returns from detail to the list.

The palette, type, spacing and focus tokens live in `css/style.css`. Each interface icon references the inline SVG sprite in `index.html`. Exact local times appear in detail facts or in the title of relative times. Response labels round remaining time up to the next minute.

To check accessibility, use Tab and Shift+Tab through navigation and forms. Use arrow keys in the priority group and Space or Enter on action buttons. Submit a blank form and check focus on the first error. Switch on reduced motion and check the loading ring and screen changes.

## Tests

Open `tests.html`. Read the total at the top and a PASS or FAIL line for each check. The page uses fixed inputs and does not access browser storage.

Checks cover workload selection, the ID tie-break, unavailable and missing trades, plumbing versus electrical, all four targets, overdue boundaries, completed workloads and dashboard counts. They also cover missing and invalid input, ownership, description lengths, completion notes, role permissions, quoted CSV cells, formula prefixes, append-only log entries and average assignment time.

## Demo checklist

- [ ] Open a new workspace and choose Property manager. Under Technicians, add two HVAC technicians.
- [ ] Switch to Tenant. Enter a name and room, then save. Reload and check both details.
- [ ] Submit an HVAC Emergency request and check the technician and one-hour target.
- [ ] Open the detail and read its timeline. Edit your unit and check that the earlier request keeps its original room.
- [ ] Switch to Property manager. Reassign the request, then complete it with a note. Check the log.
- [ ] Remove the assigned technician. Check their name on the completed request.
- [ ] Submit another HVAC request, remove its technician, and check the Unassigned queue.
- [ ] Try a manager screen as a tenant and check the Unauthorized message.
- [ ] Export the dashboard queue and check the filtered rows.

## Demo limits

This is a client-side prototype.  
A production version for hundreds of users would need a backend, real accounts and a shared database.  
That work is future scope.

The workspace is local to this browser. No real messages are sent. Dispatch uses simplified rules for learning. Role checks are client-side demonstrations only. The training example is optional.

## Screenshots

Add phone and laptop screenshots here
