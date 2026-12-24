// Stops for /around-the-world: "real" (worldTrip.js) or "test" (worldTripTest.js).
// Builds use real, except on Netlify branches (BRANCH) other than main.
const { DefinePlugin } = require("webpack");

const PRODUCTION_BRANCH = "main";

function getBuildTripData() {
  const { BRANCH } = process.env;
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
