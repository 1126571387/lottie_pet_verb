/**
 * ============================================================================
 * Lottie 表宠动画实验室（原 pages/Index 的内容，原样搬到这里）
 * ============================================================================
 * 为什么抽成组件：
 *   pages/HomeSwiper 要把「动画页」和「震动测试页」放在同一个 Swiper 里左右滑动，
 *   而 @Entry 页面不能被别的页面当子组件引用，所以把内容抽成普通 @Component。
 *
 * 组件自己不做任何动画，只负责三件事：
 *   1. 选择要播哪个 json（上一只 / 下一只）
 *   2. 控制播放状态（播放 / 暂停 / 倍速 / 重播 / 跳帧）
 *   3. 把参数通过 @Prop 传给 PetLottie 组件
 *
 * 想加新动画：只需要改 common/PetAnimConfig.ets 里的数组，这里不用动。
 */
import { PetLottie } from '../component/PetLottie';
import { PET_ANIM_LIST, animPathAt, animTitleAt, nextIndex, prevIndex } from '../common/PetAnimConfig';

@Component
export struct PetAnimLab {
  /** 当前页是否可见：滑到其它页签时暂停 Lottie，避免后台耗电/干扰并发测试 */
  @Prop active: boolean = true;
  /** 当前是第几只动画 */
  @State private index: number = 0;
  /** 是否正在播放 */
  @State private playing: boolean = true;
  /** 当前倍速 */
  @State private speed: number = 1;
  /** 重播触发器，每次 +1 子组件就从头播 */
  @State private restartTick: number = 0;
  /** 跳帧的目标帧号：想跳第几帧就改这个数，0 是开头 */
  @State private frameTick: number = 50;
  /** 跳帧触发器：每次 +1 子组件就跳一次，所以同一个帧号可以反复跳 */
  @State private seekTick: number = 0;

  build() {
    Scroll() {
      Column({ space: 10 }) {
        // 核心组件：只传参，动画逻辑全在 PetLottie 内部
        PetLottie({
          petPath: animPathAt(this.index),
          petSize: 220,
          playing: this.playing && this.active,
          speed: this.speed,
          restartTick: this.restartTick,
          frameTick: this.frameTick,
          seekTick: this.seekTick
        })

        // ---------- 切换动画 ----------
        Row({ space: 8 }) {
          Button('上一只')
            .layoutWeight(1)
            .height(36)
            .fontSize(13)
            .onClick((): void => {
              this.index = prevIndex(this.index);
            })

          Button(this.playing ? '暂停' : '播放')
            .layoutWeight(1)
            .height(36)
            .fontSize(13)
            .backgroundColor(this.playing ? '#0A59F7' : '#E5E5E5')
            .fontColor(this.playing ? Color.White : Color.Black)
            .onClick((): void => {
              this.playing = !this.playing;
            })

          Button('下一只')
            .layoutWeight(1)
            .height(36)
            .fontSize(13)
            .onClick((): void => {
              this.index = nextIndex(this.index);
            })
        }
        .width('100%')

        // ---------- 倍速 ----------
        Row({ space: 8 }) {
          Button('0.5x')
            .layoutWeight(1)
            .height(32)
            .fontSize(12)
            .backgroundColor(this.speed === 0.5 ? '#0A59F7' : '#F0F0F0')
            .fontColor(this.speed === 0.5 ? Color.White : Color.Black)
            .onClick((): void => {
              this.speed = 0.5;
            })

          Button('1x')
            .layoutWeight(1)
            .height(32)
            .fontSize(12)
            .backgroundColor(this.speed === 1 ? '#0A59F7' : '#F0F0F0')
            .fontColor(this.speed === 1 ? Color.White : Color.Black)
            .onClick((): void => {
              this.speed = 1;
            })

          Button('2x')
            .layoutWeight(1)
            .height(32)
            .fontSize(12)
            .backgroundColor(this.speed === 2 ? '#0A59F7' : '#F0F0F0')
            .fontColor(this.speed === 2 ? Color.White : Color.Black)
            .onClick((): void => {
              this.speed = 2;
            })
        }
        .width('100%')

        Button('从头重播')
          .width('100%')
          .height(34)
          .fontSize(13)
          .backgroundColor('#F0F0F0')
          .fontColor(Color.Black)
          .onClick((): void => {
            this.restartTick += 1;
          })

        // 想跳别的帧：把上面的 frameTick 改成目标帧号即可，这里不用动
        Button(`跳到第${this.frameTick}帧`)
          .width('100%')
          .height(34)
          .fontSize(13)
          .backgroundColor('#F0F0F0')
          .fontColor(Color.Black)
          .onClick((): void => {
            this.seekTick += 1;
          })
      }
      .width('100%')
      .padding(12)
      .justifyContent(FlexAlign.Center)
      .alignItems(HorizontalAlign.Center)
    }
    .width('100%')
    .height('100%')
    .backgroundColor(Color.White)
    .scrollBar(BarState.Off)
  }
}
