/**
 * ============================================================================
 * Lottie 动画组件（本工程的核心，只有这一份动画逻辑）
 * ============================================================================
 * 只有三步：
 *   ① Canvas.onReady      → 画布可用
 *   ② lottie.loadAnimation→ 加载 rawfile 里的 json
 *   ③ DOMLoaded           → 设置倍速 / 绑定逐帧回调 / play()
 *
 * 父组件通过 @Prop 控制它：
 *   petPath      要播哪个 json
 *   playing      播 / 停
 *   speed        倍速
 *   restartTick  每 +1 从头重播一次
 *   frameTick    跳帧的目标帧号（只是"参数"，本身不产生动作）
 *   seekTick     跳帧触发器，每 +1 就跳到 frameTick 那一帧
 *
 * 注意：所有 @Prop 变化都会触发对应 @Watch，
 *       ArkTS 是声明式的，不需要父组件去"命令"子组件。
 */
import { common } from '@kit.AbilityKit';
import lottie, { AnimationItem, BMEnterFrameEvent } from '@ohos/lottie';

/** 默认画布边长（vp） */
const DEFAULT_SIZE: number = 220;
/** 帧号文本刷新间隔：逐帧改 @State 会导致每帧重绘，200ms 足够看 */
const UI_FRAME_REFRESH_MS: number = 200;

@Component
export struct PetLottie {
  /** 要播放的 json 文件名（rawfile 下），值变化时重新加载 */
  @Prop @Watch('onPathChange') petPath: string = 'CuteTiger.json';
  /** 画布边长 */
  @Prop petSize: number = DEFAULT_SIZE;
  /** 跳帧的目标帧号：只是个参数，赋同样的值不会触发任何动作 */
  @Prop frameTick: number = 50;
  /** 跳帧触发器：父组件 +1，就跳到 frameTick 那一帧（同一个帧号可以反复跳） */
  @Prop @Watch('onSeekChange') seekTick: number = 0;
  /** 播放 / 暂停 */
  @Prop @Watch('onPlayingChange') playing: boolean = true;
  /** 倍速，1 = 原速 */
  @Prop @Watch('onSpeedChange') speed: number = 1;
  /** 重播触发器：父组件 +1 就从头播 */
  @Prop @Watch('onRestartChange') restartTick: number = 0;

  // ---------- 给界面显示的帧信息（不影响播放逻辑） ----------
  @State private frame: number = this.frameTick;
  @State private totalFrames: number = 0;
  @State private frameRate: number = 0;

  // ---------- 渲染与动画句柄 ----------
  /** true = 开启抗锯齿 */
  private settings: RenderingContextSettings = new RenderingContextSettings(true);
  private ctx: CanvasRenderingContext2D = new CanvasRenderingContext2D(this.settings);
  /** 读 rawfile 必需的应用上下文 */
  private context: common.UIAbilityContext = this.getUIContext().getHostContext() as common.UIAbilityContext;
  /** lottie 返回的动画句柄，null 表示还没加载 */
  private item: AnimationItem | null = null;
  /** 全局唯一动画名，lottie.destroy 靠它定位，重名会互相误杀 */
  private animateName: string = '';
  /** 当前已加载的文件名，用来判断 petPath 是真变了还是重复赋值 */
  private loadedPath: string = '';
  private canvasReady: boolean = false;
  private released: boolean = false;
  /** enterFrame 回调的引用，解绑时必须是同一个函数 */
  private onFrame: ((event: BMEnterFrameEvent) => void) | null = null;
  /** 上次刷新帧号文本的时间 */
  private lastUiMs: number = 0;
  /** 待执行的跳帧目标，-1 表示没有；用于"还没加载完就点了跳帧"的情况 */
  private pendingSeek: number = -1;

  aboutToAppear(): void {
    this.released = false;
    this.refreshName();
  }

  aboutToDisappear(): void {
    // 页面退出必须销毁，否则回调还在跑、Canvas 纹理不释放
    this.released = true;
    this.teardown();
    this.animateName = '';
    this.canvasReady = false;
  }

  // ==========================================================================
  // @Watch 回调：外部状态变化 → 动画跟着变
  // ==========================================================================

  /** 换动画文件：销毁旧的，加载新的 */
  private onPathChange(): void {
    if (this.released) {
      return;
    }
    if (this.petPath === this.loadedPath && this.item !== null) {
      return;
    }
    this.load();
  }

  private onPlayingChange(): void {
    if (this.item === null) {
      // 还没加载（比如画布没准备好）就先记下状态，加载时会按 playing 决定是否播
      if (this.playing && this.canvasReady && !this.released) {
        this.load();
      }
      return;
    }
    if (this.playing) {
      this.item.play();
    } else {
      this.item.pause();
    }
  }

  private onSpeedChange(): void {
    if (this.item !== null && this.speed > 0) {
      this.item.setSpeed(this.speed);
    }
  }

  private onRestartChange(): void {
    // goToAndPlay(帧号, true)：跳到第 0 帧并开始播放
    if (this.item !== null) {
      this.item.goToAndPlay(0, true);
    }
  }

  /** 父组件点了"跳到第 N 帧" */
  private onSeekChange(): void {
    this.seekTo(this.clampFrame(this.frameTick));
  }

  /**
   * 把帧号收进合法范围 [0, totalFrames - 1]。
   * 超过总帧数不会崩，但会停在最后一帧，所以先夹紧。
   */
  private clampFrame(frame: number): number {
    const int: number = Math.floor(frame);
    if (this.totalFrames <= 0) {
      return Math.max(0, int);
    }
    const max: number = Math.max(0, Math.floor(this.totalFrames) - 1);
    return Math.min(max, Math.max(0, int));
  }

  /**
   * 跳到指定帧。
   * goToAndStop / goToAndPlay 的第二个参数 isFrame：
   *   true  → 第一个参数当"帧号"用（我们要的就是这个）
   *   false → 当"毫秒数"用
   * 播放中继续播，暂停中停在该帧；帧号文本手动同步（暂停时 enterFrame 不回调）。
   */
  private seekTo(frame: number): void {
    if (this.item === null || this.totalFrames <= 0) {
      // 动画还没解析完（totalFrames 为 0 时 goToAndStop 无效），先记下来，DOMLoaded 里再补跳
      this.pendingSeek = frame;
      this.frame = frame;
      return;
    }
    this.pendingSeek = -1;
    if (this.playing) {
      this.item.goToAndPlay(frame, true);
    } else {
      this.item.goToAndStop(frame, true);
    }
    this.frame = frame;
    this.lastUiMs = Date.now();
  }

  // ==========================================================================
  // 加载 / 销毁
  // ==========================================================================

  /** 每次加载都换一个新的唯一名字，避免和别的实例冲突 */
  private refreshName(): void {
    const safe: string = this.petPath.replace(/[^a-zA-Z0-9_]/g, '_');
    this.animateName = `pet_${safe}_${Date.now()}`;
  }

  /**
   * 加载动画。三个必要条件：
   *   1. 组件没销毁
   *   2. Canvas 已 onReady（否则没有绘制目标）
   *   3. petPath 非空
   */
  private load(): void {
    if (this.released || !this.canvasReady || this.petPath.length === 0) {
      return;
    }
    this.teardown();
    this.released = false;
    this.refreshName();

    this.loadedPath = this.petPath;
    this.item = lottie.loadAnimation({
      container: this.ctx,        // 画到哪个画布
      renderer: 'canvas',         // 手表统一用 canvas 渲染
      loop: true,                 // 循环播放
      autoplay: false,            // 先不自动播，等 DOMLoaded 里统一处理
      name: this.animateName,     // 全局唯一名
      contentMode: 'Contain',     // 等比缩放并完整显示（Cover 会裁切）
      path: this.petPath,         // 只写 rawfile 文件名
      context: this.context,      // 读 rawfile 必需
      autoSkip: false             // 不跳帧，动画顺序完整
    });

    // json 解析完成后才能安全调用 play / goToAndPlay
    this.item.addEventListener('DOMLoaded', (_args: Object): void => {
      // 异步回调必须重新校验：组件可能已销毁，或用户已经切到别的动画
      if (this.released || this.item === null || this.loadedPath !== this.petPath) {
        return;
      }
      this.item.setSubframe(true);       // 允许小数帧，定位更精确
      this.item.setSpeed(this.speed);
      this.totalFrames = this.item.totalFrames;
      this.frameRate = this.item.frameRate;
      this.bindFrameListener();
      const pending: number = this.pendingSeek;
      if (pending >= 0) {
        // 加载期间用户已经点过跳帧，这里补上（此时 totalFrames 才有值）
        this.seekTo(this.clampFrame(pending));
      } else if (this.playing) {
        this.item.play();
      }
    });
  }

  /** 绑定逐帧回调：拿到当前播放到第几帧 */
  private bindFrameListener(): void {
    if (this.item === null) {
      return;
    }
    if (this.onFrame !== null) {
      this.item.removeEventListener('enterFrame', this.onFrame);
    }
    this.onFrame = (event: BMEnterFrameEvent): void => {
      // 每帧都改 @State 会触发整页重绘，这里限制到 200ms 一次
      const now: number = Date.now();
      if (now - this.lastUiMs < UI_FRAME_REFRESH_MS) {
        return;
      }
      this.lastUiMs = now;
      this.frame = Math.floor(event.currentTime);
    };
    this.item.addEventListener('enterFrame', this.onFrame);
  }

  /** 只卸动画实例，不标记整个组件销毁（切换 json 时用） */
  private teardown(): void {
    if (this.item !== null) {
      if (this.onFrame !== null) {
        this.item.removeEventListener('enterFrame', this.onFrame);
        this.onFrame = null;
      }
      this.item.removeEventListener('DOMLoaded');
      this.item = null;
    }
    if (this.animateName.length > 0) {
      lottie.destroy(this.animateName);
    }
    this.loadedPath = '';
    this.frame = 0;
    this.totalFrames = 0;
    this.frameRate = 0;
  }

  // ==========================================================================
  // UI
  // ==========================================================================

  build() {
    Column({ space: 4 }) {
      Canvas(this.ctx)
        .width(this.petSize)
        .height(this.petSize)
        .backgroundColor(Color.Transparent)
        // 画布不参与点击，避免挡住父组件按钮/手势
        .hitTestBehavior(HitTestMode.None)
        .onReady((): void => {
          // onReady 之后画布才有正确尺寸，才能加载动画
          this.ctx.imageSmoothingEnabled = true;
          this.ctx.imageSmoothingQuality = 'medium';
          this.canvasReady = true;
          if (this.item !== null) {
            this.item.resize();   // 尺寸变化后重设
          } else {
            this.load();
          }
        })

      // 调试信息：能直观看到动画是否真的在跑
      Text(`帧 ${this.frame} / ${this.totalFrames}`)
        .fontSize(11)
        .fontColor('#999999')

      Text(`${this.frameRate} fps · ${this.speed}x`)
        .fontSize(11)
        .fontColor('#999999')
    }
    .justifyContent(FlexAlign.Center)
    .alignItems(HorizontalAlign.Center)
  }
}
