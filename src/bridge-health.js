// Why the agent hook server isn't listening (#349), e.g. another program holds its port, so the
// tray and Settings can say so instead of the error only reaching the console. null when it is.
let problem = null;
module.exports = {
  problem: () => problem,
  set(reason) { problem = reason ? String(reason) : null; },
};
