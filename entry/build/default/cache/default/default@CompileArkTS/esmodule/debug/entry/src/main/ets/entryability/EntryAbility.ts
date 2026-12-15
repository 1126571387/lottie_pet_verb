import type AbilityConstant from "@ohos:app.ability.AbilityConstant";
import UIAbility from "@ohos:app.ability.UIAbility";
import type Want from "@ohos:app.ability.Want";
import hilog from "@ohos:hilog";
import type window from "@ohos:window";
import type { BusinessError } from "@ohos:base";
const DOMAIN: number = 0x0000;
const TAG: string = 'EntryAbility';
/**
 * 应用入口 Ability（Stage 模型）。
 * 这里只做一件事：把 pages/HomeSwiper 加载到窗口里，没有任何网络/权限逻辑。
 */
export default class EntryAbility extends UIAbility {
    onCreate(_want: Want, _launchParam: AbilityConstant.LaunchParam): void {
        hilog.info(DOMAIN, TAG, 'onCreate');
    }
    onWindowStageCreate(windowStage: window.WindowStage): void {
        // 'pages/HomeSwiper' 必须与 resources/base/profile/main_pages.json 中登记的一致
        windowStage.loadContent('pages/HomeSwiper', (err: BusinessError): void => {
            if (err.code) {
                hilog.error(DOMAIN, TAG, 'loadContent failed: %{public}s', JSON.stringify(err));
                return;
            }
            hilog.info(DOMAIN, TAG, 'loadContent ok');
        });
    }
    onWindowStageDestroy(): void {
        hilog.info(DOMAIN, TAG, 'onWindowStageDestroy');
    }
    onDestroy(): void {
        hilog.info(DOMAIN, TAG, 'onDestroy');
    }
}
