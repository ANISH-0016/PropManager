let passed = 0;
let total = 0;

function check(name, actual, expected) {
  total++;
  const line = document.createElement("li");
  if (JSON.stringify(actual) === JSON.stringify(expected)) {
    passed++;
    line.textContent = "PASS · " + name;
  } else {
    line.textContent = "FAIL · " + name + " (expected " + JSON.stringify(expected) + ", got " + JSON.stringify(actual) + ")";
  }
  document.getElementById("results").append(line);
}

function testDispatch() {
  const createdAt = "2026-01-10T12:00:00.000Z";
  const request = { category: "HVAC", priority: "High", createdAt };
  const first = { technicianId: "T-01", trade: "HVAC", available: true };
  const second = { technicianId: "T-02", trade: "HVAC", available: true };
  const jobs = [
    { technicianId: "T-01", status: "Dispatched" }, { technicianId: "T-01", status: "In progress" },
    { technicianId: "T-02", status: "Dispatched" }, { technicianId: "T-02", status: "Completed" }
  ];
  const result = dispatchRequest(request, [first, second], jobs);
  check("Two open jobs against one", [result.technicianId, result.status], ["T-02", "Dispatched"]);
  check("Equal workloads, reversed list", dispatchRequest(request, [second, first], []).technicianId, "T-01");
  const absent = Object.assign({}, first, { available: false });
  const unassigned = dispatchRequest(request, [absent], []);
  check("Unavailable technician", [unassigned.status, unassigned.technicianId, unassigned.targetResponseAt],
    ["Unassigned", null, "2026-01-10T16:00:00.000Z"]);
  request.category = "Elevator";
  check("Elevator has no match", dispatchRequest(request, [first], []).status, "Unassigned");
  request.category = "Plumbing";
  check("Plumbing cannot dispatch to an electrician", dispatchRequest(request, [{ trade: "Electrical", available: true, technicianId: "T-04" }], []).technicianId, null);
  const targets = { Emergency: "2026-01-10T13:00:00.000Z", High: "2026-01-10T16:00:00.000Z",
    Normal: "2026-01-11T12:00:00.000Z", Low: "2026-01-13T12:00:00.000Z" };
  for (const priority of Object.keys(targets)) {
    request.priority = priority;
    check(priority + " target from creation", dispatchRequest(request, [], []).targetResponseAt, targets[priority]);
  }
  check("Completed jobs excluded from workload", openJobCount("T-02", jobs), 1);
}

function testCounts() {
  const now = Date.parse("2026-01-10T12:00:00Z");
  const past = "2026-01-10T10:00:00Z";
  const future = "2026-01-11T10:00:00Z";
  const requests = [
    { status: "Completed", targetResponseAt: past }, { status: "In progress", targetResponseAt: past },
    { status: "Dispatched", targetResponseAt: future }, { status: "Unassigned", targetResponseAt: past },
    { status: "New", targetResponseAt: future }
  ];
  check("Completed after target", isOverdue(requests[0], now), false);
  check("In progress after target", isOverdue(requests[1], now), true);
  check("Exactly at target", isOverdue(requests[1], Date.parse(past)), false);
  check("Overdue overlaps stored status counts", dashboardCounts(requests, now),
    { New: 1, Unassigned: 1, Dispatched: 1, "In progress": 1, Overdue: 2, Completed: 1 });
}

function testValidation() {
  const units = [{ unitId: "U-101", tenantId: "TN-01" }, { unitId: "U-102", tenantId: "TN-02" }];
  const request = { unitId: "U-101", category: "HVAC", priority: "High", description: "0123456789" };
  function expectField(field, value, label) {
    const draft = Object.assign({}, request);
    draft[field] = value;
    check(label, Object.keys(validateRequest(draft, "TN-01", units)), [field]);
  }
  expectField("unitId", "", "Missing unit");
  expectField("unitId", "U-102", "Another tenant’s unit");
  expectField("category", "", "Missing category");
  expectField("category", "Other", "Unknown category");
  expectField("priority", "", "Missing priority");
  expectField("priority", "Urgent", "Unknown priority");
  expectField("description", "", "Empty description");
  expectField("description", "   ", "Spaces-only description");
  expectField("description", "123456789", "Nine characters");
  expectField("description", "a".repeat(501), "501 characters");
  check("Valid request, ten characters", validateRequest(request, "TN-01", units), {});
  request.description = "a".repeat(500);
  check("Valid request, 500 characters", validateRequest(request, "TN-01", units), {});
  check("Completion requires a note", Object.keys(validateCompletion("  ")), ["completionNote"]);
  check("Completion with a note", validateCompletion("Fixed"), {});
}

function testRolesAndLog() {
  for (const action of ["reassign", "complete", "viewDashboard"]) {
    check("Tenant blocked from " + action, canDo("tenant", action), false);
    check("Manager can " + action, canDo("manager", action), true);
  }
  check("CSV doubles quotes", csvCell('Unit "A"'), '"Unit ""A"""');
  for (const prefix of ["=", "+", "-", "@"]) {
    check("CSV protects " + prefix, csvCell(prefix + "123"), '"' + "'" + prefix + '123"');
  }
  const entries = appendEntry([], "R-1001", null, "Created", "", "2026-01-10T10:00:00Z");
  const original = JSON.stringify(entries);
  let updated = appendEntry(entries, "R-1001", "T-01", "Dispatched", "", "2026-01-10T10:04:00Z");
  check("Append preserves the original list and first entry", [JSON.stringify(entries), JSON.stringify(updated.slice(0, 1))], [original, original]);
  check("New entry at end", updated[1].entryId, "L-0002");
  updated = appendEntry(updated, "R-1001", "T-02", "Dispatched", "", "2026-01-10T10:12:00Z");
  updated = appendEntry(updated, "R-1002", null, "Created", "", "2026-01-10T11:00:00Z");
  updated = appendEntry(updated, "R-1002", "T-03", "Dispatched", "", "2026-01-10T11:08:00Z");
  check("Mean uses the first dispatch of each request", averageAssignment(updated), 6);
  check("Missing dispatch has no average", averageAssignment(entries), null);
}

function testProfilesAndRoster() {
  const records = emptyWorkspace();
  check("A new workspace starts empty", [records.tenants.length, records.units.length, records.technicians.length, records.requests.length], [0, 0, 0, 0]);
  check("Profile requires name and room", Object.keys(validateProfile("  ", "")), ["tenantName", "roomName"]);
  check("Technician requires name and a listed trade", Object.keys(validateTechnician("", "Unknown")), ["technicianName", "trade"]);
  const first = profileChanges(records, records.prefs, " Alex ", " Suite B ");
  check("Profile saves the entered name and room", [first.tenants[0].name, profileUnit(first, first.prefs).name], ["Alex", "Suite B"]);
  const moved = profileChanges(first, first.prefs, "Alex Smith", "Room 8");
  check("A move preserves identity and previous unit", [moved.tenants.length, moved.units.length, moved.units[0].name, profileUnit(moved, moved.prefs).name], [1, 2, "Suite B", "Room 8"]);
  const legacy = buildSampleData(Date.parse("2026-03-01T00:00:00Z"));
  const upgrade = profileChanges(legacy, { role: "tenant", tenantId: "TN-01" }, "Priya Sharma", "Unit 204");
  check("New profile cannot claim an existing sample tenant", upgrade.prefs.tenantId, "TN-04");
  const removal = removalChanges(legacy, legacy.technicians[2], "2026-03-01T01:00:00Z");
  check("Removal returns an in-progress job to the queue", [removal.requests[1].status, removal.requests[1].technicianId, removal.requests[1].targetResponseAt], ["Unassigned", null, legacy.requests[1].targetResponseAt]);
  check("Removal appends one log entry and retains the earlier entries", [removal.dispatch_log.length, removal.dispatch_log.slice(0, -1)], [legacy.dispatch_log.length + 1, legacy.dispatch_log]);
  const archived = Object.assign({}, removal.technicians[2], { available: true });
  check("Archived technicians cannot receive dispatch", dispatchRequest(legacy.requests[1], [archived], []).technicianId, null);
  const past = removalChanges(legacy, legacy.technicians[4], "2026-03-01T01:00:00Z");
  check("Completed jobs keep the original technician name", requestNames(past.requests[3], Object.assign({}, legacy, past)).technician, "Dev Patel");
  check("Roster actions require the manager role", [canDo("tenant", "manageTechnicians"), canDo("manager", "manageTechnicians")], [false, true]);
}

testProfilesAndRoster();
testDispatch();
testCounts();
testValidation();
testRolesAndLog();
document.getElementById("total").textContent = passed + " of " + total + " passed";
