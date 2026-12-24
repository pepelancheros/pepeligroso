const { merge } = require("webpack-merge");
const common = require("./webpack.common.js");
const { getBuildTripData, tripDataPlugin } = require("./tripData.js");

module.exports = merge(common, {
  mode: "production",
  devtool: "source-map",
  plugins: [tripDataPlugin(getBuildTripData())],
});
