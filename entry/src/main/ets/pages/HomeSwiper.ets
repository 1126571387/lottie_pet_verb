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
 * 圆屏适配（重要）：
 *   手表是圆形屏幕（约 233vp 直径），顶部左右是弧线，可用宽度随 y 增大而变宽。
 *   页签如果贴着 y≈0 摆放，圆弧会把两端文字裁掉甚至全看不见；
 *   因此页签行整体下移到 y≈30vp（此处弦宽够放 4 个胶囊页签），并保持紧凑字号。
 *
 * 顶部小字只是页签指示（也可以点，点一下等于滑过去）。
 */
import { AlarmProbe } from '../component/AlarmProbe';
import { PetAnimLab } from '../component/PetAnimLab';
import { PetPurrLab } from '../component/PetPurrLab';
import { VibrationProbe } from '../component/VibrationProbe';

@Entry
@Component
struct HomeSwiper {
  private controller: SwiperController = new SwiperController();
  /** 当前页：0 = 动画，1 = 震动，2 = 呼噜，3 = 闹钟 */
  @State private current: number = 0;

  build() {
    Column() {
      // ---------- 页签：紧凑胶囊，整行居中，位于圆屏弧线内的安全弦宽区 ----------
      Row({ space: 2 }) {
        Text('动画')
          .fontSize(10)
          .fontWeight(this.current === 0 ? FontWeight.Medium : FontWeight.Regular)
          .fontColor(this.current === 0 ? '#0A59F7' : '#888888')
          .textAlign(TextAlign.Center)
          .height(24)
          .padding({ left: 6, right: 6 })
          .borderRadius(12)
          .backgroundColor(this.current === 0 ? '#E8F0FE' : Color.Transparent)
          .onClick((): void => {
            this.controller.changeIndex(0);
          })

        Text('震动')
          .fontSize(10)
          .fontWeight(this.current === 1 ? FontWeight.Medium : FontWeight.Regular)
          .fontColor(this.current === 1 ? '#0A59F7' : '#888888')
          .textAlign(TextAlign.Center)
          .height(24)
          .padding({ left: 6, right: 6 })
          .borderRadius(12)
          .backgroundColor(this.current === 1 ? '#E8F0FE' : Color.Transparent)
          .onClick((): void => {
            this.controller.changeIndex(1);
          })

        Text('呼噜')
          .fontSize(10)
          .fontWeight(this.current === 2 ? FontWeight.Medium : FontWeight.Regular)
          .fontColor(this.current === 2 ? '#0A59F7' : '#888888')
          .textAlign(TextAlign.Center)
          .height(24)
          .padding({ left: 6, right: 6 })
          .borderRadius(12)
          .backgroundColor(this.current === 2 ? '#E8F0FE' : Color.Transparent)
          .onClick((): void => {
            this.controller.changeIndex(2);
          })

        Text('闹钟')
          .fontSize(10)
          .fontWeight(this.current === 3 ? FontWeight.Medium : FontWeight.Regular)
          .fontColor(this.current === 3 ? '#0A59F7' : '#888888')
          .textAlign(TextAlign.Center)
          .height(24)
          .padding({ left: 6, right: 6 })
          .borderRadius(12)
          .backgroundColor(this.current === 3 ? '#E8F0FE' : Color.Transparent)
          .onClick((): void => {
            this.controller.changeIndex(3);
          })
      }
      .width('100%')
      .justifyContent(FlexAlign.Center)
      .padding({ top: 2, bottom: 2 })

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
      // 底部避开圆屏下方弧线
      .padding({ bottom: 8 })
    }
    .width('100%')
    .height('100%')
    .backgroundColor(Color.White)
    // 圆屏顶部留白：避开圆形屏幕上方弧线；页签下移到弦宽足够的位置
    .padding({ top: 30 })
  }
}
