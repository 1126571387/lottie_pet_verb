if (!("finalizeConstruction" in ViewPU.prototype)) {
    Reflect.set(ViewPU.prototype, "finalizeConstruction", () => { });
}
interface VibrationProbe_Params {
    active?: boolean;
    hdText?: string;
    effectLines?: string[];
    intensity?: number;
    frequency?: number;
    status?: string;
    loopTimer?: number;
    f9Mode?: string;
    f9Minutes?: number;
    f9Running?: boolean;
    f9Elapsed?: number;
    f9GoalSec?: number;
    f9StartSoc?: number;
    f9NowSoc?: number;
    f9Status?: string;
    f9Summary?: string;
    f9LogText?: string;
    f9Note?: string;
    f9AnimRestart?: number;
    f9TickTimer?: number;
    f9VibTimer?: number;
    f9RunId?: number;
    f9StartMs?: number;
    f9LastSampleSec?: number;
    f9Samples?: string[];
    f9Audio?: SnoreAudioPlayer | null;
}
import type common from "@ohos:app.ability.common";
import window from "@ohos:window";
import vibrator from "@ohos:vibrator";
import batteryInfo from "@ohos:batteryInfo";
import type { BusinessError } from "@ohos:base";
import { PetLottie } from "@bundle:com.example.lottiepetverb/entry/ets/component/PetLottie";
import { PURR_ANIM_SPEED, PURR_CAT_ANIM_PATH, PURR_EXHALE_MS, PURR_FREQUENCY, PURR_INHALE_MS, PURR_INTENSITY, PURR_PERIOD_MS, PURR_PULSE_MS, PURR_PULSE_PERIOD_MS } from "@bundle:com.example.lottiepetverb/entry/ets/common/PurrConfig";
import { SnoreAudioPlayer } from "@bundle:com.example.lottiepetverb/entry/ets/common/SnoreSynth";
/**
 * 官方全部 7 个预置效果。用字符串字面量而不是枚举：
 * 枚举成员是 enum 类型，直接赋给 string[] 在 ArkTS 里会报类型不匹配。
 */
const OFFICIAL_EFFECTS: string[] = [
    'haptic.clock.timer',
    'haptic.effect.soft',
    'haptic.effect.hard',
    'haptic.effect.sharp',
    'haptic.notice.success',
    'haptic.notice.fail',
    'haptic.notice.warning'
];
/** 短震时长（ms） */
const SHORT_MS: number[] = [30, 50, 100];
/** 简单时长档位（ms），走 time 模式 */
const LONG_MS: number[] = [300, 1000, 3000];
/** 连续振动时长（ms），走 pattern 的 continuous 事件；5000 是单段上限 */
const CONTINUOUS_MS: number[] = [1000, 3000, 5000];
/** 强度对比档位 */
const INTENSITY_STEPS: number[] = [20, 50, 80, 100];
/** 频率对比档位（归一化刻度，55 ≈ 谐振频率） */
const FREQ_STEPS: number[] = [20, 55, 90];
/** 脉冲串周期（ms）：找「糊成连续」与「变成哒哒」的分界 */
const PULSE_PERIODS: number[] = [40, 60, 80, 100, 150];
// ---------- F9 长跑测试常量 ----------
/** SOC 采样间隔（秒）；1% ≈ 5mAh，短测需重复验证 */
const F9_SAMPLE_SEC: number = 30;
/** 连续压力档单段时长（ms），连续事件时长上限 5000ms */
const F9_STRESS_SEG_MS: number = 5000;
/** F9 日志 TAG，便于 hdc 抓取 */
const F9_TAG: string = 'F9';
/** 可选的 F9 条件 */
interface F9ModeItem {
    key: string;
    label: string;
    desc: string;
}
const F9_MODES: F9ModeItem[] = [
    { key: 'A', label: 'A空载', desc: 'A 空载：不振动/不播放，只计时 + 采 SOC（基线）' },
    { key: 'B', label: 'B振动', desc: 'B 仅振动：定稿 800+400 分段续播（约 74% 占空）' },
    { key: 'C', label: 'C全链路', desc: 'C 全链路：睡猫动画 + 振动 + 合成呼噜声' },
    { key: 'D', label: 'D压力', desc: 'D 压力：5s 连续振动循环（约 100% 占空，极限温升）' }
];
/** F9 时长档位（分钟） */
const F9_DURATIONS: number[] = [5, 15, 30];
export class VibrationProbe extends ViewPU {
    constructor(parent, params, __localStorage, elmtId = -1, paramsLambda = undefined, extraInfo) {
        super(parent, __localStorage, elmtId, extraInfo);
        if (typeof paramsLambda === "function") {
            this.paramsGenerator_ = paramsLambda;
        }
        this.__active = new SynchedPropertySimpleOneWayPU(params.active, this, "active");
        this.__hdText = new ObservedPropertySimplePU('查询中…', this, "hdText");
        this.__effectLines = new ObservedPropertyObjectPU([], this, "effectLines");
        this.__intensity = new ObservedPropertySimplePU(60, this, "intensity");
        this.__frequency = new ObservedPropertySimplePU(55, this, "frequency");
        this.__status = new ObservedPropertySimplePU('就绪', this, "status");
        this.loopTimer = -1;
        this.__f9Mode = new ObservedPropertySimplePU('B', this, "f9Mode");
        this.__f9Minutes = new ObservedPropertySimplePU(F9_DURATIONS[0], this, "f9Minutes");
        this.__f9Running = new ObservedPropertySimplePU(false, this, "f9Running");
        this.__f9Elapsed = new ObservedPropertySimplePU(0, this, "f9Elapsed");
        this.__f9GoalSec = new ObservedPropertySimplePU(300, this, "f9GoalSec");
        this.__f9StartSoc = new ObservedPropertySimplePU(-1, this, "f9StartSoc");
        this.__f9NowSoc = new ObservedPropertySimplePU(-1, this, "f9NowSoc");
        this.__f9Status = new ObservedPropertySimplePU('F9 就绪：选条件与时长后开始', this, "f9Status");
        this.__f9Summary = new ObservedPropertySimplePU('', this, "f9Summary");
        this.__f9LogText = new ObservedPropertySimplePU('', this, "f9LogText");
        this.__f9Note = new ObservedPropertySimplePU('', this, "f9Note");
        this.__f9AnimRestart = new ObservedPropertySimplePU(0, this, "f9AnimRestart");
        this.f9TickTimer = -1;
        this.f9VibTimer = -1;
        this.f9RunId = 0;
        this.f9StartMs = 0;
        this.f9LastSampleSec = -1;
        this.f9Samples = [];
        this.f9Audio = null;
        this.setInitiallyProvidedValue(params);
        this.declareWatch("active", this.onActiveChange);
        this.finalizeConstruction();
    }
    setInitiallyProvidedValue(params: VibrationProbe_Params) {
        if (params.active === undefined) {
            this.__active.set(true);
        }
        if (params.hdText !== undefined) {
            this.hdText = params.hdText;
        }
        if (params.effectLines !== undefined) {
            this.effectLines = params.effectLines;
        }
        if (params.intensity !== undefined) {
            this.intensity = params.intensity;
        }
        if (params.frequency !== undefined) {
            this.frequency = params.frequency;
        }
        if (params.status !== undefined) {
            this.status = params.status;
        }
        if (params.loopTimer !== undefined) {
            this.loopTimer = params.loopTimer;
        }
        if (params.f9Mode !== undefined) {
            this.f9Mode = params.f9Mode;
        }
        if (params.f9Minutes !== undefined) {
            this.f9Minutes = params.f9Minutes;
        }
        if (params.f9Running !== undefined) {
            this.f9Running = params.f9Running;
        }
        if (params.f9Elapsed !== undefined) {
            this.f9Elapsed = params.f9Elapsed;
        }
        if (params.f9GoalSec !== undefined) {
            this.f9GoalSec = params.f9GoalSec;
        }
        if (params.f9StartSoc !== undefined) {
            this.f9StartSoc = params.f9StartSoc;
        }
        if (params.f9NowSoc !== undefined) {
            this.f9NowSoc = params.f9NowSoc;
        }
        if (params.f9Status !== undefined) {
            this.f9Status = params.f9Status;
        }
        if (params.f9Summary !== undefined) {
            this.f9Summary = params.f9Summary;
        }
        if (params.f9LogText !== undefined) {
            this.f9LogText = params.f9LogText;
        }
        if (params.f9Note !== undefined) {
            this.f9Note = params.f9Note;
        }
        if (params.f9AnimRestart !== undefined) {
            this.f9AnimRestart = params.f9AnimRestart;
        }
        if (params.f9TickTimer !== undefined) {
            this.f9TickTimer = params.f9TickTimer;
        }
        if (params.f9VibTimer !== undefined) {
            this.f9VibTimer = params.f9VibTimer;
        }
        if (params.f9RunId !== undefined) {
            this.f9RunId = params.f9RunId;
        }
        if (params.f9StartMs !== undefined) {
            this.f9StartMs = params.f9StartMs;
        }
        if (params.f9LastSampleSec !== undefined) {
            this.f9LastSampleSec = params.f9LastSampleSec;
        }
        if (params.f9Samples !== undefined) {
            this.f9Samples = params.f9Samples;
        }
        if (params.f9Audio !== undefined) {
            this.f9Audio = params.f9Audio;
        }
    }
    updateStateVars(params: VibrationProbe_Params) {
        this.__active.reset(params.active);
    }
    purgeVariableDependenciesOnElmtId(rmElmtId) {
        this.__active.purgeDependencyOnElmtId(rmElmtId);
        this.__hdText.purgeDependencyOnElmtId(rmElmtId);
        this.__effectLines.purgeDependencyOnElmtId(rmElmtId);
        this.__intensity.purgeDependencyOnElmtId(rmElmtId);
        this.__frequency.purgeDependencyOnElmtId(rmElmtId);
        this.__status.purgeDependencyOnElmtId(rmElmtId);
        this.__f9Mode.purgeDependencyOnElmtId(rmElmtId);
        this.__f9Minutes.purgeDependencyOnElmtId(rmElmtId);
        this.__f9Running.purgeDependencyOnElmtId(rmElmtId);
        this.__f9Elapsed.purgeDependencyOnElmtId(rmElmtId);
        this.__f9GoalSec.purgeDependencyOnElmtId(rmElmtId);
        this.__f9StartSoc.purgeDependencyOnElmtId(rmElmtId);
        this.__f9NowSoc.purgeDependencyOnElmtId(rmElmtId);
        this.__f9Status.purgeDependencyOnElmtId(rmElmtId);
        this.__f9Summary.purgeDependencyOnElmtId(rmElmtId);
        this.__f9LogText.purgeDependencyOnElmtId(rmElmtId);
        this.__f9Note.purgeDependencyOnElmtId(rmElmtId);
        this.__f9AnimRestart.purgeDependencyOnElmtId(rmElmtId);
    }
    aboutToBeDeleted() {
        this.__active.aboutToBeDeleted();
        this.__hdText.aboutToBeDeleted();
        this.__effectLines.aboutToBeDeleted();
        this.__intensity.aboutToBeDeleted();
        this.__frequency.aboutToBeDeleted();
        this.__status.aboutToBeDeleted();
        this.__f9Mode.aboutToBeDeleted();
        this.__f9Minutes.aboutToBeDeleted();
        this.__f9Running.aboutToBeDeleted();
        this.__f9Elapsed.aboutToBeDeleted();
        this.__f9GoalSec.aboutToBeDeleted();
        this.__f9StartSoc.aboutToBeDeleted();
        this.__f9NowSoc.aboutToBeDeleted();
        this.__f9Status.aboutToBeDeleted();
        this.__f9Summary.aboutToBeDeleted();
        this.__f9LogText.aboutToBeDeleted();
        this.__f9Note.aboutToBeDeleted();
        this.__f9AnimRestart.aboutToBeDeleted();
        SubscriberManager.Get().delete(this.id__());
        this.aboutToBeDeletedInternal();
    }
    /** 当前页是否可见；切走时停止 F9 与手动振动，避免后台继续耗电/发声 */
    private __active: SynchedPropertySimpleOneWayPU<boolean>;
    get active() {
        return this.__active.get();
    }
    set active(newValue: boolean) {
        this.__active.set(newValue);
    }
    /** 是否支持 HD Haptic */
    private __hdText: ObservedPropertySimplePU<string>;
    get hdText() {
        return this.__hdText.get();
    }
    set hdText(newValue: string) {
        this.__hdText.set(newValue);
    }
    /** 每个预置效果的支持情况，顺序与 OFFICIAL_EFFECTS 一致 */
    private __effectLines: ObservedPropertyObjectPU<string[]>;
    get effectLines() {
        return this.__effectLines.get();
    }
    set effectLines(newValue: string[]) {
        this.__effectLines.set(newValue);
    }
    /** 强度 0–100 */
    private __intensity: ObservedPropertySimplePU<number>;
    get intensity() {
        return this.__intensity.get();
    }
    set intensity(newValue: number) {
        this.__intensity.set(newValue);
    }
    /** 频率 0–100（55 ≈ 谐振） */
    private __frequency: ObservedPropertySimplePU<number>;
    get frequency() {
        return this.__frequency.get();
    }
    set frequency(newValue: number) {
        this.__frequency.set(newValue);
    }
    /** 底部状态 / 错误码 */
    private __status: ObservedPropertySimplePU<string>;
    get status() {
        return this.__status.get();
    }
    set status(newValue: string) {
        this.__status.set(newValue);
    }
    /** 分段续播的定时器句柄，-1 表示没有在播 */
    private loopTimer: number;
    // ---------- F9 长跑：功耗 / 温升 / 佩戴不适 ----------
    /** 当前条件：A 空载 / B 仅振动 / C 全链路 / D 连续压力 */
    private __f9Mode: ObservedPropertySimplePU<string>;
    get f9Mode() {
        return this.__f9Mode.get();
    }
    set f9Mode(newValue: string) {
        this.__f9Mode.set(newValue);
    }
    /** 时长（分钟）：5 / 15 / 30 */
    private __f9Minutes: ObservedPropertySimplePU<number>;
    get f9Minutes() {
        return this.__f9Minutes.get();
    }
    set f9Minutes(newValue: number) {
        this.__f9Minutes.set(newValue);
    }
    /** 是否运行中 */
    private __f9Running: ObservedPropertySimplePU<boolean>;
    get f9Running() {
        return this.__f9Running.get();
    }
    set f9Running(newValue: boolean) {
        this.__f9Running.set(newValue);
    }
    /** 已运行秒数 */
    private __f9Elapsed: ObservedPropertySimplePU<number>;
    get f9Elapsed() {
        return this.__f9Elapsed.get();
    }
    set f9Elapsed(newValue: number) {
        this.__f9Elapsed.set(newValue);
    }
    /** 目标秒数 */
    private __f9GoalSec: ObservedPropertySimplePU<number>;
    get f9GoalSec() {
        return this.__f9GoalSec.get();
    }
    set f9GoalSec(newValue: number) {
        this.__f9GoalSec.set(newValue);
    }
    /** 起止/当前 SOC（%） */
    private __f9StartSoc: ObservedPropertySimplePU<number>;
    get f9StartSoc() {
        return this.__f9StartSoc.get();
    }
    set f9StartSoc(newValue: number) {
        this.__f9StartSoc.set(newValue);
    }
    private __f9NowSoc: ObservedPropertySimplePU<number>;
    get f9NowSoc() {
        return this.__f9NowSoc.get();
    }
    set f9NowSoc(newValue: number) {
        this.__f9NowSoc.set(newValue);
    }
    /** 状态/摘要/日志/备注 */
    private __f9Status: ObservedPropertySimplePU<string>;
    get f9Status() {
        return this.__f9Status.get();
    }
    set f9Status(newValue: string) {
        this.__f9Status.set(newValue);
    }
    private __f9Summary: ObservedPropertySimplePU<string>;
    get f9Summary() {
        return this.__f9Summary.get();
    }
    set f9Summary(newValue: string) {
        this.__f9Summary.set(newValue);
    }
    private __f9LogText: ObservedPropertySimplePU<string>;
    get f9LogText() {
        return this.__f9LogText.get();
    }
    set f9LogText(newValue: string) {
        this.__f9LogText.set(newValue);
    }
    private __f9Note: ObservedPropertySimplePU<string>;
    get f9Note() {
        return this.__f9Note.get();
    }
    set f9Note(newValue: string) {
        this.__f9Note.set(newValue);
    }
    /** C 条件重播动画触发器 */
    private __f9AnimRestart: ObservedPropertySimplePU<number>;
    get f9AnimRestart() {
        return this.__f9AnimRestart.get();
    }
    set f9AnimRestart(newValue: number) {
        this.__f9AnimRestart.set(newValue);
    }
    /** F9 1s 计时/采样定时器、振动分段续播定时器 */
    private f9TickTimer: number;
    private f9VibTimer: number;
    /** F9 会话令牌：停止/重启后丢弃迟到 Promise 回调 */
    private f9RunId: number;
    private f9StartMs: number;
    private f9LastSampleSec: number;
    /** 完整采样文本（UI 只显示最近 3 行，完整数据看 console/hdc） */
    private f9Samples: string[];
    /** C 条件的声音播放器 */
    private f9Audio: SnoreAudioPlayer | null;
    aboutToAppear(): void {
        this.probeAbility();
    }
    aboutToDisappear(): void {
        // 定时器、声音、常亮、振动都必须停，否则组件销毁后还在耗电/出声
        this.f9RunId += 1;
        this.f9Running = false;
        this.clearLoop();
        this.clearF9Timers();
        if (this.f9Audio !== null) {
            this.f9Audio.stop();
        }
        this.setKeepScreenOn(false);
        this.f9StopVibQuietly();
    }
    /** 切走页签：停止 F9 与任何正在跑的手动振动测试 */
    private onActiveChange(): void {
        if (!this.active) {
            if (this.f9Running) {
                this.stopF9('已切走页签，F9 停止');
            }
            this.clearLoop();
            this.f9StopVibQuietly();
        }
    }
    // ==========================================================================
    // 能力自检
    // ==========================================================================
    private probeAbility(): void {
        try {
            this.hdText = vibrator.isHdHapticSupported() ? 'HD Haptic：支持' : 'HD Haptic：不支持';
        }
        catch (err) {
            const e: BusinessError = err as BusinessError;
            this.hdText = `HD 查询失败 code=${e.code}`;
        }
        // 先占位，异步结果回来再原地替换，保证顺序稳定
        this.effectLines = OFFICIAL_EFFECTS.map((id: string): string => `… ${id}`);
        OFFICIAL_EFFECTS.forEach((id: string, i: number): void => {
            vibrator.isSupportEffect(id).then((ok: boolean): void => {
                this.effectLines[i] = `${ok ? '✓' : '✗'} ${id}`;
            }).catch((err: BusinessError): void => {
                this.effectLines[i] = `? ${id} code=${err.code}`;
            });
        });
    }
    // ==========================================================================
    // 触发振动
    // ==========================================================================
    /** type:'time' 只认时长，用来测「多短的震动能被感知」 */
    private playTime(ms: number): void {
        if (this.f9BlockManual()) {
            return;
        }
        try {
            vibrator.startVibration({ type: 'time', duration: ms }, { usage: 'unknown' }).then((): void => {
                this.status = `time ${ms}ms 已触发`;
            }).catch((err: BusinessError): void => {
                this.status = `time ${ms}ms 失败 code=${err.code} ${err.message}`;
            });
        }
        catch (err) {
            const e: BusinessError = err as BusinessError;
            this.status = `time ${ms}ms 异常 code=${e.code} ${e.message}`;
        }
    }
    /**
     * 播放单个预置效果（点能力列表的某一行）。
     * 刻意不带 intensity：先把「效果本身」听清楚，强度另用对比按钮测。
     */
    private playEffect(effectId: string): void {
        if (this.f9BlockManual()) {
            return;
        }
        try {
            vibrator.startVibration({ type: 'preset', effectId: effectId, count: 1 }, { usage: 'unknown' }).then((): void => {
                this.status = `preset ${effectId} 已触发`;
            }).catch((err: BusinessError): void => {
                this.status = `preset ${effectId} 失败 code=${err.code} ${err.message}`;
            });
        }
        catch (err) {
            const e: BusinessError = err as BusinessError;
            this.status = `preset ${effectId} 异常 code=${e.code} ${e.message}`;
        }
    }
    /** F5：恒定强度的连续振动，用来测「强度/频率是否可调」 */
    private playContinuous(durationMs: number, intensity: number, frequency: number, label: string): void {
        const options: vibrator.ContinuousParam = { intensity: intensity, frequency: frequency };
        this.playPattern(0, durationMs, options, label, `${durationMs}ms I=${intensity} F=${frequency}`);
    }
    /**
     * F6：带曲线的连续振动。
     * points 是相对关键帧：intensity 为增益（0–1），frequency 为偏移（-100~+100）。
     * 曲线比「恒定强度对比」更容易被人感知，所以呼噜拟态一定用这条。
     */
    private playCurve(points: vibrator.VibratorCurvePoint[], durationMs: number, label: string): void {
        const options: vibrator.ContinuousParam = {
            intensity: 100,
            frequency: this.frequency,
            points: points
        };
        this.playPattern(0, durationMs, options, label, `${durationMs}ms 曲线`);
    }
    /** pattern 播放的公共实现 */
    private playPattern(timeMs: number, durationMs: number, options: vibrator.ContinuousParam, label: string, detail: string): void {
        if (this.f9BlockManual()) {
            return;
        }
        try {
            const builder: vibrator.VibratorPatternBuilder = new vibrator.VibratorPatternBuilder();
            builder.addContinuousEvent(timeMs, durationMs, options);
            const pattern: vibrator.VibratorPattern = builder.build();
            const effect: vibrator.VibrateFromPattern = { type: 'pattern', pattern: pattern };
            vibrator.startVibration(effect, { usage: 'unknown' }).then((): void => {
                this.status = `${label} 已触发 ${detail}`;
            }).catch((err: BusinessError): void => {
                this.status = `${label} 失败 code=${err.code} ${err.message}`;
            });
        }
        catch (err) {
            const e: BusinessError = err as BusinessError;
            this.status = `${label} 异常 code=${e.code} ${e.message}`;
        }
    }
    // ==========================================================================
    // F6：脉冲串 / 振停节奏（振幅不可调之后的唯一出路）
    // ==========================================================================
    /**
     * 脉冲串：每 periodMs 打一个 pulseMs 的短振，持续 totalMs。
     * 目的是找「糊成连续嗡嗡」与「变成哒哒」的分界点。
     * 原理：ERM 有 50–100ms 起停惯性，周期够短时惯性会把脉冲连成一片，
     * 于是听感从"哒…哒…"变成"嗡——"，这正是呼噜底盘想要的效果。
     */
    private playPulses(periodMs: number, totalMs: number, label: string): void {
        if (this.f9BlockManual()) {
            return;
        }
        const pulseMs: number = 30;
        try {
            const builder: vibrator.VibratorPatternBuilder = new vibrator.VibratorPatternBuilder();
            const options: vibrator.ContinuousParam = { intensity: 80, frequency: 55 };
            let pulses: number = 0;
            for (let t: number = 0; t + pulseMs <= totalMs; t += periodMs) {
                builder.addContinuousEvent(t, pulseMs, options);
                pulses = pulses + 1;
            }
            const pattern: vibrator.VibratorPattern = builder.build();
            const effect: vibrator.VibrateFromPattern = { type: 'pattern', pattern: pattern };
            vibrator.startVibration(effect, { usage: 'unknown' }).then((): void => {
                this.status = `${label} 已触发 周期${periodMs}ms 共${pulses}个`;
            }).catch((err: BusinessError): void => {
                this.status = `${label} 失败 code=${err.code} ${err.message}`;
            });
        }
        catch (err) {
            const e: BusinessError = err as BusinessError;
            this.status = `${label} 异常 code=${e.code} ${e.message}`;
        }
    }
    /**
     * 振 / 停节奏：振 onMs、停 offMs，循环 cycles 次。
     * 振幅不可调之后，这是唯一能表达「呼吸起伏」的手段。
     */
    private playBreath(onMs: number, offMs: number, cycles: number, label: string): void {
        if (this.f9BlockManual()) {
            return;
        }
        try {
            const builder: vibrator.VibratorPatternBuilder = new vibrator.VibratorPatternBuilder();
            const period: number = onMs + offMs;
            const options: vibrator.ContinuousParam = { intensity: 85, frequency: 55 };
            for (let i: number = 0; i < cycles; i++) {
                builder.addContinuousEvent(i * period, onMs, options);
            }
            const pattern: vibrator.VibratorPattern = builder.build();
            const effect: vibrator.VibrateFromPattern = { type: 'pattern', pattern: pattern };
            vibrator.startVibration(effect, { usage: 'unknown' }).then((): void => {
                this.status = `${label} 已触发 振${onMs}/停${offMs} ×${cycles}`;
            }).catch((err: BusinessError): void => {
                this.status = `${label} 失败 code=${err.code} ${err.message}`;
            });
        }
        catch (err) {
            const e: BusinessError = err as BusinessError;
            this.status = `${label} 异常 code=${e.code} ${e.message}`;
        }
    }
    /**
     * 混合呼吸（呼噜雏形 H7）：
     *   A 段（吸气）用一整段连续振动 —— 质感是「嗡」
     *   B 段（呼气）用 P=150 的脉冲串 —— 质感是「哒哒」
     * 两段交替，靠「质感变化」代替做不出来的「振幅变化」。
     * 只用已验证有效的手法，不依赖 P≤100 的密集脉冲。
     */
    private playMixedBreath(intakeMs: number, exhaleMs: number, cycles: number, label: string, quiet: boolean = false): void {
        if (this.f9BlockManual()) {
            return;
        }
        const pulseMs: number = 30;
        const pulsePeriod: number = 150;
        try {
            const builder: vibrator.VibratorPatternBuilder = new vibrator.VibratorPatternBuilder();
            const continuous: vibrator.ContinuousParam = { intensity: 85, frequency: 55 };
            const pulse: vibrator.ContinuousParam = { intensity: 85, frequency: 55 };
            const period: number = intakeMs + exhaleMs;
            for (let i: number = 0; i < cycles; i++) {
                const base: number = i * period;
                // 吸气段：一整段连续振
                builder.addContinuousEvent(base, intakeMs, continuous);
                // 呼气段：稀疏脉冲串
                for (let t: number = 0; t + pulseMs <= exhaleMs; t += pulsePeriod) {
                    builder.addContinuousEvent(base + intakeMs + t, pulseMs, pulse);
                }
            }
            const pattern: vibrator.VibratorPattern = builder.build();
            const effect: vibrator.VibrateFromPattern = { type: 'pattern', pattern: pattern };
            vibrator.startVibration(effect, { usage: 'unknown' }).then((): void => {
                if (!quiet) {
                    this.status = `${label} 已触发 连续${intakeMs}+脉冲${exhaleMs} ×${cycles}`;
                }
            }).catch((err: BusinessError): void => {
                this.status = `${label} 失败 code=${err.code} ${err.message}`;
            });
        }
        catch (err) {
            const e: BusinessError = err as BusinessError;
            this.status = `${label} 异常 code=${e.code} ${e.message}`;
        }
    }
    // ==========================================================================
    // 长时验证：呼噜能不能连续跑十几秒
    // ==========================================================================
    /**
     * 单次 pattern 有「事件数上限」——实测 12 / 15 个事件能播，
     * 21（400+800×3）/ 40（12s）/ 80（24s）个事件直接报错。
     * 所以长时段不能一次塞进一个 pattern，改为「每段只下 1 个周期（4 个事件），
     * 用定时器接力」的分段续播。
     */
    private startOneCycle(intakeMs: number, exhaleMs: number, label: string): void {
        const pulseMs: number = 30;
        const pulsePeriod: number = 150;
        try {
            const builder: vibrator.VibratorPatternBuilder = new vibrator.VibratorPatternBuilder();
            const continuous: vibrator.ContinuousParam = { intensity: 85, frequency: 55 };
            const pulse: vibrator.ContinuousParam = { intensity: 85, frequency: 55 };
            builder.addContinuousEvent(0, intakeMs, continuous);
            for (let t: number = 0; t + pulseMs <= exhaleMs; t += pulsePeriod) {
                builder.addContinuousEvent(intakeMs + t, pulseMs, pulse);
            }
            const pattern: vibrator.VibratorPattern = builder.build();
            const effect: vibrator.VibrateFromPattern = { type: 'pattern', pattern: pattern };
            vibrator.startVibration(effect, { usage: 'unknown' }).catch((err: BusinessError): void => {
                this.clearLoop();
                this.status = `${label} 段失败 code=${err.code} ${err.message}`;
            });
        }
        catch (err) {
            const e: BusinessError = err as BusinessError;
            this.clearLoop();
            this.status = `${label} 段异常 code=${e.code} ${e.message}`;
        }
    }
    /**
     * 分段续播：每 periodMs 重新下发一个周期，共 cycles 次。
     * 每次只下发 1 个周期的事件量，绕开单次上限。
     * 状态栏显示「第 n/N 周期」：数字在走但手没振感 = 单次 pattern 被系统限流。
     */
    private playLoop(intakeMs: number, exhaleMs: number, cycles: number, label: string): void {
        if (this.f9BlockManual()) {
            return;
        }
        this.clearLoop();
        const period: number = intakeMs + exhaleMs;
        let done: number = 1;
        this.startOneCycle(intakeMs, exhaleMs, label);
        this.status = `${label} 播放中… 1/${cycles} 周期`;
        this.loopTimer = setInterval((): void => {
            done = done + 1;
            if (done > cycles) {
                this.clearLoop();
                this.status = `${label} 结束 ${cycles} 周期（中途停振=被限流）`;
                return;
            }
            this.startOneCycle(intakeMs, exhaleMs, label);
            this.status = `${label} 播放中… ${done}/${cycles} 周期`;
        }, period);
    }
    private clearLoop(): void {
        if (this.loopTimer !== -1) {
            clearInterval(this.loopTimer);
            this.loopTimer = -1;
        }
    }
    /**
     * 长呼噜：H7 定稿参数（连续 800 + 脉冲 400）分段续播。
     * 12s ≈ 10 个周期、24s ≈ 20 个周期。
     */
    private playLongPurr(seconds: number, label: string): void {
        const periodMs: number = 1200;
        const cycles: number = Math.round(seconds * 1000 / periodMs);
        this.playLoop(800, 400, cycles, label);
    }
    // ==========================================================================
    // F9 长跑测试：功耗 / 温升 / 佩戴不适
    // ==========================================================================
    // 用法：选条件 A/B/C/D 与时长 5/15/30min → 开始 F9。
    //   开始后自动保持亮屏、每 30s 读 batteryInfo.batterySOC 并打 console 日志；
    //   同时用外部测温工具/主观量表人工记录温度与不适评分。
    // 目的：用条件 A 作空载基线，与 B/C/D 相减得到「振动/全链路/极限压力」
    //      带来的额外耗电；另外观察温升与佩戴感受（F9 调研方案）。
    // 注意：亮屏会让功耗高于息屏理想场景，但各条件屏幕状态一致，可做对照；
    //      完整采样数据通过 hdc 抓 TAG=F9 的 console 日志，UI 只显示最近 3 条。
    /** F9 运行中禁止触发手动测试，避免污染功耗/温升数据 */
    private f9BlockManual(): boolean {
        if (this.f9Running) {
            this.f9Status = 'F9 运行中，请先停止 F9';
            return true;
        }
        return false;
    }
    private f9FmtTime(sec: number): string {
        const total: number = Math.max(0, Math.floor(sec));
        const m: number = Math.floor(total / 60);
        const s: number = total % 60;
        const mm: string = m < 10 ? `0${m}` : `${m}`;
        const ss: string = s < 10 ? `0${s}` : `${s}`;
        return `${mm}:${ss}`;
    }
    private f9ModeLabel(): string {
        for (let i: number = 0; i < F9_MODES.length; i++) {
            if (F9_MODES[i].key === this.f9Mode) {
                return F9_MODES[i].label;
            }
        }
        return this.f9Mode;
    }
    private f9ModeDesc(): string {
        for (let i: number = 0; i < F9_MODES.length; i++) {
            if (F9_MODES[i].key === this.f9Mode) {
                return F9_MODES[i].desc;
            }
        }
        return '';
    }
    /** 长跑期间保持亮屏（避免手表自动熄屏导致 JS 定时器暂停/分段续播中断） */
    private setKeepScreenOn(keep: boolean): void {
        try {
            const ctx: common.UIAbilityContext = this.getUIContext().getHostContext() as common.UIAbilityContext;
            window.getLastWindow(ctx).then((win: window.Window): void => {
                win.setWindowKeepScreenOn(keep).catch((err: BusinessError): void => {
                    console.info(`${F9_TAG} keepScreenOn=${keep} failed code=${err.code}`);
                });
            }).catch((err: BusinessError): void => {
                console.info(`${F9_TAG} getLastWindow failed code=${err.code}`);
            });
        }
        catch (err) {
            const e: BusinessError = err as BusinessError;
            console.info(`${F9_TAG} setKeepScreenOn exception code=${e.code}`);
        }
    }
    private clearF9Timers(): void {
        if (this.f9TickTimer !== -1) {
            clearInterval(this.f9TickTimer);
            this.f9TickTimer = -1;
        }
        if (this.f9VibTimer !== -1) {
            clearInterval(this.f9VibTimer);
            this.f9VibTimer = -1;
        }
    }
    /** 停振动但不覆盖状态文案（F9/组件销毁/切页签共用） */
    private f9StopVibQuietly(): void {
        try {
            vibrator.stopVibration().catch((err: BusinessError): void => {
                console.info(`${F9_TAG} stopVibration failed code=${err.code}`);
            });
        }
        catch (err) {
            const e: BusinessError = err as BusinessError;
            console.info(`${F9_TAG} stopVibration exception code=${e.code}`);
        }
    }
    /** 记录一次 SOC 采样：UI 显示最近 3 条，完整数据写入 console（TAG=F9） */
    private appendF9Sample(session: number, elapsedSec: number): void {
        if (this.f9RunId !== session) {
            return;
        }
        const soc: number = batteryInfo.batterySOC;
        this.f9NowSoc = soc;
        this.f9LastSampleSec = elapsedSec;
        const line: string = `${this.f9FmtTime(elapsedSec)}  SOC ${soc}%`;
        this.f9Samples.push(line);
        const startIdx: number = Math.max(0, this.f9Samples.length - 3);
        let tail: string = '';
        for (let i: number = startIdx; i < this.f9Samples.length; i++) {
            tail += (i > startIdx ? '\n' : '') + this.f9Samples[i];
        }
        this.f9LogText = tail;
        // CSV 行方便 hdc 日志过滤/导出：F9,MODE=B,T=30,SOC=78,START_SOC=80,MIN=5
        console.info(`${F9_TAG},MODE=${this.f9Mode},T=${elapsedSec},SOC=${soc},START_SOC=${this.f9StartSoc},MIN=${this.f9Minutes}`);
    }
    private startF9(): void {
        if (this.f9Running || !this.active) {
            return;
        }
        // 停掉手动测试的定时续播（400+800×3 / 长呼噜等）
        this.clearLoop();
        this.f9RunId += 1;
        const session: number = this.f9RunId;
        this.clearF9Timers();
        if (this.f9Audio !== null) {
            this.f9Audio.stop();
        }
        this.f9Samples = [];
        this.f9LogText = '';
        this.f9Summary = '';
        this.f9Note = '';
        this.f9Elapsed = 0;
        this.f9GoalSec = this.f9Minutes * 60;
        this.f9StartMs = Date.now();
        this.f9StartSoc = batteryInfo.batterySOC;
        this.f9NowSoc = this.f9StartSoc;
        this.f9LastSampleSec = -1;
        this.f9Running = true;
        this.f9Status = `${this.f9ModeLabel()} 进行中 · ${this.f9Minutes}min`;
        this.appendF9Sample(session, 0);
        this.setKeepScreenOn(true);
        // 先停干净残留的手动振动，等 stop 回来再开始 F9，避免 stop/start 竞态
        try {
            vibrator.stopVibration().then((): void => {
                if (this.f9RunId !== session || !this.f9Running) {
                    return;
                }
                this.beginF9Run(session);
            }).catch((err: BusinessError): void => {
                if (this.f9RunId !== session || !this.f9Running) {
                    return;
                }
                console.info(`${F9_TAG} pre-stop failed code=${err.code}`);
                this.beginF9Run(session);
            });
        }
        catch (err) {
            const e: BusinessError = err as BusinessError;
            console.info(`${F9_TAG} pre-stop exception code=${e.code}`);
            if (this.f9RunId === session && this.f9Running) {
                this.beginF9Run(session);
            }
        }
    }
    /** stop 完成后的真正起跑：按条件启动振动/声音/动画，并挂 1s 计时器 */
    private beginF9Run(session: number): void {
        if (this.f9RunId !== session || !this.f9Running) {
            return;
        }
        if (this.f9Mode === 'C') {
            // 全链路：动画从头播，与振动/声音相位对齐
            this.f9AnimRestart += 1;
        }
        if (this.f9Mode === 'B' || this.f9Mode === 'C') {
            this.f9StartPurrCycle(session);
            this.f9VibTimer = setInterval((): void => {
                if (this.f9RunId !== session || !this.f9Running) {
                    return;
                }
                this.f9StartPurrCycle(session);
            }, PURR_PERIOD_MS);
            if (this.f9Mode === 'C') {
                if (this.f9Audio === null) {
                    this.f9Audio = new SnoreAudioPlayer();
                }
                this.f9Audio.start((message: string): void => {
                    if (this.f9RunId !== session) {
                        return;
                    }
                    this.f9Note = message;
                    console.info(`${F9_TAG} audio: ${message}`);
                });
            }
        }
        else if (this.f9Mode === 'D') {
            this.f9StartStressSegment(session);
            this.f9VibTimer = setInterval((): void => {
                if (this.f9RunId !== session || !this.f9Running) {
                    return;
                }
                this.f9StartStressSegment(session);
            }, F9_STRESS_SEG_MS);
        }
        // A 空载：只计时 + SOC 采样，不启动振动/声音/动画
        this.f9TickTimer = setInterval((): void => {
            if (this.f9RunId !== session || !this.f9Running) {
                return;
            }
            this.onF9Tick(session);
        }, 1000);
    }
    private onF9Tick(session: number): void {
        if (this.f9RunId !== session || !this.f9Running) {
            return;
        }
        const elapsed: number = Math.floor((Date.now() - this.f9StartMs) / 1000);
        if (elapsed >= this.f9GoalSec) {
            this.f9Elapsed = this.f9GoalSec;
            if (this.f9LastSampleSec !== this.f9GoalSec) {
                this.appendF9Sample(session, this.f9GoalSec);
            }
            this.finishF9(session);
            return;
        }
        this.f9Elapsed = elapsed;
        if (elapsed - this.f9LastSampleSec >= F9_SAMPLE_SEC) {
            this.appendF9Sample(session, elapsed);
        }
    }
    /** B/C：单周期呼噜振动（4 个事件），每 1200ms 由定时器续播 */
    private f9StartPurrCycle(session: number): void {
        try {
            const builder: vibrator.VibratorPatternBuilder = new vibrator.VibratorPatternBuilder();
            const options: vibrator.ContinuousParam = { intensity: PURR_INTENSITY, frequency: PURR_FREQUENCY };
            builder.addContinuousEvent(0, PURR_INHALE_MS, options);
            for (let t: number = 0; t + PURR_PULSE_MS <= PURR_EXHALE_MS; t += PURR_PULSE_PERIOD_MS) {
                builder.addContinuousEvent(PURR_INHALE_MS + t, PURR_PULSE_MS, options);
            }
            const pattern: vibrator.VibratorPattern = builder.build();
            const effect: vibrator.VibrateFromPattern = { type: 'pattern', pattern: pattern };
            vibrator.startVibration(effect, { usage: 'unknown' }).catch((err: BusinessError): void => {
                if (this.f9RunId !== session) {
                    return;
                }
                this.failF9(session, `振动失败 code=${err.code} ${err.message}`);
            });
        }
        catch (err) {
            const e: BusinessError = err as BusinessError;
            this.failF9(session, `振动异常 code=${e.code} ${e.message}`);
        }
    }
    /** D：连续 5s 满占空振动，每 5s 续一段（单段 5000ms 为 API 上限） */
    private f9StartStressSegment(session: number): void {
        try {
            const builder: vibrator.VibratorPatternBuilder = new vibrator.VibratorPatternBuilder();
            const options: vibrator.ContinuousParam = { intensity: PURR_INTENSITY, frequency: PURR_FREQUENCY };
            builder.addContinuousEvent(0, F9_STRESS_SEG_MS, options);
            const pattern: vibrator.VibratorPattern = builder.build();
            const effect: vibrator.VibrateFromPattern = { type: 'pattern', pattern: pattern };
            vibrator.startVibration(effect, { usage: 'unknown' }).catch((err: BusinessError): void => {
                if (this.f9RunId !== session) {
                    return;
                }
                this.failF9(session, `连续振动失败 code=${err.code} ${err.message}`);
            });
        }
        catch (err) {
            const e: BusinessError = err as BusinessError;
            this.failF9(session, `连续振动异常 code=${e.code} ${e.message}`);
        }
    }
    /** 清理 F9 运行资源；不改写已完成/已停止的摘要 */
    private stopF9Runtime(): void {
        this.f9RunId += 1;
        this.clearF9Timers();
        if (this.f9Audio !== null) {
            this.f9Audio.stop();
        }
        this.setKeepScreenOn(false);
        this.f9Running = false;
        this.f9StopVibQuietly();
    }
    private finishF9(session: number): void {
        if (this.f9RunId !== session) {
            return;
        }
        const startSoc: number = this.f9StartSoc;
        const endSoc: number = this.f9NowSoc;
        const elapsed: number = this.f9GoalSec;
        this.stopF9Runtime();
        this.f9Elapsed = elapsed;
        this.f9Status = `F9 完成 · ${this.f9ModeLabel()} ${this.f9Minutes}min`;
        this.f9Summary = `时长 ${this.f9FmtTime(elapsed)} · SOC ${startSoc}% → ${endSoc}%（${endSoc - startSoc}%）`;
        // DONE 行汇总，便于直接看起止 SOC
        console.info(`${F9_TAG},DONE,MODE=${this.f9Mode},MIN=${this.f9Minutes},ELAPSED=${elapsed},START_SOC=${startSoc},END_SOC=${endSoc}`);
    }
    private failF9(session: number, message: string): void {
        if (this.f9RunId !== session) {
            return;
        }
        console.info(`${F9_TAG} FAIL ${message}`);
        const elapsed: number = Math.min(this.f9GoalSec, Math.max(0, Math.floor((Date.now() - this.f9StartMs) / 1000)));
        this.f9Elapsed = elapsed;
        this.stopF9Runtime();
        this.f9Note = message;
        this.f9Status = `F9 失败停止 · ${this.f9ModeLabel()}`;
        this.f9Summary = `已运行 ${this.f9FmtTime(elapsed)} · ${message}`;
        console.info(`${F9_TAG},FAIL,MODE=${this.f9Mode},ELAPSED=${elapsed},MSG=${message}`);
    }
    /** 手动停止或切页签停止 */
    private stopF9(label: string): void {
        if (!this.f9Running) {
            this.f9Status = 'F9 未在运行';
            return;
        }
        const elapsed: number = Math.min(this.f9GoalSec, Math.max(0, Math.floor((Date.now() - this.f9StartMs) / 1000)));
        const startSoc: number = this.f9StartSoc;
        const endSoc: number = batteryInfo.batterySOC;
        this.f9NowSoc = endSoc;
        this.f9Elapsed = elapsed;
        this.stopF9Runtime();
        this.f9Status = label;
        this.f9Summary = `已运行 ${this.f9FmtTime(elapsed)} · SOC ${startSoc}% → ${endSoc}%（${endSoc - startSoc}%）`;
        console.info(`${F9_TAG},STOP,MODE=${this.f9Mode},ELAPSED=${elapsed},START_SOC=${startSoc},END_SOC=${endSoc}`);
    }
    /** 渐强：10% → 100% */
    private curveRising(): vibrator.VibratorCurvePoint[] {
        const points: vibrator.VibratorCurvePoint[] = [
            { time: 0, intensity: 0.1 },
            { time: 400, intensity: 0.35 },
            { time: 800, intensity: 0.65 },
            { time: 1200, intensity: 1.0 }
        ];
        return points;
    }
    /** 渐弱：100% → 10% */
    private curveFalling(): vibrator.VibratorCurvePoint[] {
        const points: vibrator.VibratorCurvePoint[] = [
            { time: 0, intensity: 1.0 },
            { time: 400, intensity: 0.65 },
            { time: 800, intensity: 0.35 },
            { time: 1200, intensity: 0.1 }
        ];
        return points;
    }
    /** 起伏（呼噜雏形）：强弱交替两次 */
    private curveWave(): vibrator.VibratorCurvePoint[] {
        const points: vibrator.VibratorCurvePoint[] = [
            { time: 0, intensity: 0.15 },
            { time: 300, intensity: 1.0 },
            { time: 600, intensity: 0.15 },
            { time: 900, intensity: 1.0 },
            { time: 1200, intensity: 0.15 }
        ];
        return points;
    }
    /** 自定义振动不能按模式停，只能用无参版本一次停干净 */
    private stopAll(): void {
        this.clearLoop();
        if (this.f9Running) {
            this.stopF9('F9 已停止');
        }
        vibrator.stopVibration().then((): void => {
            this.status = '已停止';
        }).catch((err: BusinessError): void => {
            this.status = `停止失败 code=${err.code} ${err.message}`;
        });
    }
    // ==========================================================================
    // UI
    // ==========================================================================
    initialRender() {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Scroll.create();
            Scroll.width('100%');
            Scroll.height('100%');
            Scroll.backgroundColor(Color.White);
            Scroll.scrollBar(BarState.Off);
        }, Scroll);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create({ space: 6 });
            Column.width('100%');
            Column.padding(12);
            Column.alignItems(HorizontalAlign.Start);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('震动测试');
            Text.fontSize(14);
            Text.fontWeight(FontWeight.Medium);
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('点下面每一行可以试听该预置效果');
            Text.fontSize(9);
            Text.fontColor('#999999');
            Text.width('100%');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // ==========================================================================
            // F9 长跑测试 UI：功耗 / 温升 / 佩戴不适
            // ==========================================================================
            Column.create({ space: 4 });
            // ==========================================================================
            // F9 长跑测试 UI：功耗 / 温升 / 佩戴不适
            // ==========================================================================
            Column.width('100%');
            // ==========================================================================
            // F9 长跑测试 UI：功耗 / 温升 / 佩戴不适
            // ==========================================================================
            Column.padding(8);
            // ==========================================================================
            // F9 长跑测试 UI：功耗 / 温升 / 佩戴不适
            // ==========================================================================
            Column.borderRadius(6);
            // ==========================================================================
            // F9 长跑测试 UI：功耗 / 温升 / 佩戴不适
            // ==========================================================================
            Column.backgroundColor('#EEF4FF');
            // ==========================================================================
            // F9 长跑测试 UI：功耗 / 温升 / 佩戴不适
            // ==========================================================================
            Column.alignItems(HorizontalAlign.Start);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('F9 长跑（功耗 / 温升 / 不适）');
            Text.fontSize(11);
            Text.fontWeight(FontWeight.Medium);
            Text.width('100%');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(this.f9ModeDesc());
            Text.fontSize(9);
            Text.fontColor('#666666');
            Text.width('100%');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // 条件选择：A 空载 / B 仅振动 / C 全链路 / D 连续压力
            Row.create({ space: 4 });
            // 条件选择：A 空载 / B 仅振动 / C 全链路 / D 连续压力
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            ForEach.create();
            const forEachItemGenFunction = _item => {
                const item = _item;
                this.observeComponentCreation2((elmtId, isInitialRender) => {
                    Button.createWithLabel(item.label);
                    Button.layoutWeight(1);
                    Button.height(28);
                    Button.fontSize(9);
                    Button.padding(0);
                    Button.backgroundColor(this.f9Mode === item.key ? '#0A59F7' : '#F0F0F0');
                    Button.fontColor(this.f9Mode === item.key ? Color.White : Color.Black);
                    Button.onClick((): void => {
                        if (!this.f9Running) {
                            this.f9Mode = item.key;
                        }
                    });
                }, Button);
                Button.pop();
            };
            this.forEachUpdateFunction(elmtId, F9_MODES, forEachItemGenFunction, (item: F9ModeItem): string => item.key, false, false);
        }, ForEach);
        ForEach.pop();
        // 条件选择：A 空载 / B 仅振动 / C 全链路 / D 连续压力
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // 时长选择：5 / 15 / 30 分钟
            Row.create({ space: 4 });
            // 时长选择：5 / 15 / 30 分钟
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            ForEach.create();
            const forEachItemGenFunction = _item => {
                const m = _item;
                this.observeComponentCreation2((elmtId, isInitialRender) => {
                    Button.createWithLabel(`${m}min`);
                    Button.layoutWeight(1);
                    Button.height(26);
                    Button.fontSize(9);
                    Button.padding(0);
                    Button.backgroundColor(this.f9Minutes === m ? '#E8F0FE' : '#F0F0F0');
                    Button.fontColor(this.f9Minutes === m ? '#0A59F7' : '#333333');
                    Button.onClick((): void => {
                        if (!this.f9Running) {
                            this.f9Minutes = m;
                        }
                    });
                }, Button);
                Button.pop();
            };
            this.forEachUpdateFunction(elmtId, F9_DURATIONS, forEachItemGenFunction, (m: number): string => `f9m${m}`, false, false);
        }, ForEach);
        ForEach.pop();
        // 时长选择：5 / 15 / 30 分钟
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // 开始 / 停止
            Row.create({ space: 6 });
            // 开始 / 停止
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel(this.f9Running ? 'F9 进行中…' : '开始 F9');
            Button.layoutWeight(1);
            Button.height(30);
            Button.fontSize(10);
            Button.padding(0);
            Button.backgroundColor(this.f9Running ? '#B8C4D9' : '#0A59F7');
            Button.fontColor(Color.White);
            Button.onClick((): void => {
                this.startF9();
            });
        }, Button);
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('停止 F9');
            Button.layoutWeight(1);
            Button.height(30);
            Button.fontSize(10);
            Button.padding(0);
            Button.backgroundColor('#F0F0F0');
            Button.fontColor('#E84026');
            Button.onClick((): void => {
                this.stopF9('F9 手动停止');
            });
        }, Button);
        Button.pop();
        // 开始 / 停止
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            // C 全链路才显示动画（与呼噜页相同的睡猫素材）
            if (this.f9Mode === 'C') {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Column.create({ space: 2 });
                        Column.width('100%');
                        Column.padding({ top: 2, bottom: 2 });
                        Column.borderRadius(8);
                        Column.backgroundColor('#FFFFFF');
                    }, Column);
                    {
                        this.observeComponentCreation2((elmtId, isInitialRender) => {
                            if (isInitialRender) {
                                let componentCall = new PetLottie(this, {
                                    petPath: PURR_CAT_ANIM_PATH,
                                    petSize: 112,
                                    playing: this.f9Running && this.active,
                                    speed: PURR_ANIM_SPEED,
                                    restartTick: this.f9AnimRestart
                                }, undefined, elmtId, () => { }, { page: "entry/src/main/ets/component/VibrationProbe.ets", line: 956, col: 15 });
                                ViewPU.create(componentCall);
                                let paramsLambda = () => {
                                    return {
                                        petPath: PURR_CAT_ANIM_PATH,
                                        petSize: 112,
                                        playing: this.f9Running && this.active,
                                        speed: PURR_ANIM_SPEED,
                                        restartTick: this.f9AnimRestart
                                    };
                                };
                                componentCall.paramsGenerator_ = paramsLambda;
                            }
                            else {
                                this.updateStateVarsOfChildByElmtId(elmtId, {
                                    petPath: PURR_CAT_ANIM_PATH,
                                    petSize: 112,
                                    playing: this.f9Running && this.active,
                                    speed: PURR_ANIM_SPEED,
                                    restartTick: this.f9AnimRestart
                                });
                            }
                        }, { name: "PetLottie" });
                    }
                    Column.pop();
                });
            }
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(this.f9Running
                ? `${this.f9ModeLabel()} · ${this.f9FmtTime(this.f9Elapsed)} / ${this.f9FmtTime(this.f9GoalSec)}`
                : this.f9Status);
            Text.fontSize(10);
            Text.fontWeight(FontWeight.Medium);
            Text.fontColor(this.f9Status.indexOf('失败') >= 0 ? '#E84026' : '#333333');
            Text.width('100%');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(this.f9Running
                ? `SOC ${this.f9StartSoc}% → 当前 ${this.f9NowSoc}% · 每 ${F9_SAMPLE_SEC}s 采样`
                : this.f9Summary);
            Text.fontSize(9);
            Text.fontColor('#666666');
            Text.width('100%');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            if (this.f9LogText.length > 0) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create(this.f9LogText);
                        Text.fontSize(9);
                        Text.fontColor('#888888');
                        Text.width('100%');
                    }, Text);
                    Text.pop();
                });
            }
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            If.create();
            if (this.f9Note.length > 0) {
                this.ifElseBranchUpdateFunction(0, () => {
                    this.observeComponentCreation2((elmtId, isInitialRender) => {
                        Text.create(this.f9Note);
                        Text.fontSize(9);
                        Text.fontColor('#E84026');
                        Text.width('100%');
                    }, Text);
                    Text.pop();
                });
            }
            else {
                this.ifElseBranchUpdateFunction(1, () => {
                });
            }
        }, If);
        If.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('开始后自动保持亮屏；每 30s 读 SOC 并写入 TAG=F9 日志（hdc 抓完整数据）。温度用外部测温，不适评分/皮肤情况手工记录。');
            Text.fontSize(8);
            Text.fontColor('#AAAAAA');
            Text.width('100%');
        }, Text);
        Text.pop();
        // ==========================================================================
        // F9 长跑测试 UI：功耗 / 温升 / 佩戴不适
        // ==========================================================================
        Column.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // ---------- 能力自检（可点击试听） ----------
            Column.create({ space: 2 });
            // ---------- 能力自检（可点击试听） ----------
            Column.width('100%');
            // ---------- 能力自检（可点击试听） ----------
            Column.padding(8);
            // ---------- 能力自检（可点击试听） ----------
            Column.borderRadius(6);
            // ---------- 能力自检（可点击试听） ----------
            Column.backgroundColor('#F5F5F5');
            // ---------- 能力自检（可点击试听） ----------
            Column.alignItems(HorizontalAlign.Start);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(this.hdText);
            Text.fontSize(10);
            Text.fontColor('#333333');
            Text.width('100%');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            ForEach.create();
            const forEachItemGenFunction = (_item, i: number) => {
                const line = _item;
                this.observeComponentCreation2((elmtId, isInitialRender) => {
                    Row.create({ space: 4 });
                    Row.width('100%');
                    Row.height(18);
                    Row.onClick((): void => {
                        this.playEffect(OFFICIAL_EFFECTS[i]);
                    });
                }, Row);
                this.observeComponentCreation2((elmtId, isInitialRender) => {
                    Text.create(line);
                    Text.fontSize(10);
                    Text.fontColor(line.charAt(0) === '✓' ? '#0A59F7' : '#999999');
                    Text.layoutWeight(1);
                }, Text);
                Text.pop();
                this.observeComponentCreation2((elmtId, isInitialRender) => {
                    Text.create(line.charAt(0) === '✓' ? '点击试听' : '不支持');
                    Text.fontSize(9);
                    Text.fontColor(line.charAt(0) === '✓' ? '#0A59F7' : '#CCCCCC');
                }, Text);
                Text.pop();
                Row.pop();
            };
            this.forEachUpdateFunction(elmtId, this.effectLines, forEachItemGenFunction, (line: string, i: number): string => `${i}_${line}`, true, true);
        }, ForEach);
        ForEach.pop();
        // ---------- 能力自检（可点击试听） ----------
        Column.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // ---------- 短震（time） ----------
            Text.create('单次短震（time）');
            // ---------- 短震（time） ----------
            Text.fontSize(10);
            // ---------- 短震（time） ----------
            Text.fontColor('#666666');
        }, Text);
        // ---------- 短震（time） ----------
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create({ space: 6 });
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            ForEach.create();
            const forEachItemGenFunction = _item => {
                const ms = _item;
                this.observeComponentCreation2((elmtId, isInitialRender) => {
                    Button.createWithLabel(`${ms}ms`);
                    Button.layoutWeight(1);
                    Button.height(28);
                    Button.fontSize(10);
                    Button.padding(0);
                    Button.backgroundColor('#F0F0F0');
                    Button.fontColor(Color.Black);
                    Button.onClick((): void => {
                        this.playTime(ms);
                    });
                }, Button);
                Button.pop();
            };
            this.forEachUpdateFunction(elmtId, SHORT_MS, forEachItemGenFunction, (ms: number): string => `s${ms}`, false, false);
        }, ForEach);
        ForEach.pop();
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // ---------- 时长档位（time） ----------
            Text.create('时长档位（time）');
            // ---------- 时长档位（time） ----------
            Text.fontSize(10);
            // ---------- 时长档位（time） ----------
            Text.fontColor('#666666');
        }, Text);
        // ---------- 时长档位（time） ----------
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create({ space: 6 });
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            ForEach.create();
            const forEachItemGenFunction = _item => {
                const ms = _item;
                this.observeComponentCreation2((elmtId, isInitialRender) => {
                    Button.createWithLabel(ms >= 1000 ? `${ms / 1000}s` : `${ms}ms`);
                    Button.layoutWeight(1);
                    Button.height(28);
                    Button.fontSize(10);
                    Button.padding(0);
                    Button.backgroundColor('#F0F0F0');
                    Button.fontColor(Color.Black);
                    Button.onClick((): void => {
                        this.playTime(ms);
                    });
                }, Button);
                Button.pop();
            };
            this.forEachUpdateFunction(elmtId, LONG_MS, forEachItemGenFunction, (ms: number): string => `l${ms}`, false, false);
        }, ForEach);
        ForEach.pop();
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // ---------- 连续振动（pattern） ----------
            Text.create('连续振动（pattern）');
            // ---------- 连续振动（pattern） ----------
            Text.fontSize(10);
            // ---------- 连续振动（pattern） ----------
            Text.fontColor('#666666');
        }, Text);
        // ---------- 连续振动（pattern） ----------
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create({ space: 6 });
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            ForEach.create();
            const forEachItemGenFunction = _item => {
                const ms = _item;
                this.observeComponentCreation2((elmtId, isInitialRender) => {
                    Button.createWithLabel(`${ms / 1000}s`);
                    Button.layoutWeight(1);
                    Button.height(28);
                    Button.fontSize(10);
                    Button.padding(0);
                    Button.backgroundColor('#E8F0FE');
                    Button.fontColor('#0A59F7');
                    Button.onClick((): void => {
                        this.playContinuous(ms, this.intensity, this.frequency, '连续');
                    });
                }, Button);
                Button.pop();
            };
            this.forEachUpdateFunction(elmtId, CONTINUOUS_MS, forEachItemGenFunction, (ms: number): string => `c${ms}`, false, false);
        }, ForEach);
        ForEach.pop();
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // ---------- 强度 / 频率滑杆 ----------
            Row.create({ space: 6 });
            // ---------- 强度 / 频率滑杆 ----------
            Row.width('100%');
            // ---------- 强度 / 频率滑杆 ----------
            Row.height(26);
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('强度');
            Text.fontSize(10);
            Text.fontColor('#666666');
            Text.width(24);
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Slider.create({ value: this.intensity, min: 0, max: 100, step: 5, style: SliderStyle.OutSet });
            Slider.layoutWeight(1);
            Slider.selectedColor('#0A59F7');
            Slider.onChange((value: number): void => {
                this.intensity = Math.round(value);
            });
        }, Slider);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(`${this.intensity}`);
            Text.fontSize(10);
            Text.fontColor('#333333');
            Text.width(24);
        }, Text);
        Text.pop();
        // ---------- 强度 / 频率滑杆 ----------
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create({ space: 6 });
            Row.width('100%');
            Row.height(26);
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('频率');
            Text.fontSize(10);
            Text.fontColor('#666666');
            Text.width(24);
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Slider.create({ value: this.frequency, min: 0, max: 100, step: 5, style: SliderStyle.OutSet });
            Slider.layoutWeight(1);
            Slider.selectedColor('#0A59F7');
            Slider.onChange((value: number): void => {
                this.frequency = Math.round(value);
            });
        }, Slider);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(`${this.frequency}`);
            Text.fontSize(10);
            Text.fontColor('#333333');
            Text.width(24);
        }, Text);
        Text.pop();
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel(`按当前 I=${this.intensity} F=${this.frequency} 振 1s`);
            Button.width('100%');
            Button.height(30);
            Button.fontSize(11);
            Button.padding(0);
            Button.backgroundColor('#0A59F7');
            Button.fontColor(Color.White);
            Button.onClick((): void => {
                this.playContinuous(1000, this.intensity, this.frequency, '当前参数');
            });
        }, Button);
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // ---------- 强度对比 ----------
            Text.create('强度对比（1s，F=55）');
            // ---------- 强度对比 ----------
            Text.fontSize(10);
            // ---------- 强度对比 ----------
            Text.fontColor('#666666');
        }, Text);
        // ---------- 强度对比 ----------
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create({ space: 6 });
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            ForEach.create();
            const forEachItemGenFunction = _item => {
                const v = _item;
                this.observeComponentCreation2((elmtId, isInitialRender) => {
                    Button.createWithLabel(`I=${v}`);
                    Button.layoutWeight(1);
                    Button.height(28);
                    Button.fontSize(10);
                    Button.padding(0);
                    Button.backgroundColor('#F0F0F0');
                    Button.fontColor(Color.Black);
                    Button.onClick((): void => {
                        this.playContinuous(1000, v, 55, `强度${v}`);
                    });
                }, Button);
                Button.pop();
            };
            this.forEachUpdateFunction(elmtId, INTENSITY_STEPS, forEachItemGenFunction, (v: number): string => `i${v}`, false, false);
        }, ForEach);
        ForEach.pop();
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // ---------- 频率对比 ----------
            Text.create('频率对比（1s，I=80）');
            // ---------- 频率对比 ----------
            Text.fontSize(10);
            // ---------- 频率对比 ----------
            Text.fontColor('#666666');
        }, Text);
        // ---------- 频率对比 ----------
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create({ space: 6 });
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            ForEach.create();
            const forEachItemGenFunction = _item => {
                const v = _item;
                this.observeComponentCreation2((elmtId, isInitialRender) => {
                    Button.createWithLabel(`F=${v}`);
                    Button.layoutWeight(1);
                    Button.height(28);
                    Button.fontSize(10);
                    Button.padding(0);
                    Button.backgroundColor('#F0F0F0');
                    Button.fontColor(Color.Black);
                    Button.onClick((): void => {
                        this.playContinuous(1000, 80, v, `频率${v}`);
                    });
                }, Button);
                Button.pop();
            };
            this.forEachUpdateFunction(elmtId, FREQ_STEPS, forEachItemGenFunction, (v: number): string => `f${v}`, false, false);
        }, ForEach);
        ForEach.pop();
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // ---------- 曲线（呼噜雏形） ----------
            Text.create('曲线测试（1.2s，强弱变化）');
            // ---------- 曲线（呼噜雏形） ----------
            Text.fontSize(10);
            // ---------- 曲线（呼噜雏形） ----------
            Text.fontColor('#666666');
        }, Text);
        // ---------- 曲线（呼噜雏形） ----------
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create({ space: 6 });
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('渐强');
            Button.layoutWeight(1);
            Button.height(28);
            Button.fontSize(10);
            Button.padding(0);
            Button.backgroundColor('#FFF3E0');
            Button.fontColor('#B26A00');
            Button.onClick((): void => {
                this.playCurve(this.curveRising(), 1200, '渐强');
            });
        }, Button);
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('渐弱');
            Button.layoutWeight(1);
            Button.height(28);
            Button.fontSize(10);
            Button.padding(0);
            Button.backgroundColor('#FFF3E0');
            Button.fontColor('#B26A00');
            Button.onClick((): void => {
                this.playCurve(this.curveFalling(), 1200, '渐弱');
            });
        }, Button);
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('起伏');
            Button.layoutWeight(1);
            Button.height(28);
            Button.fontSize(10);
            Button.padding(0);
            Button.backgroundColor('#FFF3E0');
            Button.fontColor('#B26A00');
            Button.onClick((): void => {
                this.playCurve(this.curveWave(), 1200, '起伏');
            });
        }, Button);
        Button.pop();
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // ---------- 脉冲串（2s，脉宽 30ms） ----------
            Text.create('脉冲串（2s，脉宽30ms）');
            // ---------- 脉冲串（2s，脉宽 30ms） ----------
            Text.fontSize(10);
            // ---------- 脉冲串（2s，脉宽 30ms） ----------
            Text.fontColor('#666666');
        }, Text);
        // ---------- 脉冲串（2s，脉宽 30ms） ----------
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create({ space: 4 });
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            ForEach.create();
            const forEachItemGenFunction = _item => {
                const p = _item;
                this.observeComponentCreation2((elmtId, isInitialRender) => {
                    Button.createWithLabel(`P=${p}`);
                    Button.layoutWeight(1);
                    Button.height(26);
                    Button.fontSize(9);
                    Button.padding(0);
                    Button.backgroundColor('#E6F4EA');
                    Button.fontColor('#1E7B34');
                    Button.onClick((): void => {
                        this.playPulses(p, 2000, `脉冲${p}`);
                    });
                }, Button);
                Button.pop();
            };
            this.forEachUpdateFunction(elmtId, PULSE_PERIODS, forEachItemGenFunction, (p: number): string => `p${p}`, false, false);
        }, ForEach);
        ForEach.pop();
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // ---------- 振 / 停节奏（呼吸） ----------
            Text.create('振 / 停节奏');
            // ---------- 振 / 停节奏（呼吸） ----------
            Text.fontSize(10);
            // ---------- 振 / 停节奏（呼吸） ----------
            Text.fontColor('#666666');
        }, Text);
        // ---------- 振 / 停节奏（呼吸） ----------
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create({ space: 4 });
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('600/400×3');
            Button.layoutWeight(1);
            Button.height(26);
            Button.fontSize(9);
            Button.padding(0);
            Button.backgroundColor('#E6F4EA');
            Button.fontColor('#1E7B34');
            Button.onClick((): void => {
                this.playBreath(600, 400, 3, '慢呼噜');
            });
        }, Button);
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('400/200×5');
            Button.layoutWeight(1);
            Button.height(26);
            Button.fontSize(9);
            Button.padding(0);
            Button.backgroundColor('#E6F4EA');
            Button.fontColor('#1E7B34');
            Button.onClick((): void => {
                this.playBreath(400, 200, 5, '快呼噜');
            });
        }, Button);
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('800/600×3');
            Button.layoutWeight(1);
            Button.height(26);
            Button.fontSize(9);
            Button.padding(0);
            Button.backgroundColor('#E6F4EA');
            Button.fontColor('#1E7B34');
            Button.onClick((): void => {
                this.playBreath(800, 600, 3, '慢呼吸');
            });
        }, Button);
        Button.pop();
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // ---------- 混合呼吸：连续「嗡」+ 脉冲「哒」交替 ----------
            Text.create('混合呼吸（呼噜雏形）');
            // ---------- 混合呼吸：连续「嗡」+ 脉冲「哒」交替 ----------
            Text.fontSize(10);
            // ---------- 混合呼吸：连续「嗡」+ 脉冲「哒」交替 ----------
            Text.fontColor('#666666');
        }, Text);
        // ---------- 混合呼吸：连续「嗡」+ 脉冲「哒」交替 ----------
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create({ space: 4 });
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('600+600×3');
            Button.layoutWeight(1);
            Button.height(26);
            Button.fontSize(9);
            Button.padding(0);
            Button.backgroundColor('#F3E8FD');
            Button.fontColor('#6B3FA0');
            Button.onClick((): void => {
                this.playMixedBreath(600, 600, 3, '呼噜A');
            });
        }, Button);
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('800+400×3');
            Button.layoutWeight(1);
            Button.height(26);
            Button.fontSize(9);
            Button.padding(0);
            Button.backgroundColor('#F3E8FD');
            Button.fontColor('#6B3FA0');
            Button.onClick((): void => {
                this.playMixedBreath(800, 400, 3, '呼噜B');
            });
        }, Button);
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('400+800×3');
            Button.layoutWeight(1);
            Button.height(26);
            Button.fontSize(9);
            Button.padding(0);
            Button.backgroundColor('#F3E8FD');
            Button.fontColor('#6B3FA0');
            Button.onClick((): void => {
                // 21 个事件超过单次 pattern 上限，改成分段续播（每段 7 个事件）
                this.playLoop(400, 800, 3, '呼噜C');
            });
        }, Button);
        Button.pop();
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // ---------- 长时验证（H7 定稿参数循环） ----------
            Text.create('长时验证（连续 800 + 脉冲 400）');
            // ---------- 长时验证（H7 定稿参数循环） ----------
            Text.fontSize(10);
            // ---------- 长时验证（H7 定稿参数循环） ----------
            Text.fontColor('#666666');
        }, Text);
        // ---------- 长时验证（H7 定稿参数循环） ----------
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create({ space: 4 });
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('长呼噜 12s');
            Button.layoutWeight(1);
            Button.height(26);
            Button.fontSize(9);
            Button.padding(0);
            Button.backgroundColor('#FDE8E8');
            Button.fontColor('#A03A3A');
            Button.onClick((): void => {
                this.playLongPurr(12, '长呼噜');
            });
        }, Button);
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('长呼噜 24s');
            Button.layoutWeight(1);
            Button.height(26);
            Button.fontSize(9);
            Button.padding(0);
            Button.backgroundColor('#FDE8E8');
            Button.fontColor('#A03A3A');
            Button.onClick((): void => {
                this.playLongPurr(24, '长呼噜');
            });
        }, Button);
        Button.pop();
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('停止');
            Button.width('100%');
            Button.height(28);
            Button.fontSize(10);
            Button.padding(0);
            Button.backgroundColor('#F0F0F0');
            Button.fontColor('#E84026');
            Button.onClick((): void => {
                this.stopAll();
            });
        }, Button);
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // ---------- 状态 / 错误码 ----------
            Text.create(this.status);
            // ---------- 状态 / 错误码 ----------
            Text.fontSize(10);
            // ---------- 状态 / 错误码 ----------
            Text.fontColor(this.status.indexOf('失败') >= 0 || this.status.indexOf('异常') >= 0 ? '#E84026' : '#666666');
            // ---------- 状态 / 错误码 ----------
            Text.width('100%');
        }, Text);
        // ---------- 状态 / 错误码 ----------
        Text.pop();
        Column.pop();
        Scroll.pop();
    }
    rerender() {
        this.updateDirtyElements();
    }
}
