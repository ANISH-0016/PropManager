const storageFailure = "Your changes could not be saved. Your entry is still on the screen. Try again.";

function readValue(key) {
  try {
    const value = JSON.parse(localStorage.getItem("propmanager_" + key));
    if (key === "prefs" && value && ["tenant", "manager"].includes(value.role)) return Object.assign(emptyWorkspace().prefs, value);
    if (key !== "prefs" && Array.isArray(value)) return value;
  } catch (error) {
    // A damaged list should not replace the user's other records.
  }
  return emptyWorkspace()[key];
}

function loadList(key) {
  return readValue(key);
}

function loadPrefs() {
  return readValue("prefs");
}

function loadRecords() {
  const records = {};
  for (const key of ["requests", "tenants", "units", "technicians", "dispatch_log"]) {
    records[key] = loadList(key);
  }
  return records;
}

function saveList(key, list) {
  try {
    localStorage.setItem("propmanager_" + key, JSON.stringify(list));
    return true;
  } catch (error) {
    return false;
  }
}

function savePrefs(prefs) {
  return saveList("prefs", prefs);
}

function saveChanges(changes) {
  const previous = {};
  const written = [];
  try {
    for (const key of Object.keys(changes)) {
      previous[key] = localStorage.getItem("propmanager_" + key);
      if (!saveList(key, changes[key])) throw new Error(storageFailure);
      written.push(key);
    }
    return true;
  } catch (error) {
    // Restore earlier writes if the log or another list did not fit.
    for (const key of written.reverse()) {
      try {
        if (previous[key] === null) localStorage.removeItem("propmanager_" + key);
        else localStorage.setItem("propmanager_" + key, previous[key]);
      } catch (restoreError) {
        return false;
      }
    }
    return false;
  }
}

function resetSampleData() {
  return saveChanges(buildSampleData(Date.now()));
}

function saveRequest(request, entries) {
  const requests = loadList("requests");
  const index = requests.findIndex(function(item) { return item.requestId === request.requestId; });
  if (index === -1) requests.push(request);
  else requests[index] = request;
  const changes = { requests };
  if (entries) changes.dispatch_log = entries;
  return saveChanges(changes);
}

function initializeStore() {
  try {
    const missing = {};
    const defaults = emptyWorkspace();
    for (const key of Object.keys(defaults)) {
      if (localStorage.getItem("propmanager_" + key) === null) missing[key] = defaults[key];
    }
    return saveChanges(missing);
  } catch (error) {
    return false;
  }
}
