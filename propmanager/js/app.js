const screenActions = { profile: "saveProfile", mine: "viewMyRequests", new: "createRequest", dashboard: "viewDashboard", technicians: "viewTechnicians", log: "viewLog" };
const screenLabels = { profile: "Your tenant details", home: "Home", mine: "My requests", new: "New request", dashboard: "Dashboard", technicians: "Technicians", log: "Dispatch log", about: "About / Help" };
const actionWords = { manageTechnicians: "manage technicians", resetWorkspace: "replace workspace data", viewDashboard: "open the dashboard", viewTechnicians: "view technicians", viewLog: "open the dispatch log", assign: "assign requests", reassign: "reassign requests", complete: "complete requests", markInProgress: "mark requests in progress", exportCsv: "export requests" };
const storeReady = initializeStore();
let prefs = loadPrefs();
let lists = loadRecords();
let screen = "home";
let selectedId = "";
let visibleRequests = [];
let afterProfile = "mine";

function byId(id) { return document.getElementById(id); }
function value(id) { return byId(id).value; }
function escapeHtml(value) {
  const marks = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(value).replace(/[&<>"']/g, function(mark) { return marks[mark]; });
}
function dateLabel(iso) { return new Date(iso).toLocaleString(); }
function icon(name) {
  return `<svg class="icon" aria-hidden="true"><use href="#i-${escapeHtml(name)}"></use></svg>`;
}

function initials(name) {
  const words = name.trim().split(/\s+/);
  let letters = words[0].charAt(0);
  if (words.length > 1) letters += words[words.length - 1].charAt(0);
  return letters.toUpperCase();
}

function avatar(name, id) {
  let sum = 0;
  for (const letter of String(id)) sum += letter.charCodeAt(0);
  return `<span aria-hidden="true" class="avatar tint-${sum % 5}">${escapeHtml(initials(name))}</span>`;
}

function personLabel(name, id) {
  if (!id) return escapeHtml(name);
  return `<span class="person">${avatar(name, id)}<span>${escapeHtml(name)}</span></span>`;
}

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

function relativeTime(iso) {
  const elapsed = Date.now() - Date.parse(iso);
  if (Math.abs(elapsed) < 60000) return "just now";
  if (elapsed < 0) return "in " + durationLabel(-elapsed);
  return durationLabel(elapsed) + " ago";
}

function dueLabel(request) {
  if (request.status === "Completed") return "";
  const remaining = Date.parse(request.targetResponseAt) - Date.now();
  return (remaining < 0 ? "Overdue by " : "Due in ") + durationLabel(remaining > 0 ? Math.ceil(remaining / 60000) * 60000 : -remaining);
}

function timeTag(iso) {
  return `<time datetime="${escapeHtml(iso)}" title="${escapeHtml(dateLabel(iso))}">${relativeTime(iso)}</time>`;
}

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

function priorityChip(priority) {
  return `<span class="chip priority-${escapeHtml(priority.toLowerCase())}">${escapeHtml(priority)}</span>`;
}

function options(id, items, first, field) {
  const select = byId(id);
  select.replaceChildren();
  if (first) select.add(new Option(first, ""));
  for (const item of items) {
    if (field) select.add(new Option(item.name, item[field]));
    else select.add(new Option(item, item));
  }
}
function showMessage(type, text) {
  const box = document.createElement("div");
  const symbols = { success: "check-circle", warning: "alert-triangle", error: "x-circle" };
  box.className = "alert notice notice-" + type;
  if (type === "error") box.setAttribute("role", "alert");
  box.innerHTML = icon(symbols[type]) + `<span>${escapeHtml(text)}</span>`;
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
function saveSettings(changes) {
  const next = Object.assign({}, prefs, changes);
  if (!savePrefs(next)) {
    showMessage("error", storageFailure);
    return false;
  }
  prefs = next;
  return true;
}
function hideScreens() {
  for (const section of document.querySelectorAll("main section")) section.hidden = true;
  byId("unauthorized").hidden = true;
  byId("feedback").replaceChildren();
}
function deny(text) {
  hideScreens();
  byId("unauthorized").hidden = false;
  byId("denial").textContent = text;
  byId("unauthorized").querySelector("h1").focus();
  return false;
}
function allowed(action) {
  if (canDo(prefs.role, action)) return true;
  if (actionWords[action]) return deny("Only property managers can " + actionWords[action] + ".");
  return deny("Choose Tenant on the Home screen to use this screen.");
}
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
function chooseRole(role) {
  if (saveSettings({ role })) showScreen(role === "manager" ? "dashboard" : "mine");
}
function currentRequest() {
  return lists.requests.find(function(request) { return request.requestId === selectedId; });
}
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
  const lastScreen = selectedId ? "detail/" + selectedId : name;
  if (lastScreen !== prefs.lastScreen) saveSettings({ lastScreen });
  const heading = byId(selectedId ? "detail" : name).querySelector("h1");
  if (!byId("loading")) heading.focus();
}
function requestLink(request) {
  const id = escapeHtml(request.requestId);
  return '<button class="request-link" data-request="' + id + '">' + id + '</button>';
}
function badge(status) {
  const color = status.toLowerCase().replace(" ", "-");
  return '<span class="badge rounded-pill status-' + escapeHtml(color) + '">' + escapeHtml(status) + '</span>';
}
function requestBadges(request) {
  let badges = badge(request.status);
  if (isOverdue(request, Date.now())) badges += badge("Overdue");
  return badges;
}
function technicianName(id) {
  if (!id) return "—";
  return recordName(lists.technicians, "technicianId", id, "Unknown technician");
}
function activityLine(title, text, timestamp, marker) {
  return `<li>${marker || '<span class="timeline-dot"></span>'}<div class="activity-copy">
    <strong>${escapeHtml(title)}</strong><span>${escapeHtml(text)}</span></div>${timeTag(timestamp)}</li>`;
}
function newestEntries() {
  return lists.dispatch_log.slice().reverse().sort(function(a, b) { return b.timestamp.localeCompare(a.timestamp); });
}
function renderRecent() {
  let rows = "";
  for (const entry of newestEntries().slice(0, 5)) {
    const name = entry.technicianId ? technicianName(entry.technicianId) : "";
    const marker = name ? avatar(name, entry.technicianId) : '<span class="activity-mark">' + icon("list") + '</span>';
    rows += activityLine(entry.requestId + " · " + entry.action, name, entry.timestamp, marker);
  }
  byId("recent").innerHTML = rows || "<li>No activity yet.</li>";
}
function renderProfile() {
  const unit = profileUnit(lists, prefs);
  byId("tenantName").value = unit ? recordName(lists.tenants, "tenantId", prefs.tenantId, "") : "";
  byId("roomName").value = unit ? unit.name : "";
  showErrors("profile-form", {});
}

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
  if (!request.technicianId) return showMessage("success", "Request submitted.");
  const hours = priorityHours[request.priority];
  const article = ["HVAC", "Electrical"].includes(request.category) ? "an" : "a";
  showMessage("success", "Request submitted. A technician has been assigned. Assigned to " + article + " " + request.category + " technician. Target response: " + hours + (hours === 1 ? " hour." : " hours."));
}
function renderRequestCard(request) {
  const names = requestNames(request, lists);
  const selected = request.requestId === selectedId ? ' aria-current="true"' : "";
  return `<article class="card request-card"${selected}>
    <div class="card-head">${requestLink(request)}${priorityChip(request.priority)}</div>
    <p class="summary">${escapeHtml(request.description)}</p>
    <small>${escapeHtml(names.unit)} · ${escapeHtml(request.category)}</small>
    <div class="card-status"><span>${requestBadges(request)}</span><small>${dueLabel(request)}</small></div>
    <div class="card-foot">${personLabel(names.technician, request.technicianId)}
      <small>Updated ${timeTag(request.updatedAt)}</small></div>
    ${names.tenant === "Unknown tenant" ? "<small>Unknown tenant</small>" : ""}
  </article>`;
}
function listMarkup(items, total) {
  if (items.length) return items.map(renderRequestCard).join("");
  let message = "No requests match your search.";
  let button = '<button class="btn btn-outline-secondary" data-clear>Reset filters</button>';
  if (!total && prefs.role === "tenant") {
    message = "No requests yet. Submit your first request to get started.";
    button = '<button class="btn btn-primary" data-screen="new">New request</button>';
  } else if (!total) {
    message = "Tenant requests will appear here when submitted.";
    button = '<button class="btn btn-outline-secondary" data-screen="technicians">Manage technicians</button>';
  }
  return `<div class="card state-card"><span class="icon-tile">${icon(total ? "search" : "list")}</span><p>${message}</p>${button}</div>`;
}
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
  byId("tenant-list").innerHTML = listMarkup(items, mine.length);
  partialWarning(items);
}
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
  const events = requestTimeline(request, lists.dispatch_log, lists.technicians);
  byId("timeline").innerHTML = events.map(function(item) { return activityLine(item.title, item.text, item.time); }).join("");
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
function changeRequest(action) {
  if (!allowed(action)) return;
  lists = loadRecords();
  const saved = currentRequest();
  if (!saved || (prefs.role === "tenant" && saved.tenantId !== prefs.tenantId)) {
    return deny("Only requests for the viewing tenant can be opened.");
  }
  const request = Object.assign({}, saved);
  const now = new Date().toISOString();
  let entryAction = "";
  let note = "";
  let message = "";
  if (action === "addComment") {
    const text = value("comment").trim();
    if (showErrors("comment-form", text ? {} : { comment: "Write a comment before adding it." })) return;
    let author = "Property manager";
    if (prefs.role === "tenant") author = requestNames(request, lists).tenant;
    request.comments = saved.comments.concat({ author, text, createdAt: now });
    message = "Comment added.";
  } else {
    if (request.status === "Completed") return showMessage("warning", "This request is already completed.");
    if (action === "markInProgress") {
      if (request.status !== "Dispatched") return showMessage("warning", "Assign the request before marking it in progress.");
      request.status = "In progress";
      entryAction = "Marked In Progress";
      message = "Request marked in progress.";
    }
    if (action === "complete") {
      note = value("completionNote").trim();
      if (showErrors("complete-form", validateCompletion(note))) return;
      request.status = "Completed";
      request.completedAt = now;
      request.completionNote = note;
      entryAction = "Completed";
      message = "Request completed.";
    }
    if (action === "assign" || action === "reassign") {
      const technician = lists.technicians.find(function(item) { return item.technicianId === value("assignee"); });
      const valid = technician && !technician.removed && technician.available && technician.technicianId !== request.technicianId;
      if (showErrors("assignment-form", valid ? {} : { assignee: "Choose a different available technician." })) return;
      entryAction = request.technicianId ? "Reassigned" : "Assigned";
      message = request.technicianId ? "Request reassigned." : "Request assigned.";
      request.technicianId = technician.technicianId;
      request.status = "Dispatched";
      note = value("assignment-note").trim();
    }
  }
  request.updatedAt = now;
  let entries = null;
  if (entryAction) entries = appendEntry(lists.dispatch_log, selectedId, request.technicianId, entryAction, note, now);
  if (!saveRequest(request, entries)) return showMessage("error", storageFailure);
  showScreen("detail", selectedId);
  showMessage("success", message);
}
function renderDashboardCards() {
  const counts = dashboardCounts(lists.requests, Date.now());
  const symbols = ["plus", "user", "wrench", "clock", "alert-triangle", "check-circle"];
  byId("counts").innerHTML = dashboardStatuses.map(function(status, index) {
    const attention = status === "Overdue" && counts.Overdue > 0;
    return `<div class="col"><button class="card stat" data-status="${status}" aria-pressed="false">
      <span class="stat-icon status-${status.toLowerCase().replace(" ", "-")}">${icon(symbols[index])}</span>
      <span>${status}</span><strong>${counts[status]}</strong>${attention ? '<small>Needs attention</small>' : ""}</button></div>`;
  }).join("");
  const minutes = averageAssignment(lists.dispatch_log);
  byId("average").textContent = "Average time to assignment: " + (minutes === null ? "—" : Number(minutes.toFixed(1)) + " min");
}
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
function resetFilters() {
  if (screen === "mine") {
    byId("mine-status").value = "";
    renderRequestList();
  } else if (allowed("viewDashboard")) {
    for (const id of ["search", "dash-status", "dash-priority", "dash-category"]) byId(id).value = "";
    renderFilterBar();
  }
}
function renderDashboard() {
  if (!allowed("viewDashboard")) return;
  renderDashboardCards();
  const overdue = lists.requests.filter(function(request) { return isOverdue(request, Date.now()); });
  byId("overdue-list").innerHTML = overdue.map(function(request) {
    return "<li>" + requestLink(request) + " · " + escapeHtml(requestNames(request, lists).unit) + " " + badge("Overdue") + "</li>";
  }).join("") || "<li>" + icon("check-circle") + " No overdue requests.</li>";
  renderFilterBar();
}
function tableRow(safeCells) {
  return "<tr>" + safeCells.map(function(cell) { return "<td>" + cell + "</td>"; }).join("") + "</tr>";
}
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
function resetDemo(withSamples) {
  if (!allowed("resetWorkspace")) return;
  const prompt = withSamples ? "Replace all saved details, technicians, requests and activity with the training example?" :
    "Clear all saved tenant details, technicians, requests and activity and start empty?";
  if (!window.confirm(prompt)) return;
  const saved = withSamples ? resetSampleData() : saveChanges(emptyWorkspace());
  if (!saved) return showMessage("error", storageFailure);
  location.reload();
}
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
function startApp() {
  for (const id of ["dash-status", "mine-status"]) options(id, dashboardStatuses, "All statuses");
  options("dash-category", categories, "All categories");
  options("dash-priority", priorities, "All priorities");
  options("log-action", logActions, "All actions");
  options("trade", categories, "Choose a trade");
  byId("sort").add(new Option("Newest first", "newest"));
  byId("sort").add(new Option("Oldest first", "oldest"));
  document.addEventListener("click", handleClick);
  byId("tenant-role").onclick = function() { chooseRole("tenant"); };
  byId("manager-role").onclick = function() { chooseRole("manager"); };
  byId("new-request").onclick = function() { showScreen("new"); };
  byId("cancel-new").onclick = function() { showScreen("mine"); };
  byId("back").onclick = function() { showScreen(screen); };
  byId("request-form").onsubmit = submitRequest;
  byId("description").oninput = function() { byId("counter").textContent = this.value.length + " / 500"; };
  byId("profile-form").onsubmit = saveProfile;
  byId("cancel-profile").onclick = function() { showScreen(profileUnit(lists, prefs) ? "mine" : "home"); };
  byId("technician-form").onsubmit = addTechnician;
  byId("sort").onchange = function() { if (saveSettings({ sortOrder: value("sort") })) renderRequestList(); else this.value = prefs.sortOrder; };
  byId("mine-status").onchange = renderRequestList;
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
  const last = prefs.lastScreen.split("/");
  showScreen(last[0], last[1]);
  byId("loading").remove();
  if (!storeReady) showMessage("error", storageFailure);
}

startApp();
