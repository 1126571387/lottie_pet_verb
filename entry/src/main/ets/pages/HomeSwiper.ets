/**
 * ============================================================================
 * 应用主容器：左右滑动切换「动画」「震动测试」「呼噜联动」「闹钟调研」四个页面
 * ============================================================================
 * 为什么要有这个页面：
 *   Swiper 只能在同一个页面内切换子组件，而 @Entry 页面不能当子组件引用，
 *   所以把各页的内容都做成普通 @Component：
 *     - PetAnimLab       原 pages/Index 的内容，界面和功能完全不变
 *     - VibrationProbe   震动测试（调研探针）
 *     - PetPurrLab       呼噜联动实践（睡猫动画 + 振动 + 声音，F8）
 *     - AlarmProbe       闹钟调研 M1（能力探测，见 闹钟.md）
 *
 * 圆屏适配：
 *   1. 根容器不再调用 expandSafeArea()，避免内容顶到圆弧/状态栏造成顶部页签被切掉；
 *   2. 页签使用紧凑胶囊样式，宽度收窄并留左右安全边距，避免圆屏上方弦宽不足时遮挡两端文字。
 *
 * 顶部小字只是页签指示（也可以点，点一下等于滑过去）。
 */
import { AlarmProbe } from '../component/AlarmProbe';
import { PetAnimLab } from '../component/PetAnimLab';
import { PetPurrLab } from '../component/PetPurrLab';
import { VibrationProbe } from '../component/VibrationProbe';

interface TabItem {
  label: string;
}

const TABS: TabItem[] = [
  { label: '动画' },
  { label: '震动' },
  { label: '呼噜' },
  { label: '闹钟' }
];

@Entry
@Component
struct HomeSwiper {
  private controller: SwiperController = new SwiperController();
  /** 当前页：0 = 动画，1 = 震动，2 = 呼噜，3 = 闹钟 */
  @State private current: number = 0;

  build() {
    Column() {
      // ---------- 页签（圆屏安全区：整体下移 + 紧凑胶囊 + 左右留白） ----------
      Row({ space: 2 }) {
        ForEach(TABS, (item: TabItem, index: number): void => {
          Text(item.label)
            .fontSize(10)
            .fontWeight(this.current === index ? FontWeight.Medium : FontWeight.Regular)
            .fontColor(this.current === index ? '#0A59F7' : '#888888')
            .textAlign(TextAlign.Center)
            .height(24)
            .padding({ left: 7, right: 7 })
            .borderRadius(12)
            .backgroundColor(this.current === index ? '#E8F0FE' : Color.Transparent)
            .onClick((): void => {
              this.controller.changeIndex(index);
            })
        })
      }
      .width('100%')
      .justifyContent(FlexAlign.Center)
      .padding({ top: 4, bottom: 2, left: 14, right: 14 })

      // ---------- 滑动区 ----------
      // Swiper 默认支持手势左右滑动；loop(false) 避免首页可以向左滑到震动页的循环错觉
      Swiper(this.controller) {
        // active：不可见的页面暂停 Lottie / 停止呼噜 / 停止 F9 长跑，避免后台动画、振动和声音污染测试
        PetAnimLab({ active: this.current === 0 })
        VibrationProbe({ active: this.current === 1 })
        PetPurrLab({ active: this.current === 2 })
        AlarmProbe({ active: this.current === 3 })
      }
      .loop(false)
      .indicator(false)
      .duration(200)
      .onChange((index: number): void => {
        this.current = index;
      })
      .layoutWeight(1)
      // 底部也避开圆屏弧线，滚动内容最后一项不被圆弧吃掉
      .padding({ bottom: 6 })
    }
    .width('100%')
    .height('100%')
    .backgroundColor(Color.White)
  }
}
