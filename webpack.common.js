const path = require("path");
const HtmlWebpackPlugin = require("html-webpack-plugin");

module.exports = {
  entry: {
    main: path.resolve(__dirname, "src/main.jsx"),
  },
  output: {
    filename: "[name][contenthash].js",
    path: path.resolve(__dirname, "dist"),
    publicPath: "/",
    clean: true,
    assetModuleFilename: "[name][ext]",
  },
  module: {
    rules: [
      {
        test: /\.(js|jsx)$/,
        exclude: /node_modules/,
        use: {
          loader: "babel-loader",
          options: {
            presets: ["@babel/preset-env", "@babel/preset-react"],
          },
        },
      },
      {
        test: /\.(png|svg|jpg|jpeg|gif)$/i,
        type: "asset/inline",
      },
      // Textures and large images ship as separate files instead of base64
      // inside the JS bundle.
      {
        test: /\.webp$/i,
        type: "asset/resource",
      },
      {
        test: /\.(mp4|webm|mov)$/i,
        type: "asset/resource",
      },
      // Tailwind va en .css plano: v4 no se lleva bien con Sass, así que cada
      // tipo de archivo tiene su propia cadena de loaders.
      // Solo el CSS propio pasa por PostCSS; el de librerías (aos.css) va directo.
      {
        test: /\.css$/,
        include: path.resolve(__dirname, "node_modules"),
        use: ["style-loader", "css-loader"],
      },
      {
        test: /\.css$/,
        include: path.resolve(__dirname, "src"),
        use: [
          "style-loader",
          { loader: "css-loader", options: { importLoaders: 1 } },
          "postcss-loader",
        ],
      },
      {
        test: /\.scss$/,
        use: ["style-loader", "css-loader", "sass-loader"],
      },
    ],
  },
  plugins: [
    new HtmlWebpackPlugin({
      title: "Pepeligroso's Portfolio",
      filename: "index.html",
      template: "./index.html",
      favicon: "./public/favicon.ico",
    }),
  ],
};
