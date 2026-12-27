//@ts-check
'use strict';

const path = require('node:path');

/** @typedef {import('webpack').Configuration} WebpackConfig **/

/** @type WebpackConfig */
const extensionConfig = {
  target: 'node',
  mode: 'none',
  entry: {
    // VS Code 拡張本体
    extension: './src/extension.ts',
    // agent 拡張が spawn する常駐ワーカー。node:sqlite を import するのはこのバンドルのみ。
    'agent-status-worker': './src/worker/agentStatusWorkerEntry.ts',
    airspace: './src/airspace/airspaceEntry.ts',
    // ~/.claude/scripts/memory-hook.cjs として配置する、記憶層のフック。
    'memory-hook': './src/memory/memoryHookEntry.ts',
  },
  output: {
    path: path.resolve(__dirname, 'dist'),
    filename: '[name].js',
    libraryTarget: 'commonjs2',
  },
  externals: {
    vscode: 'commonjs vscode',
  },
  resolve: {
    extensions: ['.ts', '.js'],
  },
  module: {
    rules: [
      {
        test: /\.ts$/,
        exclude: /node_modules[\\/](?!@anytime-markdown[\\/]agent-core)/,
        use: [
          {
            loader: 'ts-loader',
            options: {
              configFile: path.resolve(__dirname, 'tsconfig.json'),
              allowTsInNodeModules: true,
              transpileOnly: true,
            },
          },
        ],
      },
    ],
  },
  devtool: 'nosources-source-map',
};

// vscode:uninstall が VS Code の外の node で実行するスクリプト。vscode モジュールが無いので別の設定にする。
// この依存グラフでは、vscode を読み込まない vscode-common の公開入口 ./atomic-write だけを使う。
// 入口 . を import すると、externals が空なので webpack が vscode を解決できず、ビルドが失敗する。
/** @type WebpackConfig */
const uninstallConfig = {
  ...extensionConfig,
  entry: { uninstall: './src/uninstall/uninstallEntry.ts' },
  externals: {},
};

module.exports = [extensionConfig, uninstallConfig];
