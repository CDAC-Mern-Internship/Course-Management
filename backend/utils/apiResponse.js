function success(message, data) {
  return data === undefined ? { status: "success", message } : { status: "success", message, data };
}

function error(message) {
  return { status: "error", message };
}

module.exports = { success, error };
