const { merge } = require("webpack-merge");
const common = require("./webpack.common.js");
const { tripDataPlugin } = require("./tripData.js");

module.exports = merge(common, {
  mode: "development",
  devtool: "inline-source-map",
  plugins: [tripDataPlugin("test")],
  devServer: {
    static: "./dist",
    port: 3000,
    open: true,
    hot: true,
    compress: true,
    historyApiFallback: true,
  },
});
