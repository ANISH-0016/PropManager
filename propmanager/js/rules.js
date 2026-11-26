function targetTime(createdAt, priority) {
  const start = new Date(createdAt).getTime();
  return new Date(start + priorityHours[priority] * 3600000).toISOString();
}

function isOverdue(request, now) {
  return request.status !== "Completed" && now > new Date(request.targetResponseAt).getTime();
}

function openJobCount(technicianId, requests) {
  let count = 0;
  for (const request of requests) {
    const open = request.status === "Dispatched" || request.status === "In progress";
    if (open && request.technicianId === technicianId) count++;
  }
  return count;
}

/**
 * Inputs: the new request, the technician list and all existing requests.
 * Output: the chosen technicianId (or null), status and targetResponseAt.
 */
function dispatchRequest(request, technicians, allRequests) {
  let chosen = null;
  let fewest = Infinity;
  for (const technician of technicians) {
    if (technician.removed || !technician.available || technician.trade !== request.category) continue;
    const jobs = openJobCount(technician.technicianId, allRequests);
    if (jobs < fewest || (jobs === fewest && technician.technicianId < chosen.technicianId)) {
      chosen = technician;
      fewest = jobs;
    }
  }
  const result = { status: "Unassigned", technicianId: null, targetResponseAt: targetTime(request.createdAt, request.priority) };
  if (chosen) {
    result.status = "Dispatched";
    result.technicianId = chosen.technicianId;
  }
  return result;
}

function nextId(list, field, prefix, minimum, digits) {
  let highest = minimum - 1;
  for (const item of list) {
    const number = Number(item[field].slice(prefix.length));
    if (number > highest) highest = number;
  }
  return prefix + String(highest + 1).padStart(digits, "0");
}

function appendEntry(entries, requestId, technicianId, action, note, timestamp) {
  const entryId = nextId(entries, "entryId", "L-", 1, 4);
  return entries.concat({ entryId, requestId, technicianId, action, note, timestamp });
}

function dashboardCounts(requests, now) {
  const counts = { New: 0, Unassigned: 0, Dispatched: 0, "In progress": 0, Overdue: 0, Completed: 0 };
  for (const request of requests) {
    counts[request.status]++;
    if (isOverdue(request, now)) counts.Overdue++;
  }
  return counts;
}

function averageAssignment(entries) {
  const created = {};
  const assigned = {};
  for (const entry of entries) {
    if (entry.action === "Created") created[entry.requestId] = Date.parse(entry.timestamp);
    if (entry.action === "Dispatched" && assigned[entry.requestId] === undefined) {
      assigned[entry.requestId] = Date.parse(entry.timestamp);
    }
  }
  let total = 0;
  let count = 0;
  for (const id of Object.keys(assigned)) {
    if (created[id] !== undefined) {
      total += assigned[id] - created[id];
      count++;
    }
  }
  if (!count) return null;
  return total / count / 60000;
}

function canDo(role, action) {
  const tenantActions = ["viewMyRequests", "createRequest", "addComment", "saveProfile"];
  const managerActions = ["viewDashboard", "viewTechnicians", "viewLog", "manageTechnicians", "resetWorkspace", "markInProgress", "assign", "reassign", "complete", "addComment", "exportCsv"];
  if (role === "tenant") return tenantActions.includes(action);
  if (role === "manager") return managerActions.includes(action);
  return false;
}

function recordName(list, field, id, fallback) {
  const record = list.find(function(item) { return item[field] === id; });
  if (record) return record.name;
  return fallback;
}

function requestNames(request, lists) {
  let technician = "Unassigned";
  if (request.technicianId) technician = recordName(lists.technicians, "technicianId", request.technicianId, "Unknown technician");
  return {
    unit: recordName(lists.units, "unitId", request.unitId, "Unknown unit"),
    tenant: recordName(lists.tenants, "tenantId", request.tenantId, "Unknown tenant"),
    technician
  };
}

function matchesStatus(request, status, now) {
  if (status === "Overdue") return isOverdue(request, now);
  return !status || request.status === status;
}

function requestTimeline(request, entries, technicians) {
  const events = [];
  for (const entry of entries) {
    if (entry.requestId !== request.requestId) continue;
    let text = entry.note;
    if (entry.technicianId) {
      const name = recordName(technicians, "technicianId", entry.technicianId, "Unknown technician");
      text = name + (text ? " · " + text : "");
    }
    events.push({ title: entry.action, text, time: entry.timestamp });
  }
  for (const comment of request.comments) {
    events.push({ title: comment.author, text: comment.text, time: comment.createdAt });
  }
  return events.sort(function(a, b) { return a.time.localeCompare(b.time); });
}

function filterRequests(requests, filters, lists, now) {
  const search = filters.search.trim().toLowerCase();
  return requests.filter(function(request) {
    if (!matchesStatus(request, filters.status, now)) return false;
    if (filters.priority && request.priority !== filters.priority) return false;
    if (filters.category && request.category !== filters.category) return false;
    const names = requestNames(request, lists);
    const fields = [request.requestId, request.description, names.unit, names.technician, request.category];
    return fields.some(function(field) { return field.toLowerCase().includes(search); });
  });
}

function csvCell(value) {
  let text = String(value);
  if (/^[=+@-]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}

function csvText(requests, lists, now) {
  const rows = [["Request ID", "Unit", "Tenant", "Category", "Priority", "Status", "Overdue", "Technician", "Created", "Target response", "Last update"]];
  for (const request of requests) {
    const names = requestNames(request, lists);
    let overdue = "No";
    if (isOverdue(request, now)) overdue = "Yes";
    rows.push([request.requestId, names.unit, names.tenant, request.category, request.priority, request.status,
      overdue, names.technician, request.createdAt, request.targetResponseAt, request.updatedAt]);
  }
  return rows.map(function(row) { return row.map(csvCell).join(","); }).join("\r\n");
}

function profileUnit(records, prefs) {
  if (!records.tenants.some(function(tenant) { return tenant.tenantId === prefs.tenantId; })) return null;
  return records.units.find(function(unit) {
    return unit.unitId === prefs.unitId && unit.tenantId === prefs.tenantId;
  });
}

function profileChanges(records, prefs, name, room) {
  const tenants = records.tenants.slice();
  const units = records.units.slice();
  const existingUnit = profileUnit(records, prefs);
  const index = tenants.findIndex(function(tenant) { return tenant.tenantId === prefs.tenantId; });
  let tenantId = prefs.tenantId;
  if (existingUnit && index >= 0) {
    tenants[index] = Object.assign({}, tenants[index], { name: name.trim() });
  } else {
    tenantId = nextId(tenants, "tenantId", "TN-", 1, 2);
    tenants.push({ tenantId, name: name.trim(), company: "", contactLabel: "" });
  }
  const label = room.trim();
  let unit = units.find(function(item) {
    return item.tenantId === tenantId && item.name.toLowerCase() === label.toLowerCase();
  });
  if (!unit) {
    unit = { unitId: nextId(units, "unitId", "U-", 101, 3), name: label, floor: null, tenantId };
    units.push(unit);
  }
  return { tenants, units, prefs: Object.assign({}, prefs, { tenantId, unitId: unit.unitId }) };
}

function removalChanges(records, technician, now) {
  const technicians = records.technicians.map(function(person) {
    if (person.technicianId !== technician.technicianId) return person;
    return Object.assign({}, person, { removed: true, available: false });
  });
  const requests = [];
  let entries = records.dispatch_log;
  for (const request of records.requests) {
    const open = request.status === "Dispatched" || request.status === "In progress";
    if (open && request.technicianId === technician.technicianId) {
      requests.push(Object.assign({}, request, { technicianId: null, status: "Unassigned", updatedAt: now }));
      entries = appendEntry(entries, request.requestId, null, "Unassigned", technician.name + " was removed from the roster.", now);
    } else {
      requests.push(request);
    }
  }
  return { technicians, requests, dispatch_log: entries };
}
