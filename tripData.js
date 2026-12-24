// Which stops /around-the-world is built with: "real" (src/data/worldTrip.js)
// or "test" (src/data/worldTripTest.js). Real unless this is clearly a Netlify
// build of another branch, so test data can't reach production by accident.
// BRANCH is set by Netlify. TRIP_DATA=real|test overrides everything.
const { DefinePlugin } = require("webpack");

const PRODUCTION_BRANCH = "main";

function getBuildTripData({ BRANCH } = process.env) {
  return BRANCH && BRANCH !== PRODUCTION_BRANCH ? "test" : "real";
}

function tripDataPlugin(defaultValue) {
  const value = process.env.TRIP_DATA || defaultValue;
  if (value !== "real" && value !== "test") {
    throw new Error(`TRIP_DATA must be "real" or "test", got "${value}".`);
  }
  return new DefinePlugin({
    "process.env.TRIP_DATA": JSON.stringify(value),
  });
}

module.exports = { getBuildTripData, tripDataPlugin };
