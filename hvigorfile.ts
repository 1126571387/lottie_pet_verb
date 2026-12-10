import { appTasks } from '@ohos/hvigor-ohos-plugin';

/**
 * 工程级构建脚本。
 * 这个精简工程没有用 HMRouter，所以 plugins 留空即可。
 */
export default {
  system: appTasks,
  plugins: []
}
