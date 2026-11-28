const screenActions = { profile: "saveProfile", mine: "viewMyRequests", new: "createRequest", dashboard: "viewDashboard", technicians: "viewTechnicians", log: "viewLog" };
const screenLabels = { profile: "Your tenant details", home: "Home", mine: "My requests", new: "New request", dashboard: "Dashboard", technicians: "Technicians", log: "Dispatch log", about: "About / Help" };
const actionWords = { manageTechnicians: "manage technicians", resetWorkspace: "replace workspace data", viewDashboard: "open the dashboard", viewTechnicians: "view technicians", viewLog: "open the dispatch log", assign: "assign requests", reassign: "reassign requests", complete: "complete requests", markInProgress: "mark requests in progress", exportCsv: "export requests" };
const statusIcons = {
  New: "plus", Unassigned: "user", Dispatched: "wrench",
  "In progress": "clock", Overdue: "alert-triangle", Completed: "check-circle"
};
const storeReady = initializeStore();
let prefs = loadPrefs();
let lists = loadRecords();
let screen = "home";
let selectedId = "";
let visibleRequests = [];
let afterProfile = "mine";
let firstLoad = true;

// Find an element by its ID.
function byId(id) { return document.getElementById(id); }

// Read the value entered in a field.
function value(id) { return byId(id).value; }

// Show user text safely inside HTML.
function escapeHtml(value) {
  const marks = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(value).replace(/[&<>"']/g, function(mark) { return marks[mark]; });
}

// Format a saved time for this browser.
function dateLabel(iso) { return new Date(iso).toLocaleString(); }

// Use a drawing from the icon sheet.
function icon(name) {
  return `<svg class="icon" aria-hidden="true"><use href="#i-${escapeHtml(name)}"></use></svg>`;
}

// Take the first letters of a person's name.
function initials(name) {
  const words = name.trim().split(/\s+/);
  let letters = words[0].charAt(0);
  if (words.length > 1) letters += words[words.length - 1].charAt(0);
  return letters.toUpperCase();
}

// Give each person a consistent initials badge.
function avatar(name, id) {
  let sum = 0;
  for (const letter of String(id)) sum += letter.charCodeAt(0);
  return `<span aria-hidden="true" class="avatar tint-${sum % 5}">${escapeHtml(initials(name))}</span>`;
}

// Show the person's initials beside their name.
function personLabel(name, id) {
  if (!id) return escapeHtml(name);
  return `<span class="person">${avatar(name, id)}<span>${escapeHtml(name)}</span></span>`;
}

// Describe a length of time in everyday units.
function durationLabel(milliseconds) {
  const minutes = Math.floor(milliseconds / 60000);
  if (minutes < 1) return "less than a minute";
  let count = minutes;
  let unit = "minute";
  if (minutes >= 1440) {
    count = Math.floor(minutes / 1440);
    unit = "day";
  } else if (minutes >= 60) {
    count = Math.floor(minutes / 60);
    unit = "hour";
  }
  return count + " " + unit + (count === 1 ? "" : "s");
}

// Describe how long ago an update happened.
function relativeTime(iso) {
  const elapsed = Date.now() - Date.parse(iso);
  if (Math.abs(elapsed) < 60000) return "just now";
  if (elapsed < 0) return "in " + durationLabel(-elapsed);
  return durationLabel(elapsed) + " ago";
}

// Show how much time is left or overdue.
function dueLabel(request) {
  if (request.status === "Completed") return "";
  const remaining = Date.parse(request.targetResponseAt) - Date.now();
  return (remaining < 0 ? "Overdue by " : "Due in ") + durationLabel(remaining > 0 ? Math.ceil(remaining / 60000) * 60000 : -remaining);
}

// Pair a relative time with its exact date.
function timeTag(iso) {
  return `<time datetime="${escapeHtml(iso)}" title="${escapeHtml(dateLabel(iso))}">${relativeTime(iso)}</time>`;
}

// Mark the current step and the steps already finished.
function progressSteps(request) {
  if (request.status === "Unassigned") return "";
  const steps = ["New", "Dispatched", "In progress", "Completed"];
  const current = steps.indexOf(request.status);
  let html = '<ol class="steps" aria-label="Request progress">';
  for (let i = 0; i < steps.length; i++) {
    const active = i === current ? ' aria-current="step"' : "";
    const done = i < current ? "done" : "";
    const mark = i < current ? icon("check") : "";
    html += `<li class="${done}"${active}><span class="step-mark">${mark}</span>${steps[i]}`;
    if (i === current) html += '<span class="visually-hidden"> (current step)</span>';
    html += "</li>";
  }
  return html + "</ol>";
}

// Show the request's priority as a small label.
function priorityChip(priority) {
  return `<span class="chip priority-${escapeHtml(priority.toLowerCase())}">${escapeHtml(priority)}</span>`;
}

// Fill a menu with choices.
function options(id, items, first, field) {
  const select = byId(id);
  select.replaceChildren();
  if (first) select.add(new Option(first, ""));
  for (const item of items) {
    if (field) select.add(new Option(item.name, item[field]));
    else select.add(new Option(item, item));
  }
}

// Draw a small picture from the SVG sheet.
function stateArt(name) {
  return '<svg class="state-art" viewBox="0 0 96 64" aria-hidden="true"><use href="#art-' + name + '"></use></svg>';
}

// Display a message that the user can dismiss.
function showMessage(type, text, picture) {
  const box = document.createElement("div");
  const symbols = { success: "check-circle", warning: "alert-triangle", error: "x-circle" };
  box.className = "alert notice notice-" + type;
  if (type === "error") box.setAttribute("role", "alert");
  if (prefs.role === "tenant") box.classList.add("tenant-notice");
  const mark = picture ? stateArt(picture) : icon(symbols[type]);
  box.innerHTML = mark + `<span>${escapeHtml(text)}</span>`;
  const close = document.createElement("button");
  close.type = "button";
  close.className = "dismiss";
  close.setAttribute("aria-label", "Dismiss message");
  close.innerHTML = icon("x");
  const returnTo = document.activeElement;
  close.onclick = function() {
    box.remove();
    if (returnTo && returnTo.isConnected && returnTo.getClientRects().length) returnTo.focus();
    else byId("main").focus();
  };
  box.append(close);
  byId("feedback").append(box);
}

// Keep the new settings only if the save succeeds.
function saveSettings(changes) {
  const next = Object.assign({}, prefs, changes);
  if (!savePrefs(next)) {
    showMessage("error", storageFailure);
    return false;
  }
  prefs = next;
  return true;
}

// Clear the previous screen and its feedback.
function hideScreens() {
  for (const section of document.querySelectorAll("main section")) section.hidden = true;
  byId("unauthorized").hidden = true;
  byId("feedback").replaceChildren();
}

// Announce the new heading only after the user has started navigating.
function focusHeading(section) {
  if (!firstLoad) section.querySelector("h1").focus();
}

// Explain why the current role cannot open a screen.
function deny(text) {
  hideScreens();
  byId("unauthorized").hidden = false;
  byId("denial").textContent = text;
  focusHeading(byId("unauthorized"));
  return false;
}

// Check the role before an action runs.
function allowed(action) {
  if (canDo(prefs.role, action)) return true;
  if (actionWords[action]) return deny("Only property managers can " + actionWords[action] + ".");
  return deny("Choose Tenant on the Home screen to use this screen.");
}

// Show the selected role, its links and its identity.
function renderRoleSwitch() {
  const symbols = { home: "home", mine: "list", new: "plus", dashboard: "grid", technicians: "wrench", log: "clock", about: "info" };
  const shortLabels = { mine: "Requests", new: "New", log: "Log", about: "Help" };
  for (const button of document.querySelectorAll("[data-role]")) {
    button.setAttribute("aria-pressed", String(button.dataset.role === prefs.role));
  }
  let links = "";
  for (const name of Object.keys(screenLabels)) {
    if (name === "profile") continue;
    if (screenActions[name] && !canDo(prefs.role, screenActions[name])) continue;
    const label = screenLabels[name];
    const current = screen === name || (screen === "profile" && name === "mine") ? ' aria-current="page"' : "";
    links += `<button class="nav-item" data-screen="${name}" aria-label="${label}"${current}>
      <span class="nav-icon">${icon(symbols[name])}</span><span class="d-lg-none">${shortLabels[name] || label}</span>
      <span class="d-none d-lg-inline">${label}</span></button>`;
  }
  byId("navigation").innerHTML = links;
  const manager = prefs.role === "manager";
  let name = manager ? "Property manager" : "Tenant";
  if (!manager && profileUnit(lists, prefs)) name = recordName(lists.tenants, "tenantId", prefs.tenantId, "Tenant");
  byId("identity").innerHTML = avatar(name, manager ? "manager" : prefs.tenantId) +
    `<div><strong>${escapeHtml(name)}</strong><small>${manager ? "Manager" : "Tenant"}</small></div>`;
}

// Save the role and open its starting screen.
function chooseRole(role) {
  if (saveSettings({ role })) showScreen(role === "manager" ? "dashboard" : "mine");
}

// Find the request selected on screen.
function currentRequest() {
  return lists.requests.find(function(request) { return request.requestId === selectedId; });
}

// Check access and remember the screen that was opened.
function showScreen(name, id) {
  let detail = name === "detail";
  if (detail) name = prefs.role === "manager" ? "dashboard" : "mine";
  if (!Object.hasOwn(screenLabels, name)) name = "home";
  if (screenActions[name] && !allowed(screenActions[name])) return;
  lists = loadRecords();
  if (name === "profile") afterProfile = "mine";
  if ((name === "mine" || name === "new") && !profileUnit(lists, prefs)) {
    afterProfile = name;
    name = "profile";
    detail = false;
  }
  selectedId = detail ? id : "";
  const request = currentRequest();
  if (detail && request && prefs.role === "tenant" && request.tenantId !== prefs.tenantId) {
    return deny("Only requests for the viewing tenant can be opened.");
  }
  if (!request) selectedId = "";
  displayScreen(name, request);
  const lastScreen = selectedId ? "detail/" + selectedId : name;
  if (lastScreen !== prefs.lastScreen) saveSettings({ lastScreen });
  focusHeading(byId(selectedId ? "detail" : name));
}

// Place the requested view and detail panel on screen.
function displayScreen(name, request) {
  screen = name;
  hideScreens();
  byId(name).hidden = false;
  byId("mine").classList.toggle("tenant-selected", name === "mine" && !!selectedId);
  byId("dashboard").classList.toggle("manager-selected", name === "dashboard" && !!selectedId);
  for (const slot of document.querySelectorAll(".detail-slot")) {
    slot.classList.remove("selected");
    slot.firstElementChild.hidden = false;
  }
  renderRoleSwitch();
  if (name === "home") renderRecent();
  if (name === "profile") renderProfile();
  if (name === "about") byId("workspace-tools").hidden = !canDo(prefs.role, "resetWorkspace");
  if (name === "new") renderRequestForm();
  if (name === "mine") renderRequestList();
  if (name === "dashboard") renderDashboard();
  if (name === "technicians") renderTechnicianList();
  if (name === "log") renderDispatchLog();
  if (selectedId) renderRequestDetail(request);
}

// Make a button that opens a request.
function requestLink(request) {
  const id = escapeHtml(request.requestId);
  return '<button class="request-link" data-request="' + id + '">' + id + '</button>';
}

// Convert a status label into its CSS name.
function statusClass(status) {
  return status.toLowerCase().replace(" ", "-");
}

// Pair the status name with its icon.
function badge(status) {
  const color = statusClass(status);
  return '<span class="badge rounded-pill status-' + escapeHtml(color) + '">' + icon(statusIcons[status]) + escapeHtml(status) + '</span>';
}

// Add an overdue badge when the target has passed.
function requestBadges(request) {
  let badges = badge(request.status);
  if (isOverdue(request, Date.now())) badges += badge("Overdue");
  return badges;
}

// Look up the technician shown in the log.
function technicianName(id) {
  if (!id) return "—";
  return recordName(lists.technicians, "technicianId", id, "Unknown technician");
}

// Format one event with its description and time.
function activityLine(title, text, timestamp, marker) {
  return `<li>${marker || '<span class="timeline-dot"></span>'}<div class="activity-copy">
    <strong>${escapeHtml(title)}</strong><span>${escapeHtml(text)}</span></div>${timeTag(timestamp)}</li>`;
}

// List recent log entries first.
function newestEntries() {
  return lists.dispatch_log.slice().reverse().sort(function(a, b) { return b.timestamp.localeCompare(a.timestamp); });
}

// Show the five latest dispatch events.
function renderRecent() {
  let rows = "";
  for (const entry of newestEntries().slice(0, 5)) {
    const name = entry.technicianId ? technicianName(entry.technicianId) : "";
    const marker = name ? avatar(name, entry.technicianId) : '<span class="activity-mark">' + icon("list") + '</span>';
    rows += activityLine(entry.requestId + " · " + entry.action, name, entry.timestamp, marker);
  }
  byId("recent").innerHTML = rows || "<li>No activity yet.</li>";
}

// Show setup or editing details for the saved profile.
function renderProfile() {
  const unit = profileUnit(lists, prefs);
  byId("profile-title").textContent = unit ? "Edit your details" : "Your tenant details";
  byId("profile-note").textContent = unit ? "Earlier requests keep the unit they were sent from." : "New requests will use this name and unit.";
  byId("tenantName").value = unit ? recordName(lists.tenants, "tenantId", prefs.tenantId, "") : "";
  byId("roomName").value = unit ? unit.name : "";
  showErrors("profile-form", {});
}

// Validate and save the tenant's name and room.
function saveProfile(event) {
  event.preventDefault();
  if (!allowed("saveProfile")) return;
  const name = value("tenantName");
  const room = value("roomName");
  if (showErrors("profile-form", validateProfile(name, room))) return;
  const changes = profileChanges(loadRecords(), prefs, name, room);
  if (!saveChanges(changes)) return showMessage("error", storageFailure);
  prefs = changes.prefs;
  showScreen(afterProfile);
  showMessage("success", "Tenant details saved.");
}

// Prepare the saved room and choices for a new issue.
function renderRequestForm() {
  byId("request-form").reset();
  byId("unitId").value = profileUnit(lists, prefs).name;
  options("category", categories, "Choose a category");
  byId("priority-choices").innerHTML = priorities.map(function(priority) {
    const hours = priorityHours[priority];
    return '<div class="col"><label class="priority-option"><input type="radio" name="priority" value="' + priority +
      '" aria-describedby="priority-error"><span>' + priority + '</span><small>' + hours +
      (hours === 1 ? " hour" : " hours") + '</small>' + icon("check") + '</label></div>';
  }).join("");
  byId("counter").textContent = "0 / 500";
  showErrors("request-form", {});
}

// Display field errors and focus the first one.
function showErrors(formId, errors) {
  let first = null;
  for (const field of byId(formId).querySelectorAll("[aria-describedby]")) {
    const key = field.name === "priority" ? "priority" : field.id;
    const message = errors[key] || "";
    byId(key + "-error").innerHTML = message ? icon("x-circle") + " " + escapeHtml(message) : "";
    field.setAttribute("aria-invalid", String(!!message));
    if (message && !first) first = field;
  }
  if (first) first.focus();
  return !!first;
}

// Validate the issue and save its dispatch result.
function submitRequest(event) {
  event.preventDefault();
  if (!allowed("createRequest")) return;
  lists = loadRecords();
  const unit = profileUnit(lists, prefs);
  if (!unit) return showScreen("new");
  const request = { unitId: unit.unitId, category: value("category"), priority: byId("request-form").elements.namedItem("priority").value, description: value("description").trim() };
  if (showErrors("request-form", validateRequest(request, prefs.tenantId, lists.units))) return;
  const now = new Date().toISOString();
  Object.assign(request, { requestId: nextId(lists.requests, "requestId", "R-", 1001, 4), tenantId: prefs.tenantId,
    createdAt: now, updatedAt: now, completedAt: null, completionNote: "", comments: [] });
  Object.assign(request, dispatchRequest(request, lists.technicians, lists.requests));
  let entries = appendEntry(lists.dispatch_log, request.requestId, null, "Created", "", now);
  entries = appendEntry(entries, request.requestId, request.technicianId, request.status, "", now);
  if (!saveRequest(request, entries)) return showMessage("error", storageFailure);
  byId("mine-status").value = "";
  showScreen("detail", request.requestId);
  let message = request.requestId + " submitted. A manager will assign a technician.";
  if (request.technicianId) {
    const name = technicianName(request.technicianId);
    const hours = priorityHours[request.priority];
    const unit = hours === 1 ? " hour." : " hours.";
    message = request.requestId + " submitted. Assigned to " + name + ". Response target: " + hours + unit;
  }
  showMessage("success", message, "sent");
}

// Show one request with its technician and deadline.
function renderRequestCard(request) {
  const names = requestNames(request, lists);
  const selected = request.requestId === selectedId ? ' aria-current="true"' : "";
  let heading = requestLink(request);
  let technician = personLabel(names.technician, request.technicianId);
  if (prefs.role === "tenant") {
    heading = '<span class="person">' + avatar(names.tenant, request.tenantId) + heading + '</span>';
    technician = '<span>Technician · ' + escapeHtml(names.technician) + '</span>';
  }
  return `<article class="card request-card"${selected}>
    <div class="card-head">${heading}${priorityChip(request.priority)}</div>
    <p class="summary">${escapeHtml(request.description)}</p>
    <small>${escapeHtml(names.unit)} · ${escapeHtml(request.category)}</small>
    <div class="card-status"><span>${requestBadges(request)}</span><small>${dueLabel(request)}</small></div>
    <div class="card-foot">${technician}
      <small>Updated ${timeTag(request.updatedAt)}</small></div>
    ${names.tenant === "Unknown tenant" ? "<small>Unknown tenant</small>" : ""}
  </article>`;
}

// Show request cards or a helpful next step.
function listMarkup(items, total) {
  if (items.length) return items.map(renderRequestCard).join("");
  if (prefs.role === "tenant") return tenantEmptyState(total);
  let message = "No requests match your search.";
  let button = '<button class="btn btn-outline-secondary" data-clear>Reset filters</button>';
  if (!total) {
    message = "Tenant requests will appear here when submitted.";
    button = '<button class="btn btn-outline-secondary" data-screen="technicians">Manage technicians</button>';
  }
  let illustration = '<svg class="empty-drawing" viewBox="0 0 340 220" aria-hidden="true"><use href="#building-sketch"></use></svg>';
  if (total) illustration = '<span class="icon-tile">' + icon("search") + '</span>';
  return `<div class="card state-card">${illustration}<p>${message}</p>${button}</div>`;
}

// Give tenants a next step for an empty list or an empty filter.
function tenantEmptyState(total) {
  let picture = "inbox";
  let title = "No requests yet";
  let message = "When something needs fixing, start here.";
  let button = '<button class="btn btn-primary" data-screen="new">New request</button>';
  if (total) {
    picture = "search";
    title = "No matching requests";
    message = "Clear the status filter to see your other requests.";
    button = '<button class="btn btn-outline-secondary" data-clear>Reset filters</button>';
  }
  return `<div class="card state-card">${stateArt(picture)}<h2>${title}</h2><p>${message}</p>${button}</div>`;
}

// Warn when a request is missing a tenant or unit.
function partialWarning(items) {
  const missing = items.some(function(request) {
    const names = requestNames(request, lists);
    return names.unit === "Unknown unit" || names.tenant === "Unknown tenant";
  });
  if (missing && !byId("partial-warning")) {
    showMessage("warning", "Some requests are missing unit or tenant details.");
    byId("feedback").lastElementChild.id = "partial-warning";
  }
  if (!missing && byId("partial-warning")) byId("partial-warning").remove();
}

// Keep the list count and the closed filter button in sync with the results.
function updateTenantTools(visible, total) {
  let count = String(total);
  if (visible !== total) count = visible + " of " + total;
  byId("tenant-count").textContent = count + (total === 1 ? " request" : " requests");
  let changes = 0;
  if (value("mine-status")) changes++;
  if (prefs.sortOrder === "oldest") changes++;
  byId("mine-filter-label").textContent = changes ? "Filters (" + changes + ")" : "Filters";
}

// Filter and sort this tenant's requests.
function renderRequestList() {
  const name = recordName(lists.tenants, "tenantId", prefs.tenantId, "Tenant");
  byId("tenant-label").textContent = name;
  byId("room-label").textContent = profileUnit(lists, prefs).name;
  byId("viewing-avatar").innerHTML = avatar(name, prefs.tenantId);
  byId("sort").value = prefs.sortOrder;
  const mine = lists.requests.filter(function(request) { return request.tenantId === prefs.tenantId; });
  const items = mine.filter(function(request) { return matchesStatus(request, value("mine-status"), Date.now()); });
  items.sort(function(a, b) {
    if (prefs.sortOrder === "oldest") return a.createdAt.localeCompare(b.createdAt);
    return b.createdAt.localeCompare(a.createdAt);
  });
  updateTenantTools(items.length, mine.length);
  byId("tenant-list").innerHTML = listMarkup(items, mine.length);
  partialWarning(items);
}

// Show the selected issue and its history.
function renderRequestDetail(request) {
  const slot = byId(screen === "mine" ? "tenant-detail" : "manager-detail");
  slot.firstElementChild.hidden = true;
  slot.classList.add("selected");
  slot.append(byId("detail"));
  byId("detail").hidden = false;
  byId("detail-title").textContent = request.requestId;
  byId("detail-description").textContent = request.description;
  byId("detail-badges").innerHTML = requestBadges(request);
  byId("unassigned-note").hidden = request.status !== "Unassigned";
  if (request.status === "Unassigned") {
    const returned = lists.dispatch_log.some(function(entry) {
      return entry.requestId === request.requestId && entry.action === "Unassigned" && entry.note;
    });
    byId("unassigned-note").textContent = returned ? "The assigned technician was removed. A manager needs to assign another." :
      "No technician matches this category. A manager needs to assign one.";
  }
  renderDetailFacts(request);
  renderTimeline(request);
  renderDetailForms(request);
}

// Use the same saved times for both versions of the timeline.
function renderTimeline(request) {
  if (prefs.role === "tenant") {
    byId("timeline").innerHTML = tenantTimeline(request);
    return;
  }
  const events = requestTimeline(request, lists.dispatch_log, lists.technicians);
  byId("timeline").innerHTML = events.map(function(item) { return activityLine(item.title, item.text, item.time); }).join("");
}

// Keep comments separate from job updates until both have their own marker.
function tenantTimeline(request) {
  const job = { requestId: request.requestId, comments: [] };
  const events = requestTimeline(job, lists.dispatch_log, lists.technicians);
  for (const comment of request.comments) {
    events.push({ title: comment.author, text: comment.text, time: comment.createdAt, comment: true });
  }
  events.sort(function(a, b) { return a.time.localeCompare(b.time); });
  return events.map(tenantEvent).join("");
}

// Give each job update an icon and each comment a bubble.
function tenantEvent(event) {
  const marks = { Created: "list", Unassigned: "user", Completed: "check-circle", "Marked In Progress": "clock" };
  let mark = marks[event.title] || "wrench";
  let rowClass = "job-event";
  if (event.comment) {
    mark = "comment";
    rowClass = "comment-event";
  }
  return `<li class="${rowClass}"><span class="event-mark">${icon(mark)}</span>
    <div class="event-copy"><strong>${escapeHtml(event.title)}</strong>${timeTag(event.time)}
    <p>${escapeHtml(event.text)}</p></div></li>`;
}

// List the people, priority and times for one request.
function renderDetailFacts(request) {
  const names = requestNames(request, lists);
  byId("steps").innerHTML = progressSteps(request);
  const fields = { Unit: names.unit, Tenant: names.tenant, Category: request.category, Priority: request.priority,
    Technician: names.technician, "Target response": dateLabel(request.targetResponseAt), "Last update": dateLabel(request.updatedAt) };
  if (request.completedAt) fields["Completion note"] = request.completionNote;
  byId("detail-fields").innerHTML = Object.entries(fields).map(function(pair) {
    let detail = escapeHtml(pair[1]);
    if (pair[0] === "Technician") detail = personLabel(names.technician, request.technicianId);
    if (pair[0] === "Priority") detail = priorityChip(request.priority);
    if (pair[0] === "Target response") detail += '<small><time datetime="' + escapeHtml(request.targetResponseAt) + '" title="' + escapeHtml(dateLabel(request.targetResponseAt)) + '">' + dueLabel(request) + "</time></small>";
    if (pair[0] === "Last update") detail += "<small>" + timeTag(request.updatedAt) + "</small>";
    return '<div class="col-sm-6"><dt>' + pair[0] + '</dt><dd>' + detail + '</dd></div>';
  }).join("");
}

// Prepare the comment and manager actions.
function renderDetailForms(request) {
  for (const form of byId("detail").querySelectorAll("form")) {
    form.reset();
    showErrors(form.id, {});
  }
  byId("manager-controls").hidden = !canDo(prefs.role, "assign") || request.status === "Completed";
  byId("progress").hidden = request.status !== "Dispatched";
  options("assignee", lists.technicians.filter(function(person) {
    return !person.removed && person.available && person.technicianId !== request.technicianId;
  }), "Choose a technician", "technicianId");
  byId("assign").textContent = request.technicianId ? "Reassign" : "Assign";
}

// Check who can update the selected request.
function changeRequest(action) {
  if (!allowed(action)) return;
  lists = loadRecords();
  const saved = currentRequest();
  if (!saved || (prefs.role === "tenant" && saved.tenantId !== prefs.tenantId)) {
    return deny("Only requests for the viewing tenant can be opened.");
  }
  const request = Object.assign({}, saved);
  const now = new Date().toISOString();
  if (action === "addComment") return addRequestComment(request, now);
  if (request.status === "Completed") return showMessage("warning", "This request is already completed.");
  if (action === "assign" || action === "reassign") return assignTechnician(request, now);
  if (action === "complete") return completeRequest(request, now);
  if (action === "markInProgress") markInProgress(request, now);
}

// Save a dated comment with the author's name.
function addRequestComment(request, now) {
  const text = value("comment").trim();
  if (!text) return showErrors("comment-form", { comment: "Write a comment before adding it." });
  let author = "Property manager";
  if (prefs.role === "tenant") author = requestNames(request, lists).tenant;
  request.comments = request.comments.concat({ author, text, createdAt: now });
  finishRequestChange(request, now, "", "", "Comment added.");
}

// Check the selected technician and record the assignment.
function assignTechnician(request, now) {
  const technician = lists.technicians.find(function(item) { return item.technicianId === value("assignee"); });
  if (!technician || technician.removed || !technician.available || technician.technicianId === request.technicianId) {
    return showErrors("assignment-form", { assignee: "Choose a different available technician." });
  }
  const action = request.technicianId ? "Reassigned" : "Assigned";
  request.technicianId = technician.technicianId;
  request.status = "Dispatched";
  finishRequestChange(request, now, action, value("assignment-note").trim(), "Request " + action.toLowerCase() + ".");
}

// Require a note before closing the request.
function completeRequest(request, now) {
  const note = value("completionNote").trim();
  if (showErrors("complete-form", validateCompletion(note))) return;
  request.status = "Completed";
  request.completedAt = now;
  request.completionNote = note;
  finishRequestChange(request, now, "Completed", note, "Request completed.");
}

// Start work on a dispatched request.
function markInProgress(request, now) {
  if (request.status !== "Dispatched") return showMessage("warning", "Assign the request before marking it in progress.");
  request.status = "In progress";
  finishRequestChange(request, now, "Marked In Progress", "", "Request marked in progress.");
}

// Save the update and show its result.
function finishRequestChange(request, now, action, note, message) {
  request.updatedAt = now;
  let entries = null;
  if (action) entries = appendEntry(lists.dispatch_log, selectedId, request.technicianId, action, note, now);
  if (!saveRequest(request, entries)) return showMessage("error", storageFailure);
  showScreen("detail", selectedId);
  showMessage("success", message);
}

// Show the six count buttons and the average assignment time.
function renderDashboardCards() {
  const counts = dashboardCounts(lists.requests, Date.now());
  byId("counts").innerHTML = dashboardStatuses.map(function(status) {
    const tile = "stat-icon status-" + statusClass(status);
    return `<div class="col"><button class="card stat" data-status="${status}" aria-pressed="false">
      <span class="${tile}">${icon(statusIcons[status])}</span>
      <span class="stat-label">${status}</span><strong>${counts[status]}</strong></button></div>`;
  }).join("");
  const minutes = averageAssignment(lists.dispatch_log);
  byId("average").textContent = "Average time to assignment: " + (minutes === null ? "—" : Number(minutes.toFixed(1)) + " min");
}

// Apply the dashboard filters to the queue.
function renderFilterBar() {
  const filters = { search: value("search"), status: value("dash-status"), priority: value("dash-priority"), category: value("dash-category") };
  for (const button of byId("counts").querySelectorAll("button")) {
    button.setAttribute("aria-pressed", String(button.dataset.status === filters.status));
  }
  visibleRequests = filterRequests(lists.requests, filters, lists, Date.now());
  let rows = "";
  for (const request of visibleRequests) {
    const names = requestNames(request, lists);
    const current = request.requestId === selectedId ? ' aria-current="true"' : "";
    rows += '<tr' + current + '><td>' + requestLink(request) + '</td><td>' + escapeHtml(names.unit) + '</td><td>' +
      personLabel(names.tenant, request.tenantId) + '</td><td>' + priorityChip(request.priority) + '</td><td>' + requestBadges(request) + '</td></tr>';
  }
  byId("request-rows").innerHTML = rows;
  byId("manager-list").innerHTML = visibleRequests.map(renderRequestCard).join("");
  byId("dashboard-empty").innerHTML = visibleRequests.length ? "" : listMarkup([], lists.requests.length);
  partialWarning(visibleRequests);
}

// Clear the filters for the current list.
function resetFilters() {
  if (screen === "mine") {
    byId("mine-status").value = "";
    renderRequestList();
  } else if (allowed("viewDashboard")) {
    for (const id of ["search", "dash-status", "dash-priority", "dash-category"]) byId(id).value = "";
    renderFilterBar();
  }
}

// Choose a greeting and show today's local date.
function renderDashboardHeader() {
  const today = new Date();
  const hour = today.getHours();
  let greeting = "Good evening";
  if (hour < 12) greeting = "Good morning";
  else if (hour < 18) greeting = "Good afternoon";
  byId("dashboard-greeting").textContent = greeting + ". Here’s how maintenance is looking today.";
  byId("dashboard-date").textContent = today.toLocaleDateString(undefined, {
    weekday: "long", month: "long", day: "numeric", year: "numeric"
  });
}

// Show a request that needs a manager's attention.
function attentionRow(request) {
  const names = requestNames(request, lists);
  return `<li><div>${requestLink(request)}<small>${escapeHtml(names.unit)} · ${escapeHtml(request.category)}</small></div>
    <div class="attention-badges">${requestBadges(request)}</div></li>`;
}

// List unassigned work first, then other overdue work.
function renderAttention() {
  const now = Date.now();
  const unassigned = lists.requests.filter(function(request) { return request.status === "Unassigned"; });
  const overdue = lists.requests.filter(function(request) {
    return request.status !== "Unassigned" && isOverdue(request, now);
  });
  const items = unassigned.concat(overdue);
  let rows = items.map(attentionRow).join("");
  if (!rows) rows = "<li>" + icon("check-circle") + " No unassigned or overdue requests.</li>";
  byId("overdue-list").innerHTML = rows;
}

// Show how requests are divided among their stored statuses.
function renderStatusChart() {
  const counts = dashboardCounts(lists.requests, Date.now());
  const total = lists.requests.length;
  let end = 0;
  let bars = "";
  let labels = "";
  for (const status of dashboardStatuses) {
    // Overdue work already belongs to another status.
    if (status === "Overdue") continue;
    end += counts[status];
    const color = "chart-" + statusClass(status);
    labels += `<li><span class="swatch ${color}"></span>${status} <strong>${counts[status]}</strong></li>`;
    // Draw shorter bars on top to show each share in one strip.
    if (counts[status]) bars = `<progress class="${color}" value="${end}" max="${total}"></progress>` + bars;
  }
  byId("status-chart").innerHTML = `<h3>By status <small>· ${total} total</small></h3>
    <div class="stack" aria-hidden="true">${bars}</div><ul class="legend">${labels}</ul>`;
}

// Compare each category with the total number of requests.
function renderCategoryChart() {
  const total = lists.requests.length;
  let rows = "";
  for (const category of categories) {
    const matches = lists.requests.filter(function(request) { return request.category === category; });
    rows += `<li><span>${category}</span><progress aria-hidden="true" value="${matches.length}" max="${Math.max(total, 1)}"></progress>
      <strong>${matches.length}</strong></li>`;
  }
  byId("category-chart").innerHTML = rows;
}

// Refresh the dashboard using the current records.
function renderDashboard() {
  if (!allowed("viewDashboard")) return;
  renderDashboardHeader();
  renderDashboardCards();
  renderAttention();
  renderStatusChart();
  renderCategoryChart();
  renderFilterBar();
}

// Wrap the prepared cell contents in a table row.
function tableRow(safeCells) {
  return "<tr>" + safeCells.map(function(cell) { return "<td>" + cell + "</td>"; }).join("") + "</tr>";
}

// Show the active roster and its open jobs.
function renderTechnicianList() {
  if (!allowed("viewTechnicians")) return;
  const active = lists.technicians.filter(function(person) { return !person.removed; });
  byId("empty-roster").hidden = active.length > 0;
  byId("technician-rows").closest(".table-responsive").hidden = active.length === 0;
  byId("technician-rows").innerHTML = active.map(function(person) {
    const availability = person.available ? '<span class="chip status-completed">Available</span>' : '<span class="chip">Not available</span>';
    const remove = `<button type="button" class="btn btn-outline-secondary" data-remove-tech="${escapeHtml(person.technicianId)}" aria-label="Remove ${escapeHtml(person.name)}">Remove</button>`;
    return tableRow([personLabel(person.name, person.technicianId), escapeHtml(person.trade), availability, openJobCount(person.technicianId, lists.requests), remove]);
  }).join("");
}

// Check the new technician's details before saving.
function addTechnician(event) {
  event.preventDefault();
  if (!allowed("manageTechnicians")) return;
  const name = value("technicianName").trim();
  const trade = value("trade");
  if (showErrors("technician-form", validateTechnician(name, trade))) return;
  const people = loadList("technicians");
  people.push({ technicianId: nextId(people, "technicianId", "T-", 1, 2), name, trade, available: true });
  if (!saveList("technicians", people)) return showMessage("error", storageFailure);
  byId("technician-form").reset();
  showScreen("technicians");
  showMessage("success", name + " added to the technician roster.");
}

// Confirm removal and return their open jobs to the queue.
function removeTechnician(id) {
  if (!allowed("manageTechnicians")) return;
  const records = loadRecords();
  const technician = records.technicians.find(function(person) { return person.technicianId === id && !person.removed; });
  if (!technician) return showScreen("technicians");
  const count = openJobCount(id, records.requests);
  let prompt = "Remove " + technician.name + " from the roster?";
  if (count) prompt += " This will return " + count + (count === 1 ? " open request" : " open requests") + " to Unassigned.";
  if (!window.confirm(prompt)) return;
  if (!saveChanges(removalChanges(records, technician, new Date().toISOString()))) return showMessage("error", storageFailure);
  showScreen("technicians");
  showMessage("success", technician.name + " removed from the roster.");
}

// Show the log entries that match the chosen filters.
function renderDispatchLog() {
  if (!allowed("viewLog")) return;
  const selectedTech = value("log-tech");
  options("log-tech", lists.technicians, "All technicians", "technicianId");
  byId("log-tech").add(new Option("No technician", "none"));
  byId("log-tech").value = selectedTech;
  let rows = "";
  for (const entry of newestEntries()) {
    if (value("log-action") && entry.action !== value("log-action")) continue;
    if (value("log-tech") && (entry.technicianId || "none") !== value("log-tech")) continue;
    rows += tableRow([timeTag(entry.timestamp), escapeHtml(entry.requestId), personLabel(technicianName(entry.technicianId), entry.technicianId),
      '<span class="chip">' + escapeHtml(entry.action) + '</span>', escapeHtml(entry.note)]);
  }
  byId("log-rows").innerHTML = rows;
  byId("log-empty").hidden = !!rows;
}

// Download the filtered requests as a CSV file.
function exportVisible() {
  if (!allowed("exportCsv")) return;
  const blob = new Blob([csvText(visibleRequests, lists, Date.now())], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "propmanager-requests.csv";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(function() { URL.revokeObjectURL(link.href); }, 1000);
  showMessage("success", "Request exported.");
}

// Ask before replacing the saved workspace.
function resetDemo(withSamples) {
  if (!allowed("resetWorkspace")) return;
  const prompt = withSamples ? "Replace all saved details, technicians, requests and activity with the training example?" :
    "Clear all saved tenant details, technicians, requests and activity and start empty?";
  if (!window.confirm(prompt)) return;
  const saved = withSamples ? resetSampleData() : saveChanges(emptyWorkspace());
  if (!saved) return showMessage("error", storageFailure);
  location.reload();
}

// Route shared navigation, filter and request buttons.
function handleClick(event) {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.role) chooseRole(button.dataset.role);
  if (button.dataset.status && allowed("viewDashboard")) {
    byId("dash-status").value = value("dash-status") === button.dataset.status ? "" : button.dataset.status;
    renderFilterBar();
  }
  if (button.dataset.screen) showScreen(button.dataset.screen);
  if (button.dataset.request) showScreen("detail", button.dataset.request);
  if (button.hasAttribute("data-clear")) resetFilters();
  if (button.dataset.removeTech) removeTechnician(button.dataset.removeTech);
  if (button.classList.contains("filter-toggle") && !window.bootstrap) {
    const panel = byId(button.getAttribute("aria-controls"));
    button.setAttribute("aria-expanded", String(panel.classList.toggle("show")));
  }
}

// Fill the menus that keep the same choices across screens.
function fillMenus() {
  for (const id of ["dash-status", "mine-status"]) options(id, dashboardStatuses, "All statuses");
  options("dash-category", categories, "All categories");
  options("dash-priority", priorities, "All priorities");
  options("log-action", logActions, "All actions");
  options("trade", categories, "Choose a trade");
  byId("sort").add(new Option("Newest first", "newest"));
  byId("sort").add(new Option("Oldest first", "oldest"));
}

// Connect role switches, tenant forms and list controls.
function connectTenantControls() {
  document.addEventListener("click", handleClick);
  byId("home-report").onclick = function() {
    if (saveSettings({ role: "tenant" })) showScreen("new");
  };
  byId("tenant-role").onclick = function() { chooseRole("tenant"); };
  byId("manager-role").onclick = function() { chooseRole("manager"); };
  byId("new-request").onclick = function() { showScreen("new"); };
  byId("cancel-new").onclick = function() { showScreen("mine"); };
  byId("back").onclick = function() { showScreen(screen); };
  byId("request-form").onsubmit = submitRequest;
  byId("description").oninput = function() { byId("counter").textContent = this.value.length + " / 500"; };
  byId("profile-form").onsubmit = saveProfile;
  byId("cancel-profile").onclick = function() { showScreen(profileUnit(lists, prefs) ? "mine" : "home"); };
  byId("sort").onchange = function() { if (saveSettings({ sortOrder: value("sort") })) renderRequestList(); else this.value = prefs.sortOrder; };
  byId("mine-status").onchange = renderRequestList;
}

// Connect the dashboard and request management controls.
function connectManagerControls() {
  byId("technician-form").onsubmit = addTechnician;
  byId("reset-filters").onclick = resetFilters;
  byId("export").onclick = exportVisible;
  byId("reset-sample").onclick = function() { resetDemo(true); };
  byId("clear-workspace").onclick = function() { resetDemo(false); };
  byId("progress").onclick = function() { changeRequest("markInProgress"); };
  byId("assignment-form").onsubmit = function(event) { event.preventDefault(); changeRequest(byId("assign").textContent.toLowerCase()); };
  byId("complete-form").onsubmit = function(event) { event.preventDefault(); changeRequest("complete"); };
  byId("comment-form").onsubmit = function(event) { event.preventDefault(); changeRequest("addComment"); };
  for (const id of ["search", "dash-status", "dash-priority", "dash-category"]) {
    byId(id).oninput = function() { if (allowed("viewDashboard")) renderFilterBar(); };
  }
  byId("log-action").onchange = renderDispatchLog;
  byId("log-tech").onchange = renderDispatchLog;
}

// Text fields can match :focus-visible even after a click. Track Tab and pointer use.
function trackFocusInput() {
  document.addEventListener("pointerdown", function() {
    document.body.classList.add("pointer-mode");
  });
  document.addEventListener("keydown", function(event) {
    if (event.key === "Tab" || event.key.startsWith("Arrow")) {
      document.body.classList.remove("pointer-mode");
    }
  });
}

// Connect the controls and restore the last screen.
function startApp() {
  trackFocusInput();
  fillMenus();
  connectTenantControls();
  connectManagerControls();
  const last = prefs.lastScreen.split("/");
  showScreen(last[0], last[1]);
  firstLoad = false;
  byId("loading").remove();
  if (!storeReady) showMessage("error", storageFailure);
}

startApp();
