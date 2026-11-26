function validateRequest(request, tenantId, units) {
  const errors = {};
  const unit = units.find(function(item) {
    return item.unitId === request.unitId && item.tenantId === tenantId;
  });
  if (!unit) errors.unitId = "Choose a unit that belongs to the viewing tenant.";
  if (!categories.includes(request.category)) errors.category = "Choose a category so we can send the right technician.";
  if (!priorities.includes(request.priority)) errors.priority = "Choose a priority to set the response time.";
  const description = request.description.trim();
  if (!description) errors.description = "Describe the issue so the technician knows what to check.";
  else if (description.length < 10 || description.length > 500) {
    errors.description = "Enter a description between 10 and 500 characters.";
  }
  return errors;
}

function validateCompletion(note) {
  if (!note.trim()) return { completionNote: "Add a completion note before completing this request." };
  return {};
}

function validateProfile(name, room) {
  const errors = {};
  if (!name.trim()) errors.tenantName = "Enter your name.";
  if (!room.trim()) errors.roomName = "Enter your unit or room ID.";
  return errors;
}

function validateTechnician(name, trade) {
  const errors = {};
  if (!name.trim()) errors.technicianName = "Enter the technician’s name.";
  if (!categories.includes(trade)) errors.trade = "Choose a trade for this technician.";
  return errors;
}
