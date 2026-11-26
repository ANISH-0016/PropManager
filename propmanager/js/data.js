const categories = ["HVAC", "Plumbing", "Electrical", "Cleaning", "General", "Elevator"];
const priorityHours = { Emergency: 1, High: 4, Normal: 24, Low: 72 };
const priorities = Object.keys(priorityHours);
const dashboardStatuses = ["New", "Unassigned", "Dispatched", "In progress", "Overdue", "Completed"];
const logActions = ["Created", "Dispatched", "Unassigned", "Assigned", "Reassigned", "Marked In Progress", "Completed"];

function emptyWorkspace() {
  return {
    units: [], tenants: [], requests: [], technicians: [], dispatch_log: [],
    prefs: { role: "tenant", tenantId: null, unitId: null, lastScreen: "home", sortOrder: "newest" }
  };
}

function buildSampleData(now) {
  const tenants = [
    { tenantId: "TN-01", name: "Priya Sharma", company: "Acme Consulting", contactLabel: "Office manager" },
    { tenantId: "TN-02", name: "Rohan Mehta", company: "Brew and Co Cafe", contactLabel: "Owner" },
    { tenantId: "TN-03", name: "Lena Fischer", company: "Northwind Legal", contactLabel: "Administrator" }
  ];
  const units = [
    { unitId: "U-101", name: "Unit 101", floor: 1, tenantId: "TN-02" },
    { unitId: "U-204", name: "Unit 204", floor: 2, tenantId: "TN-01" },
    { unitId: "U-205", name: "Unit 205", floor: 2, tenantId: "TN-01" },
    { unitId: "U-310", name: "Unit 310", floor: 3, tenantId: "TN-03" }
  ];
  const technicians = [
    { technicianId: "T-01", name: "Ravi Menon", trade: "HVAC", available: true },
    { technicianId: "T-02", name: "Meera Shah", trade: "HVAC", available: true },
    { technicianId: "T-03", name: "Arjun Nair", trade: "Plumbing", available: true },
    { technicianId: "T-04", name: "Sana Iyer", trade: "Electrical", available: true },
    { technicianId: "T-05", name: "Dev Patel", trade: "Cleaning", available: true },
    { technicianId: "T-06", name: "Kiran Rao", trade: "General", available: false }
  ];
  const requests = [];
  let dispatchLog = [];

  function addSample(requestId, unit, category, priority, description, status, technicianId, age, updateAge, completionNote) {
    const createdAt = new Date(now - age * 3600000).toISOString();
    const updatedAt = new Date(now - updateAge * 3600000).toISOString();
    const request = {
      requestId, unitId: unit.unitId, tenantId: unit.tenantId, category, priority,
      description, status, technicianId, createdAt, updatedAt,
      targetResponseAt: targetTime(createdAt, priority), completedAt: null, completionNote, comments: []
    };
    if (status === "Completed") request.completedAt = updatedAt;
    requests.push(request);
    dispatchLog = appendEntry(dispatchLog, requestId, null, "Created", "", createdAt);
    let action = "Dispatched";
    if (!technicianId) action = "Unassigned";
    dispatchLog = appendEntry(dispatchLog, requestId, technicianId, action, "", createdAt);
    if (status === "In progress" || status === "Completed") {
      if (status === "In progress") action = "Marked In Progress";
      else action = "Completed";
      dispatchLog = appendEntry(dispatchLog, requestId, technicianId, action, completionNote, updatedAt);
    }
  }

  addSample("R-1001", units[1], "HVAC", "High", "Air conditioning is not cooling in the meeting room.", "Dispatched", "T-01", 3, 3, "");
  addSample("R-1002", units[2], "Plumbing", "Normal", "Tap is leaking in the pantry.", "In progress", "T-03", 30, 20, "");
  addSample("R-1003", units[0], "Electrical", "Emergency", "Power is out on the counter circuit.", "Dispatched", "T-04", 2, 2, "");
  addSample("R-1004", units[3], "Cleaning", "Low", "Carpet stain near the reception desk.", "Completed", "T-05", 80, 70, "Stain removed and carpet dried.");
  addSample("R-1005", units[0], "Elevator", "Normal", "Service lift door sticks when closing.", "Unassigned", null, 5, 5, "");
  addSample("R-1006", units[1], "HVAC", "Normal", "Vent is rattling above the reception area.", "Dispatched", "T-02", 1, 1, "");

  return {
    units, tenants, requests, technicians, dispatch_log: dispatchLog,
    prefs: emptyWorkspace().prefs
  };
}
