if (!("finalizeConstruction" in ViewPU.prototype)) {
    Reflect.set(ViewPU.prototype, "finalizeConstruction", () => { });
}
interface PetLottie_Params {
    petPath?: string;
    petSize?: number;
    frameTick?: number;
    seekTick?: number;
    playing?: boolean;
    speed?: number;
    restartTick?: number;
    frame?: number;
    totalFrames?: number;
    frameRate?: number;
    settings?: RenderingContextSettings;
    ctx?: CanvasRenderingContext2D;
    context?: common.UIAbilityContext;
    item?: AnimationItem | null;
    animateName?: string;
    loadedPath?: string;
    canvasReady?: boolean;
    released?: boolean;
    onFrame?: ((event: BMEnterFrameEvent) => void) | null;
    lastUiMs?: number;
    pendingSeek?: number;
}
import type common from "@ohos:app.ability.common";
import lottie from "@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/modules/full";
import type { AnimationItem, BMEnterFrameEvent } from "@package:pkg_modules/.ohpm/@ohos+lottie@2.0.38/pkg_modules/@ohos/lottie/src/main/js/modules/full";
/** 默认画布边长（vp） */
const DEFAULT_SIZE: number = 220;
/** 帧号文本刷新间隔：逐帧改 @State 会导致每帧重绘，200ms 足够看 */
const UI_FRAME_REFRESH_MS: number = 200;
export class PetLottie extends ViewPU {
    constructor(parent, params, __localStorage, elmtId = -1, paramsLambda = undefined, extraInfo) {
        super(parent, __localStorage, elmtId, extraInfo);
        if (typeof paramsLambda === "function") {
            this.paramsGenerator_ = paramsLambda;
        }
        this.__petPath = new SynchedPropertySimpleOneWayPU(params.petPath, this, "petPath");
        this.__petSize = new SynchedPropertySimpleOneWayPU(params.petSize, this, "petSize");
        this.__frameTick = new SynchedPropertySimpleOneWayPU(params.frameTick, this, "frameTick");
        this.__seekTick = new SynchedPropertySimpleOneWayPU(params.seekTick, this, "seekTick");
        this.__playing = new SynchedPropertySimpleOneWayPU(params.playing, this, "playing");
        this.__speed = new SynchedPropertySimpleOneWayPU(params.speed, this, "speed");
        this.__restartTick = new SynchedPropertySimpleOneWayPU(params.restartTick, this, "restartTick");
        this.__frame = new ObservedPropertySimplePU(this.frameTick, this, "frame");
        this.__totalFrames = new ObservedPropertySimplePU(0, this, "totalFrames");
        this.__frameRate = new ObservedPropertySimplePU(0, this, "frameRate");
        this.settings = new RenderingContextSettings(true);
        this.ctx = new CanvasRenderingContext2D(this.settings);
        this.context = this.getUIContext().getHostContext() as common.UIAbilityContext;
        this.item = null;
        this.animateName = '';
        this.loadedPath = '';
        this.canvasReady = false;
        this.released = false;
        this.onFrame = null;
        this.lastUiMs = 0;
        this.pendingSeek = -1;
        this.setInitiallyProvidedValue(params);
        this.declareWatch("petPath", this.onPathChange);
        this.declareWatch("seekTick", this.onSeekChange);
        this.declareWatch("playing", this.onPlayingChange);
        this.declareWatch("speed", this.onSpeedChange);
        this.declareWatch("restartTick", this.onRestartChange);
        this.finalizeConstruction();
    }
    setInitiallyProvidedValue(params: PetLottie_Params) {
        if (params.petPath === undefined) {
            this.__petPath.set('CuteTiger.json');
        }
        if (params.petSize === undefined) {
            this.__petSize.set(DEFAULT_SIZE);
        }
        if (params.frameTick === undefined) {
            this.__frameTick.set(50);
        }
        if (params.seekTick === undefined) {
            this.__seekTick.set(0);
        }
        if (params.playing === undefined) {
            this.__playing.set(true);
        }
        if (params.speed === undefined) {
            this.__speed.set(1);
        }
        if (params.restartTick === undefined) {
            this.__restartTick.set(0);
        }
        if (params.frame !== undefined) {
            this.frame = params.frame;
        }
        if (params.totalFrames !== undefined) {
            this.totalFrames = params.totalFrames;
        }
        if (params.frameRate !== undefined) {
            this.frameRate = params.frameRate;
        }
        if (params.settings !== undefined) {
            this.settings = params.settings;
        }
        if (params.ctx !== undefined) {
            this.ctx = params.ctx;
        }
        if (params.context !== undefined) {
            this.context = params.context;
        }
        if (params.item !== undefined) {
            this.item = params.item;
        }
        if (params.animateName !== undefined) {
            this.animateName = params.animateName;
        }
        if (params.loadedPath !== undefined) {
            this.loadedPath = params.loadedPath;
        }
        if (params.canvasReady !== undefined) {
            this.canvasReady = params.canvasReady;
        }
        if (params.released !== undefined) {
            this.released = params.released;
        }
        if (params.onFrame !== undefined) {
            this.onFrame = params.onFrame;
        }
        if (params.lastUiMs !== undefined) {
            this.lastUiMs = params.lastUiMs;
        }
        if (params.pendingSeek !== undefined) {
            this.pendingSeek = params.pendingSeek;
        }
    }
    updateStateVars(params: PetLottie_Params) {
        this.__petPath.reset(params.petPath);
        this.__petSize.reset(params.petSize);
        this.__frameTick.reset(params.frameTick);
        this.__seekTick.reset(params.seekTick);
        this.__playing.reset(params.playing);
        this.__speed.reset(params.speed);
        this.__restartTick.reset(params.restartTick);
    }
    purgeVariableDependenciesOnElmtId(rmElmtId) {
        this.__petPath.purgeDependencyOnElmtId(rmElmtId);
        this.__petSize.purgeDependencyOnElmtId(rmElmtId);
        this.__frameTick.purgeDependencyOnElmtId(rmElmtId);
        this.__seekTick.purgeDependencyOnElmtId(rmElmtId);
        this.__playing.purgeDependencyOnElmtId(rmElmtId);
        this.__speed.purgeDependencyOnElmtId(rmElmtId);
        this.__restartTick.purgeDependencyOnElmtId(rmElmtId);
        this.__frame.purgeDependencyOnElmtId(rmElmtId);
        this.__totalFrames.purgeDependencyOnElmtId(rmElmtId);
        this.__frameRate.purgeDependencyOnElmtId(rmElmtId);
    }
    aboutToBeDeleted() {
        this.__petPath.aboutToBeDeleted();
        this.__petSize.aboutToBeDeleted();
        this.__frameTick.aboutToBeDeleted();
        this.__seekTick.aboutToBeDeleted();
        this.__playing.aboutToBeDeleted();
        this.__speed.aboutToBeDeleted();
        this.__restartTick.aboutToBeDeleted();
        this.__frame.aboutToBeDeleted();
        this.__totalFrames.aboutToBeDeleted();
        this.__frameRate.aboutToBeDeleted();
        SubscriberManager.Get().delete(this.id__());
        this.aboutToBeDeletedInternal();
    }
    /** 要播放的 json 文件名（rawfile 下），值变化时重新加载 */
    private __petPath: SynchedPropertySimpleOneWayPU<string>;
    get petPath() {
        return this.__petPath.get();
    }
    set petPath(newValue: string) {
        this.__petPath.set(newValue);
    }
    /** 画布边长 */
    private __petSize: SynchedPropertySimpleOneWayPU<number>;
    get petSize() {
        return this.__petSize.get();
    }
    set petSize(newValue: number) {
        this.__petSize.set(newValue);
    }
    /** 跳帧的目标帧号：只是个参数，赋同样的值不会触发任何动作 */
    private __frameTick: SynchedPropertySimpleOneWayPU<number>;
    get frameTick() {
        return this.__frameTick.get();
    }
    set frameTick(newValue: number) {
        this.__frameTick.set(newValue);
    }
    /** 跳帧触发器：父组件 +1，就跳到 frameTick 那一帧（同一个帧号可以反复跳） */
    private __seekTick: SynchedPropertySimpleOneWayPU<number>;
    get seekTick() {
        return this.__seekTick.get();
    }
    set seekTick(newValue: number) {
        this.__seekTick.set(newValue);
    }
    /** 播放 / 暂停 */
    private __playing: SynchedPropertySimpleOneWayPU<boolean>;
    get playing() {
        return this.__playing.get();
    }
    set playing(newValue: boolean) {
        this.__playing.set(newValue);
    }
    /** 倍速，1 = 原速 */
    private __speed: SynchedPropertySimpleOneWayPU<number>;
    get speed() {
        return this.__speed.get();
    }
    set speed(newValue: number) {
        this.__speed.set(newValue);
    }
    /** 重播触发器：父组件 +1 就从头播 */
    private __restartTick: SynchedPropertySimpleOneWayPU<number>;
    get restartTick() {
        return this.__restartTick.get();
    }
    set restartTick(newValue: number) {
        this.__restartTick.set(newValue);
    }
    // ---------- 给界面显示的帧信息（不影响播放逻辑） ----------
    private __frame: ObservedPropertySimplePU<number>;
    get frame() {
        return this.__frame.get();
    }
    set frame(newValue: number) {
        this.__frame.set(newValue);
    }
    private __totalFrames: ObservedPropertySimplePU<number>;
    get totalFrames() {
        return this.__totalFrames.get();
    }
    set totalFrames(newValue: number) {
        this.__totalFrames.set(newValue);
    }
    private __frameRate: ObservedPropertySimplePU<number>;
    get frameRate() {
        return this.__frameRate.get();
    }
    set frameRate(newValue: number) {
        this.__frameRate.set(newValue);
    }
    // ---------- 渲染与动画句柄 ----------
    /** true = 开启抗锯齿 */
    private settings: RenderingContextSettings;
    private ctx: CanvasRenderingContext2D;
    /** 读 rawfile 必需的应用上下文 */
    private context: common.UIAbilityContext;
    /** lottie 返回的动画句柄，null 表示还没加载 */
    private item: AnimationItem | null;
    /** 全局唯一动画名，lottie.destroy 靠它定位，重名会互相误杀 */
    private animateName: string;
    /** 当前已加载的文件名，用来判断 petPath 是真变了还是重复赋值 */
    private loadedPath: string;
    private canvasReady: boolean;
    private released: boolean;
    /** enterFrame 回调的引用，解绑时必须是同一个函数 */
    private onFrame: ((event: BMEnterFrameEvent) => void) | null;
    /** 上次刷新帧号文本的时间 */
    private lastUiMs: number;
    /** 待执行的跳帧目标，-1 表示没有；用于"还没加载完就点了跳帧"的情况 */
    private pendingSeek: number;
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
        }
        else {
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
        }
        else {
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
            container: this.ctx,
            renderer: 'canvas',
            loop: true,
            autoplay: false,
            name: this.animateName,
            contentMode: 'Contain',
            path: this.petPath,
            context: this.context,
            autoSkip: false // 不跳帧，动画顺序完整
        });
        // json 解析完成后才能安全调用 play / goToAndPlay
        this.item.addEventListener('DOMLoaded', (_args: Object): void => {
            // 异步回调必须重新校验：组件可能已销毁，或用户已经切到别的动画
            if (this.released || this.item === null || this.loadedPath !== this.petPath) {
                return;
            }
            this.item.setSubframe(true); // 允许小数帧，定位更精确
            this.item.setSpeed(this.speed);
            this.totalFrames = this.item.totalFrames;
            this.frameRate = this.item.frameRate;
            this.bindFrameListener();
            const pending: number = this.pendingSeek;
            if (pending >= 0) {
                // 加载期间用户已经点过跳帧，这里补上（此时 totalFrames 才有值）
                this.seekTo(this.clampFrame(pending));
            }
            else if (this.playing) {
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
    initialRender() {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create({ space: 4 });
            Column.justifyContent(FlexAlign.Center);
            Column.alignItems(HorizontalAlign.Center);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Canvas.create(this.ctx);
            Canvas.width(this.petSize);
            Canvas.height(this.petSize);
            Canvas.backgroundColor(Color.Transparent);
            Canvas.hitTestBehavior(HitTestMode.None);
            Canvas.onReady((): void => {
                // onReady 之后画布才有正确尺寸，才能加载动画
                this.ctx.imageSmoothingEnabled = true;
                this.ctx.imageSmoothingQuality = 'medium';
                this.canvasReady = true;
                if (this.item !== null) {
                    this.item.resize(); // 尺寸变化后重设
                }
                else {
                    this.load();
                }
            });
        }, Canvas);
        Canvas.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // 调试信息：能直观看到动画是否真的在跑
            Text.create(`帧 ${this.frame} / ${this.totalFrames}`);
            // 调试信息：能直观看到动画是否真的在跑
            Text.fontSize(11);
            // 调试信息：能直观看到动画是否真的在跑
            Text.fontColor('#999999');
        }, Text);
        // 调试信息：能直观看到动画是否真的在跑
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(`${this.frameRate} fps · ${this.speed}x`);
            Text.fontSize(11);
            Text.fontColor('#999999');
        }, Text);
        Text.pop();
        Column.pop();
    }
    rerender() {
        this.updateDirtyElements();
    }
}
