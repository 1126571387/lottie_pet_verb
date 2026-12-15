import audio from "@ohos:multimedia.audio";
import type { BusinessError } from "@ohos:base";
import { PURR_INHALE_MS, PURR_PERIOD_MS, PURR_PULSE_MS, PURR_PULSE_PERIOD_MS } from "@bundle:com.example.lottiepetverb/entry/ets/common/PurrConfig";
/** 合成呼噜音频采样率（Hz） */
const SAMPLE_RATE: number = 48000;
/** 一个周期总采样数（1.2s × 48000） */
const TOTAL_SAMPLES: number = Math.round(PURR_PERIOD_MS * SAMPLE_RATE / 1000);
/** 吸气段采样数（800ms） */
const INHALE_SAMPLES: number = Math.round(PURR_INHALE_MS * SAMPLE_RATE / 1000);
const TAG: string = 'SnoreAudio';
/**
 * 二阶双二阶滤波器（transposed direct form II）。
 * 'bp'：带通（共振峰）；'lp'：低通；'hp'：高通。
 */
class BiquadFilter {
    private b0: number = 0;
    private b1: number = 0;
    private b2: number = 0;
    private a1: number = 0;
    private a2: number = 0;
    private z1: number = 0;
    private z2: number = 0;
    constructor(kind: string, freq: number, q: number) {
        const w0: number = 2 * Math.PI * freq / SAMPLE_RATE;
        const alpha: number = Math.sin(w0) / (2 * q);
        const a0: number = 1 + alpha;
        const cosW: number = Math.cos(w0);
        if (kind === 'lp') {
            this.b0 = (1 - cosW) / 2 / a0;
            this.b1 = (1 - cosW) / a0;
            this.b2 = this.b0;
        }
        else if (kind === 'hp') {
            this.b0 = (1 + cosW) / 2 / a0;
            this.b1 = -(1 + cosW) / a0;
            this.b2 = this.b0;
        }
        else {
            this.b0 = alpha / a0;
            this.b1 = 0;
            this.b2 = -alpha / a0;
        }
        this.a1 = -2 * cosW / a0;
        this.a2 = (1 - alpha) / a0;
    }
    process(input: number): number {
        const output: number = this.b0 * input + this.z1;
        this.z1 = this.b1 * input - this.a1 * output + this.z2;
        this.z2 = this.b2 * input - this.a2 * output;
        return output;
    }
}
/**
 * 生成一个 1200ms 呼噜周期的单声道 PCM（16bit 小端，48kHz）。
 * 呼气脉冲的时间点与振动 pattern 完全一致：吸气 0–800ms，
 * 呼气 800ms 起每 150ms 一个 30ms 脉冲（800–830 / 950–980 / 1100–1130ms）。
 */
export function buildSnoreCycle(): Int16Array {
    // 吸气共振峰：从胸腔到鼻腔，weights 为该共振峰混合比例
    const inhaleFilters: BiquadFilter[] = [
        new BiquadFilter('bp', 240, 1.2),
        new BiquadFilter('bp', 560, 1.5),
        new BiquadFilter('bp', 1050, 1.7),
        new BiquadFilter('bp', 1700, 1.9),
        new BiquadFilter('bp', 2750, 1.8),
        new BiquadFilter('bp', 4200, 1.6)
    ];
    const inhaleWeights: number[] = [0.85, 1.25, 1.15, 0.55, 0.20, 0.06];
    // 呼气脉冲共振峰
    const exhaleFilters: BiquadFilter[] = [
        new BiquadFilter('bp', 330, 1.2),
        new BiquadFilter('bp', 760, 1.5),
        new BiquadFilter('bp', 1500, 1.8),
        new BiquadFilter('bp', 2600, 1.8)
    ];
    const exhaleWeights: number[] = [0.9, 1.05, 0.65, 0.20];
    // 总线低通去掉刺耳高频；高通只用于呼气喘气，避免低频直流进入脉冲
    const lowPass: BiquadFilter = new BiquadFilter('lp', 3600, 0.7);
    const highPass: BiquadFilter = new BiquadFilter('hp', 120, 0.7);
    const raw: number[] = [];
    // 32 位 LCG 白噪声：乘法结果 < 2^53，ArkTS 的 number 可精确表示
    let noiseSeed: number = 0x12345678;
    for (let i: number = 0; i < TOTAL_SAMPLES; i++) {
        noiseSeed = (noiseSeed * 1664525 + 1013904223) % 4294967296;
        const white: number = (noiseSeed % 16777216) / 8388608 - 1;
        const t: number = i / SAMPLE_RATE;
        if (i < INHALE_SAMPLES) {
            // 包络：65ms 起音 + 100ms 收尾 + 呼吸微微起伏
            const attack: number = Math.min(1, i / (0.065 * SAMPLE_RATE));
            const release: number = Math.min(1, (INHALE_SAMPLES - i) / (0.10 * SAMPLE_RATE));
            const env: number = Math.max(0, Math.min(attack, release));
            const progress: number = i / INHALE_SAMPLES;
            const swell: number = 0.78 + 0.22 * Math.sin(Math.PI * progress);
            // 27Hz 颤动门控：相位带慢速漂移，波形取半波后再软化，避免整齐的脉冲
            const flutterPhase: number = 2 * Math.PI * 27.0 * t
                + 0.55 * Math.sin(2 * Math.PI * 0.8 * t)
                + 0.25 * Math.sin(2 * Math.PI * 2.3 * t);
            const gateBase: number = Math.max(0, Math.sin(flutterPhase));
            const gate: number = Math.pow(gateBase, 0.7);
            // 白噪声过 6 个共振峰，得到粗粝的鼾声/呼噜共鸣
            let rough: number = 0;
            for (let k: number = 0; k < inhaleFilters.length; k++) {
                rough += inhaleFilters[k].process(white) * inhaleWeights[k];
            }
            // 72Hz 低频喉音：带 jitter 的 3 个谐波，受颤动门控
            const throbPhase: number = 2 * Math.PI * 72.0 * t
                + 0.8 * Math.sin(2 * Math.PI * 0.65 * t)
                + 0.3 * Math.sin(2 * Math.PI * 2.6 * t);
            const throb: number = Math.sin(throbPhase)
                + 0.5 * Math.sin(2 * throbPhase + 0.3)
                + 0.25 * Math.sin(3 * throbPhase + 0.9);
            // 低频呼吸起伏，让每次周期不完全像机器循环
            const irregular: number = 0.85 + 0.15 * Math.sin(2 * Math.PI * 3.1 * t + 0.4);
            const mixed: number = (rough * (0.18 + 0.82 * gate)
                + throb * gate * 0.08
                + white * 0.025) * env * swell * irregular;
            raw.push(lowPass.process(mixed));
        }
        else {
            // 呼气段：3 个短气脉冲，时间点与 P=150 / 脉宽 30ms 的振动完全对齐。
            // 共振峰始终运行（脉冲间隙让滤波尾音自然衰减），再由 env 切出 3 个脉冲。
            const te: number = (i - INHALE_SAMPLES) / SAMPLE_RATE;
            const offsetMs: number = (te * 1000) % PURR_PULSE_PERIOD_MS;
            let puff: number = 0;
            for (let k: number = 0; k < exhaleFilters.length; k++) {
                puff += exhaleFilters[k].process(white) * exhaleWeights[k];
            }
            puff += white * 0.12;
            const exhaleSignal: number = lowPass.process(highPass.process(puff));
            let s: number = 0;
            if (offsetMs < PURR_PULSE_MS) {
                const attack: number = Math.min(1, offsetMs / 4);
                const decay: number = Math.min(1, (PURR_PULSE_MS - offsetMs) / 10);
                const env: number = Math.max(0, Math.min(attack, decay));
                const flutter: number = 0.8 + 0.2 * Math.sin(2 * Math.PI * 28 * te + 0.5);
                s = exhaleSignal * env * flutter * 0.95;
            }
            raw.push(s);
        }
    }
    // 归一化到固定峰值：既保证音量足够（手表扬声器），又避免削波
    let peak: number = 0.000001;
    for (let i: number = 0; i < raw.length; i++) {
        const abs: number = Math.abs(raw[i]);
        if (abs > peak) {
            peak = abs;
        }
    }
    const gain: number = 0.86 / peak;
    const samples: Int16Array = new Int16Array(TOTAL_SAMPLES);
    for (let i: number = 0; i < samples.length; i++) {
        const clipped: number = Math.max(-1, Math.min(1, raw[i] * gain));
        samples[i] = Math.round(clipped * 32767);
    }
    return samples;
}
/**
 * 呼噜声实时播放器：循环写入合成 PCM，stop() 时释放 AudioRenderer。
 * 异步创建/启动期间若已被 stop()，用 token 丢弃迟到的回调。
 */
export class SnoreAudioPlayer {
    private samples: Int16Array | null = null;
    private renderer: audio.AudioRenderer | null = null;
    private callback: ((data: ArrayBuffer) => audio.AudioDataCallbackResult) | null = null;
    private position: number = 0;
    private token: number = 0;
    /** 开始循环播放；失败时通过 onError 返回带 code 的中文提示 */
    start(onError: (message: string) => void): void {
        this.stop();
        const token: number = this.token;
        const samples: Int16Array = this.samples !== null ? this.samples : buildSnoreCycle();
        this.samples = samples;
        this.position = 0;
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
                if (this.token !== token) {
                    renderer.release().catch((): void => {
                    });
                    return;
                }
                const callback = (data: ArrayBuffer): audio.AudioDataCallbackResult => {
                    return this.fillAudio(data, samples);
                };
                this.callback = callback;
                this.renderer = renderer;
                try {
                    renderer.on('writeData', callback);
                }
                catch (err) {
                    const e: BusinessError = err as BusinessError;
                    this.renderer = null;
                    this.callback = null;
                    renderer.release().catch((): void => {
                    });
                    if (this.token === token) {
                        onError(`声音不可用 code=${e.code}`);
                    }
                    return;
                }
                renderer.setVolume(0.8).catch((err: BusinessError): void => {
                    console.info(`${TAG} setVolume failed code=${err.code}`);
                });
                renderer.start().then((): void => {
                    console.info(`${TAG} started`);
                }).catch((err: BusinessError): void => {
                    if (this.token === token) {
                        onError(`声音启动失败 code=${err.code}`);
                    }
                });
            }).catch((err: BusinessError): void => {
                if (this.token === token) {
                    console.info(`${TAG} createAudioRenderer failed code=${err.code}`);
                    onError(`声音不可用 code=${err.code}`);
                }
            });
        }
        catch (err) {
            const e: BusinessError = err as BusinessError;
            console.info(`${TAG} start exception code=${e.code}`);
            if (this.token === token) {
                onError(`声音异常 code=${e.code}`);
            }
        }
    }
    /** 停止并释放渲染器；未完成的异步创建会自动作废 */
    stop(): void {
        this.token += 1;
        const renderer: audio.AudioRenderer | null = this.renderer;
        const callback = this.callback;
        this.renderer = null;
        this.callback = null;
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
    private fillAudio(data: ArrayBuffer, samples: Int16Array): audio.AudioDataCallbackResult {
        const out: Int16Array = new Int16Array(data);
        const length: number = samples.length;
        let pos: number = this.position;
        for (let i: number = 0; i < out.length; i++) {
            out[i] = samples[pos];
            pos = pos + 1;
            if (pos >= length) {
                pos = 0;
            }
        }
        this.position = pos;
        return audio.AudioDataCallbackResult.VALID;
    }
}
