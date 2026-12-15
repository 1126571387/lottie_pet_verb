if (!("finalizeConstruction" in ViewPU.prototype)) {
    Reflect.set(ViewPU.prototype, "finalizeConstruction", () => { });
}
interface PetPurrLab_Params {
    active?: boolean;
    purring?: boolean;
    soundOn?: boolean;
    status?: string;
    note?: string;
    doneCycles?: number;
    totalCycles?: number;
    animRestartTick?: number;
    latencyMs?: number;
    label?: string;
    runId?: number;
    loopTimer?: number;
    snoreSamples?: Int16Array | null;
    audioRenderer?: audio.AudioRenderer | null;
    audioCallback?: ((data: ArrayBuffer) => audio.AudioDataCallbackResult) | null;
    audioPos?: number;
    audioToken?: number;
}
import audio from "@ohos:multimedia.audio";
import type { BusinessError } from "@ohos:base";
import vibrator from "@ohos:vibrator";
import { PetLottie } from "@bundle:com.example.lottiepetverb/entry/ets/component/PetLottie";
import { PURR_ANIM_SPEED, PURR_CAT_ANIM_PATH, PURR_EXHALE_MS, PURR_FREQUENCY, PURR_INHALE_MS, PURR_INTENSITY, PURR_LONG_SECONDS, PURR_PERIOD_MS, PURR_PULSE_MS, PURR_PULSE_PERIOD_MS, PURR_SHORT_CYCLES, purrCyclesForSeconds } from "@bundle:com.example.lottiepetverb/entry/ets/common/PurrConfig";
import { buildSnoreCycle } from "@bundle:com.example.lottiepetverb/entry/ets/common/SnoreSynth";
const TAG: string = 'PetPurrLab';
export class PetPurrLab extends ViewPU {
    constructor(parent, params, __localStorage, elmtId = -1, paramsLambda = undefined, extraInfo) {
        super(parent, __localStorage, elmtId, extraInfo);
        if (typeof paramsLambda === "function") {
            this.paramsGenerator_ = paramsLambda;
        }
        this.__active = new SynchedPropertySimpleOneWayPU(params.active, this, "active");
        this.__purring = new ObservedPropertySimplePU(false, this, "purring");
        this.__soundOn = new ObservedPropertySimplePU(true, this, "soundOn");
        this.__status = new ObservedPropertySimplePU('点猫咪或按钮开始呼噜', this, "status");
        this.__note = new ObservedPropertySimplePU('', this, "note");
        this.__doneCycles = new ObservedPropertySimplePU(0, this, "doneCycles");
        this.__totalCycles = new ObservedPropertySimplePU(0, this, "totalCycles");
        this.__animRestartTick = new ObservedPropertySimplePU(0, this, "animRestartTick");
        this.__latencyMs = new ObservedPropertySimplePU(-1, this, "latencyMs");
        this.__label = new ObservedPropertySimplePU('呼噜', this, "label");
        this.runId = 0;
        this.loopTimer = -1;
        this.snoreSamples = null;
        this.audioRenderer = null;
        this.audioCallback = null;
        this.audioPos = 0;
        this.audioToken = 0;
        this.setInitiallyProvidedValue(params);
        this.declareWatch("active", this.onActiveChange);
        this.finalizeConstruction();
    }
    setInitiallyProvidedValue(params: PetPurrLab_Params) {
        if (params.active === undefined) {
            this.__active.set(true);
        }
        if (params.purring !== undefined) {
            this.purring = params.purring;
        }
        if (params.soundOn !== undefined) {
            this.soundOn = params.soundOn;
        }
        if (params.status !== undefined) {
            this.status = params.status;
        }
        if (params.note !== undefined) {
            this.note = params.note;
        }
        if (params.doneCycles !== undefined) {
            this.doneCycles = params.doneCycles;
        }
        if (params.totalCycles !== undefined) {
            this.totalCycles = params.totalCycles;
        }
        if (params.animRestartTick !== undefined) {
            this.animRestartTick = params.animRestartTick;
        }
        if (params.latencyMs !== undefined) {
            this.latencyMs = params.latencyMs;
        }
        if (params.label !== undefined) {
            this.label = params.label;
        }
        if (params.runId !== undefined) {
            this.runId = params.runId;
        }
        if (params.loopTimer !== undefined) {
            this.loopTimer = params.loopTimer;
        }
        if (params.snoreSamples !== undefined) {
            this.snoreSamples = params.snoreSamples;
        }
        if (params.audioRenderer !== undefined) {
            this.audioRenderer = params.audioRenderer;
        }
        if (params.audioCallback !== undefined) {
            this.audioCallback = params.audioCallback;
        }
        if (params.audioPos !== undefined) {
            this.audioPos = params.audioPos;
        }
        if (params.audioToken !== undefined) {
            this.audioToken = params.audioToken;
        }
    }
    updateStateVars(params: PetPurrLab_Params) {
        this.__active.reset(params.active);
    }
    purgeVariableDependenciesOnElmtId(rmElmtId) {
        this.__active.purgeDependencyOnElmtId(rmElmtId);
        this.__purring.purgeDependencyOnElmtId(rmElmtId);
        this.__soundOn.purgeDependencyOnElmtId(rmElmtId);
        this.__status.purgeDependencyOnElmtId(rmElmtId);
        this.__note.purgeDependencyOnElmtId(rmElmtId);
        this.__doneCycles.purgeDependencyOnElmtId(rmElmtId);
        this.__totalCycles.purgeDependencyOnElmtId(rmElmtId);
        this.__animRestartTick.purgeDependencyOnElmtId(rmElmtId);
        this.__latencyMs.purgeDependencyOnElmtId(rmElmtId);
        this.__label.purgeDependencyOnElmtId(rmElmtId);
    }
    aboutToBeDeleted() {
        this.__active.aboutToBeDeleted();
        this.__purring.aboutToBeDeleted();
        this.__soundOn.aboutToBeDeleted();
        this.__status.aboutToBeDeleted();
        this.__note.aboutToBeDeleted();
        this.__doneCycles.aboutToBeDeleted();
        this.__totalCycles.aboutToBeDeleted();
        this.__animRestartTick.aboutToBeDeleted();
        this.__latencyMs.aboutToBeDeleted();
        this.__label.aboutToBeDeleted();
        SubscriberManager.Get().delete(this.id__());
        this.aboutToBeDeletedInternal();
    }
    /** 当前页是否可见（HomeSwiper 传入）；切走时自动停止呼噜，避免后台耗电 */
    private __active: SynchedPropertySimpleOneWayPU<boolean>;
    get active() {
        return this.__active.get();
    }
    set active(newValue: boolean) {
        this.__active.set(newValue);
    }
    /** 是否正在呼噜 */
    private __purring: ObservedPropertySimplePU<boolean>;
    get purring() {
        return this.__purring.get();
    }
    set purring(newValue: boolean) {
        this.__purring.set(newValue);
    }
    /** 声音开关（默认开；失败不影响振动与动画） */
    private __soundOn: ObservedPropertySimplePU<boolean>;
    get soundOn() {
        return this.__soundOn.get();
    }
    set soundOn(newValue: boolean) {
        this.__soundOn.set(newValue);
    }
    /** 顶部状态文案 */
    private __status: ObservedPropertySimplePU<string>;
    get status() {
        return this.__status.get();
    }
    set status(newValue: string) {
        this.__status.set(newValue);
    }
    /** 附加说明（延迟 / 声音失败原因等） */
    private __note: ObservedPropertySimplePU<string>;
    get note() {
        return this.__note.get();
    }
    set note(newValue: string) {
        this.__note.set(newValue);
    }
    /** 已播放周期 / 总周期 */
    private __doneCycles: ObservedPropertySimplePU<number>;
    get doneCycles() {
        return this.__doneCycles.get();
    }
    set doneCycles(newValue: number) {
        this.__doneCycles.set(newValue);
    }
    private __totalCycles: ObservedPropertySimplePU<number>;
    get totalCycles() {
        return this.__totalCycles.get();
    }
    set totalCycles(newValue: number) {
        this.__totalCycles.set(newValue);
    }
    /** 重播动画触发器：每次开始呼噜重置到第 0 帧，保证相位对齐 */
    private __animRestartTick: ObservedPropertySimplePU<number>;
    get animRestartTick() {
        return this.__animRestartTick.get();
    }
    set animRestartTick(newValue: number) {
        this.__animRestartTick.set(newValue);
    }
    /** 最近一次 startVibration 调用返回耗时（ms），仅作时序参考 */
    private __latencyMs: ObservedPropertySimplePU<number>;
    get latencyMs() {
        return this.__latencyMs.get();
    }
    set latencyMs(newValue: number) {
        this.__latencyMs.set(newValue);
    }
    /** 当前时段名称（呼噜一下 / 长呼噜） */
    private __label: ObservedPropertySimplePU<string>;
    get label() {
        return this.__label.get();
    }
    set label(newValue: string) {
        this.__label.set(newValue);
    }
    // ---------- 运行态（不参与 UI 渲染） ----------
    /** 每次开始/停止都 +1，用来丢弃上一次会话迟到的 Promise 回调 */
    private runId: number;
    /** 分段续播定时器，-1 表示未运行 */
    private loopTimer: number;
    /** 预先生成的单周期 PCM 缓存 */
    private snoreSamples: Int16Array | null;
    /** 当前音频渲染器与回调 */
    private audioRenderer: audio.AudioRenderer | null;
    private audioCallback: ((data: ArrayBuffer) => audio.AudioDataCallbackResult) | null;
    /** 音频读取位置（在一个周期内循环） */
    private audioPos: number;
    /** 音频会话令牌：异步创建/停止竞态时用来判断是否已过期 */
    private audioToken: number;
    aboutToAppear(): void {
        this.status = '点猫咪或按钮开始呼噜';
    }
    aboutToDisappear(): void {
        // 页面销毁：停掉定时器和振动、释放音频，避免后台继续振/继续响
        this.runId += 1;
        this.clearLoop();
        this.releaseAudio();
        this.purring = false;
        this.stopVibrationQuietly();
    }
    /** 切走页签时停止呼噜；切回来时恢复待机 */
    private onActiveChange(): void {
        if (!this.active) {
            const wasPurring: boolean = this.purring;
            this.haltSnore();
            this.status = wasPurring ? '已切走页签，呼噜停止' : '点猫咪或按钮开始呼噜';
            this.note = '';
        }
        else {
            if (!this.purring) {
                this.status = '点猫咪或按钮开始呼噜';
            }
        }
    }
    // ==========================================================================
    // 呼噜主流程
    // ==========================================================================
    private startSnore(cycles: number, label: string): void {
        if (!this.active) {
            return;
        }
        // 开始新会话：作废旧会话；清定时器与音频；新的 startVibration 会替换旧 pattern
        this.runId += 1;
        const session: number = this.runId;
        this.clearLoop();
        this.releaseAudio();
        this.label = label;
        this.purring = true;
        this.totalCycles = cycles;
        this.doneCycles = 1;
        this.latencyMs = -1;
        this.note = this.soundOn ? '' : '声音已关闭';
        this.status = `${label} · 第 1/${cycles} 周期`;
        // 动画从头播：1 个呼吸周期（2.4s）正好 2 个呼噜周期
        this.animRestartTick += 1;
        // 先下发第一周期振动，再启动声音（合成 PCM 不拖慢振动启动）
        this.scheduleOneCycle(session);
        if (this.soundOn) {
            this.startAudio(session);
        }
        let next: number = 1;
        this.loopTimer = setInterval((): void => {
            if (this.runId !== session) {
                return;
            }
            next = next + 1;
            if (next > cycles) {
                this.finishSnore(`${label}结束 · ${cycles} 周期`, session);
                return;
            }
            this.doneCycles = next;
            this.status = `${label} · 第 ${next}/${cycles} 周期`;
            this.scheduleOneCycle(session);
        }, PURR_PERIOD_MS);
    }
    /** 手动停止 */
    private stopSnore(): void {
        const wasPurring: boolean = this.purring;
        this.haltSnore();
        this.status = wasPurring ? '已停止' : '当前没有在呼噜';
        this.note = '';
    }
    /** 自然播完所有周期 */
    private finishSnore(message: string, session: number): void {
        if (this.runId !== session) {
            return;
        }
        this.runId += 1;
        this.clearLoop();
        this.releaseAudio();
        this.purring = false;
        this.doneCycles = this.totalCycles;
        this.status = message;
        this.note = '动画继续睡；再点一次可重来';
    }
    /** 立即中止：停定时器、停音频、停振动 */
    private haltSnore(): void {
        this.runId += 1;
        this.clearLoop();
        this.releaseAudio();
        this.purring = false;
        this.stopVibrationQuietly();
    }
    /** 失败时中止并显示原因 */
    private failSnore(session: number, message: string): void {
        if (this.runId !== session) {
            return;
        }
        this.runId += 1;
        this.clearLoop();
        this.releaseAudio();
        this.purring = false;
        this.status = message;
    }
    // ==========================================================================
    // 振动：单周期 pattern（4 个事件）→ setInterval 分段续播
    // ==========================================================================
    private scheduleOneCycle(session: number): void {
        try {
            const builder: vibrator.VibratorPatternBuilder = new vibrator.VibratorPatternBuilder();
            const continuous: vibrator.ContinuousParam = {
                intensity: PURR_INTENSITY,
                frequency: PURR_FREQUENCY
            };
            const pulse: vibrator.ContinuousParam = {
                intensity: PURR_INTENSITY,
                frequency: PURR_FREQUENCY
            };
            // 吸气段：一整段连续振动（嗡）
            builder.addContinuousEvent(0, PURR_INHALE_MS, continuous);
            // 呼气段：P=150 脉冲串（哒），400ms 内 3 个脉冲
            for (let t: number = 0; t + PURR_PULSE_MS <= PURR_EXHALE_MS; t += PURR_PULSE_PERIOD_MS) {
                builder.addContinuousEvent(PURR_INHALE_MS + t, PURR_PULSE_MS, pulse);
            }
            const pattern: vibrator.VibratorPattern = builder.build();
            const effect: vibrator.VibrateFromPattern = { type: 'pattern', pattern: pattern };
            const startedAt: number = Date.now();
            vibrator.startVibration(effect, { usage: 'unknown' }).then((): void => {
                if (this.runId !== session) {
                    return;
                }
                this.latencyMs = Date.now() - startedAt;
            }).catch((err: BusinessError): void => {
                if (this.runId !== session) {
                    return;
                }
                const message: string = `振动失败 code=${err.code} ${err.message}`;
                console.info(`${TAG} ${message}`);
                this.failSnore(session, message);
            });
        }
        catch (err) {
            const e: BusinessError = err as BusinessError;
            const message: string = `振动异常 code=${e.code} ${e.message}`;
            console.info(`${TAG} ${message}`);
            this.failSnore(session, message);
        }
    }
    private clearLoop(): void {
        if (this.loopTimer !== -1) {
            clearInterval(this.loopTimer);
            this.loopTimer = -1;
        }
    }
    private stopVibrationQuietly(): void {
        try {
            vibrator.stopVibration().catch((err: BusinessError): void => {
                console.info(`${TAG} stopVibration failed code=${err.code}`);
            });
        }
        catch (err) {
            const e: BusinessError = err as BusinessError;
            console.info(`${TAG} stopVibration exception code=${e.code}`);
        }
    }
    // ==========================================================================
    // 声音：AudioRenderer 实时写入合成的手动呼噜 PCM
    // ==========================================================================
    private toggleSound(): void {
        this.soundOn = !this.soundOn;
        if (!this.soundOn) {
            this.releaseAudio();
            this.note = '声音已关闭';
            return;
        }
        this.note = '';
        if (this.purring) {
            this.startAudio(this.runId);
        }
    }
    private ensureSnoreSamples(): Int16Array {
        if (this.snoreSamples === null) {
            this.snoreSamples = buildSnoreCycle();
        }
        return this.snoreSamples;
    }
    private fillAudio(data: ArrayBuffer, samples: Int16Array): audio.AudioDataCallbackResult {
        const out: Int16Array = new Int16Array(data);
        const length: number = samples.length;
        let pos: number = this.audioPos;
        for (let i: number = 0; i < out.length; i++) {
            out[i] = samples[pos];
            pos = pos + 1;
            if (pos >= length) {
                pos = 0;
            }
        }
        this.audioPos = pos;
        return audio.AudioDataCallbackResult.VALID;
    }
    private startAudio(session: number): void {
        if (!this.soundOn) {
            return;
        }
        this.releaseAudio();
        const token: number = this.audioToken;
        const samples: Int16Array = this.ensureSnoreSamples();
        this.audioPos = 0;
        try {
            const streamInfo: audio.AudioStreamInfo = {
                samplingRate: audio.AudioSamplingRate.SAMPLE_RATE_48000,
                channels: audio.AudioChannel.CHANNEL_1,
                sampleFormat: audio.AudioSampleFormat.SAMPLE_FORMAT_S16LE,
                encodingType: audio.AudioEncodingType.ENCODING_TYPE_RAW
            };
            const rendererInfo: audio.AudioRendererInfo = {
                usage: audio.StreamUsage.STREAM_USAGE_MUSIC,
                rendererFlags: 0
            };
            const options: audio.AudioRendererOptions = {
                streamInfo: streamInfo,
                rendererInfo: rendererInfo
            };
            audio.createAudioRenderer(options).then((renderer: audio.AudioRenderer): void => {
                // 异步返回时可能已经停止/切换页签，必须重新校验
                if (this.audioToken !== token || this.runId !== session) {
                    renderer.release().catch((): void => {
                    });
                    return;
                }
                const callback = (data: ArrayBuffer): audio.AudioDataCallbackResult => {
                    return this.fillAudio(data, samples);
                };
                this.audioCallback = callback;
                this.audioRenderer = renderer;
                try {
                    renderer.on('writeData', callback);
                }
                catch (err) {
                    const e: BusinessError = err as BusinessError;
                    this.audioRenderer = null;
                    this.audioCallback = null;
                    renderer.release().catch((): void => {
                    });
                    if (this.audioToken === token) {
                        this.note = `声音不可用 code=${e.code}（振动/动画照常）`;
                    }
                    return;
                }
                renderer.setVolume(0.8).catch((err: BusinessError): void => {
                    console.info(`${TAG} setVolume failed code=${err.code}`);
                });
                renderer.start().then((): void => {
                    console.info(`${TAG} audio started`);
                }).catch((err: BusinessError): void => {
                    if (this.audioToken === token) {
                        this.note = `声音启动失败 code=${err.code}（振动/动画照常）`;
                    }
                });
            }).catch((err: BusinessError): void => {
                if (this.audioToken !== token) {
                    return;
                }
                console.info(`${TAG} createAudioRenderer failed code=${err.code}`);
                this.note = `声音不可用 code=${err.code}（振动/动画照常）`;
            });
        }
        catch (err) {
            const e: BusinessError = err as BusinessError;
            console.info(`${TAG} startAudio exception code=${e.code}`);
            this.note = `声音异常 code=${e.code}（振动/动画照常）`;
        }
    }
    /** 停止并释放当前音频渲染器；递增令牌让未完成的异步创建自动作废 */
    private releaseAudio(): void {
        this.audioToken += 1;
        const renderer: audio.AudioRenderer | null = this.audioRenderer;
        const callback = this.audioCallback;
        this.audioRenderer = null;
        this.audioCallback = null;
        if (renderer === null) {
            return;
        }
        if (callback !== null) {
            try {
                renderer.off('writeData', callback);
            }
            catch (err) {
                const e: BusinessError = err as BusinessError;
                console.info(`${TAG} off writeData failed code=${e.code}`);
            }
        }
        renderer.stop().then((): void => {
            renderer.release().catch((err: BusinessError): void => {
                console.info(`${TAG} release failed code=${err.code}`);
            });
        }).catch((err: BusinessError): void => {
            console.info(`${TAG} stop failed code=${err.code}`);
            renderer.release().catch((): void => {
            });
        });
    }
    // ==========================================================================
    // UI
    // ==========================================================================
    private statusIsError(): boolean {
        return this.status.indexOf('失败') >= 0
            || this.status.indexOf('异常') >= 0
            || this.status.indexOf('不可用') >= 0;
    }
    private tapPet(): void {
        if (this.purring) {
            this.stopSnore();
        }
        else {
            this.startSnore(PURR_SHORT_CYCLES, '呼噜一下');
        }
    }
    /** 状态区第三行：呼噜中显示进度/延迟/声音异常，待机时显示备注或参数摘要 */
    private infoLine(): string {
        if (this.purring) {
            let line: string = `进度 ${this.doneCycles}/${this.totalCycles} 周期`;
            if (this.latencyMs >= 0) {
                line += ` · API 返回 ${this.latencyMs}ms`;
            }
            if (this.note.length > 0) {
                line += ` · ${this.note}`;
            }
            return line;
        }
        return this.note.length > 0 ? this.note : '定稿参数：分段续播（每段 4 事件）';
    }
    initialRender() {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Scroll.create();
            Scroll.width('100%');
            Scroll.height('100%');
            Scroll.backgroundColor(Color.White);
            Scroll.scrollBar(BarState.Off);
        }, Scroll);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create({ space: 8 });
            Column.width('100%');
            Column.padding(12);
            Column.alignItems(HorizontalAlign.Center);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('呼噜联动');
            Text.fontSize(14);
            Text.fontWeight(FontWeight.Medium);
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('点猫咪或按钮：动画 + 振动 + 声音同步呼噜');
            Text.fontSize(9);
            Text.fontColor('#999999');
            Text.width('100%');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // ---------- 睡猫动画（点它也能开关呼噜） ----------
            Column.create({ space: 2 });
            // ---------- 睡猫动画（点它也能开关呼噜） ----------
            Column.width('100%');
            // ---------- 睡猫动画（点它也能开关呼噜） ----------
            Column.padding({ top: 4, bottom: 4 });
            // ---------- 睡猫动画（点它也能开关呼噜） ----------
            Column.borderRadius(12);
            // ---------- 睡猫动画（点它也能开关呼噜） ----------
            Column.backgroundColor('#F7F9FC');
            // ---------- 睡猫动画（点它也能开关呼噜） ----------
            Column.onClick((): void => {
                this.tapPet();
            });
        }, Column);
        {
            this.observeComponentCreation2((elmtId, isInitialRender) => {
                if (isInitialRender) {
                    let componentCall = new PetLottie(this, {
                        petPath: PURR_CAT_ANIM_PATH,
                        petSize: 180,
                        playing: this.active,
                        speed: PURR_ANIM_SPEED,
                        restartTick: this.animRestartTick
                    }, undefined, elmtId, () => { }, { page: "entry/src/main/ets/component/PetPurrLab.ets", line: 452, col: 11 });
                    ViewPU.create(componentCall);
                    let paramsLambda = () => {
                        return {
                            petPath: PURR_CAT_ANIM_PATH,
                            petSize: 180,
                            playing: this.active,
                            speed: PURR_ANIM_SPEED,
                            restartTick: this.animRestartTick
                        };
                    };
                    componentCall.paramsGenerator_ = paramsLambda;
                }
                else {
                    this.updateStateVarsOfChildByElmtId(elmtId, {
                        petPath: PURR_CAT_ANIM_PATH,
                        petSize: 180,
                        playing: this.active,
                        speed: PURR_ANIM_SPEED,
                        restartTick: this.animRestartTick
                    });
                }
            }, { name: "PetLottie" });
        }
        // ---------- 睡猫动画（点它也能开关呼噜） ----------
        Column.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // ---------- 状态区 ----------
            Column.create({ space: 2 });
            // ---------- 状态区 ----------
            Column.width('100%');
            // ---------- 状态区 ----------
            Column.padding(8);
            // ---------- 状态区 ----------
            Column.borderRadius(8);
            // ---------- 状态区 ----------
            Column.backgroundColor('#F5F5F5');
            // ---------- 状态区 ----------
            Column.alignItems(HorizontalAlign.Start);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(this.status);
            Text.fontSize(11);
            Text.fontWeight(FontWeight.Medium);
            Text.fontColor(this.statusIsError() ? '#E84026' : '#333333');
            Text.width('100%');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(`800+400 · I=${PURR_INTENSITY} F=${PURR_FREQUENCY} · 动画 ${PURR_ANIM_SPEED}x`);
            Text.fontSize(9);
            Text.fontColor('#888888');
            Text.width('100%');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(this.infoLine());
            Text.fontSize(9);
            Text.fontColor(this.note.indexOf('不可用') >= 0 || this.note.indexOf('失败') >= 0 ? '#E84026' : '#888888');
            Text.width('100%');
        }, Text);
        Text.pop();
        // ---------- 状态区 ----------
        Column.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // ---------- 触发按钮 ----------
            Row.create({ space: 6 });
            // ---------- 触发按钮 ----------
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('呼噜一下');
            Button.layoutWeight(1);
            Button.height(34);
            Button.fontSize(11);
            Button.padding(0);
            Button.backgroundColor('#0A59F7');
            Button.fontColor(Color.White);
            Button.onClick((): void => {
                this.startSnore(PURR_SHORT_CYCLES, '呼噜一下');
            });
        }, Button);
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('长呼噜 12s');
            Button.layoutWeight(1);
            Button.height(34);
            Button.fontSize(11);
            Button.padding(0);
            Button.backgroundColor('#E8F0FE');
            Button.fontColor('#0A59F7');
            Button.onClick((): void => {
                this.startSnore(purrCyclesForSeconds(PURR_LONG_SECONDS), '长呼噜');
            });
        }, Button);
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('停止');
            Button.layoutWeight(1);
            Button.height(34);
            Button.fontSize(11);
            Button.padding(0);
            Button.backgroundColor('#F0F0F0');
            Button.fontColor('#E84026');
            Button.onClick((): void => {
                this.stopSnore();
            });
        }, Button);
        Button.pop();
        // ---------- 触发按钮 ----------
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // ---------- 声音开关 ----------
            Row.create({ space: 6 });
            // ---------- 声音开关 ----------
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel(this.soundOn ? '声音：开' : '声音：关');
            Button.layoutWeight(1);
            Button.height(30);
            Button.fontSize(11);
            Button.padding(0);
            Button.backgroundColor(this.soundOn ? '#E6F4EA' : '#F0F0F0');
            Button.fontColor(this.soundOn ? '#1E7B34' : '#666666');
            Button.onClick((): void => {
                this.toggleSound();
            });
        }, Button);
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(this.soundOn ? '合成呼噜：吸气 800ms + 呼气脉冲 3 下' : '已静音，仅振动 + 动画');
            Text.fontSize(9);
            Text.fontColor('#888888');
            Text.layoutWeight(1);
        }, Text);
        Text.pop();
        // ---------- 声音开关 ----------
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // ---------- 说明 ----------
            Text.create('动画原长 3s（60fps），1.25x 后 2.4s = 2 个呼噜周期；呼噜时音频与振动共用 1.2s 周期。若听不到声音请检查手表媒体音量。');
            // ---------- 说明 ----------
            Text.fontSize(9);
            // ---------- 说明 ----------
            Text.fontColor('#AAAAAA');
            // ---------- 说明 ----------
            Text.width('100%');
        }, Text);
        // ---------- 说明 ----------
        Text.pop();
        Column.pop();
        Scroll.pop();
    }
    rerender() {
        this.updateDirtyElements();
    }
}
