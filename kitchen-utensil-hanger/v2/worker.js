// Runs simulator tasks off the main thread.
'use strict';
importScripts('model.js', 'sim.js');
self.onmessage = e => {
  const { id, config, task } = e.data;
  try {
    self.postMessage({ id, result: self.HangerSim.runTask(config, task) });
  } catch (err) {
    self.postMessage({ id, error: String((err && err.stack) || err) });
  }
};
