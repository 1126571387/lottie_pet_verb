/**
 * ============================================================================
 * 呼噜联动页（F8：动画 + 振动 + 声音）
 * ============================================================================
 * 调研结论落地：
 *   1. 视觉：Sleeping_Cat_Snoring_Lottie_Animation_v1 (2).json
 *      原素材 180 帧 @60fps = 3s 一个呼吸周期；用 1.25x 播放（2.4s），
 *      刚好等于 2 个呼噜周期（1.2s × 2），动画与振动长期不漂移。
 *   2. 振动：H7 定稿 800（连续）+ 400（P=150 脉冲）× 3 个周期，约 3.6s；
 *      单段 pattern 只有 4 个事件（≤7），用 setInterval 每 1200ms 分段续播，
 *      绕开单次事件数上限（实测 15–19 个就报 14600101）。
 *   3. 声音：没有现成音频素材，用 AudioRenderer 实时合成「呼噜」：
 *      吸气段 = 白噪声过 6 个共振峰（240/560/1050/1700/2750/4200Hz）+ 27Hz
 *      颤动门控 + 72Hz 低频喉音（带轻微 jitter）+ 气噪；呼气段 = 与振动对齐的
 *      3 个 30ms 气脉冲（0 / 150 / 300ms）。噪声+共振峰比纯正弦更接近真实
 *      呼噜/鼾声，避免蜂鸣器式电子音色；整周期归一化到峰值 0.86。
 *
 * 交互：点猫咪或按钮开始；切走页签 / 退出页面会自动停振并释放音频。
 */
import { audio } from '@kit.AudioKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { vibrator } from '@kit.SensorServiceKit';
import { PetLottie } from './PetLottie';
import {
  PURR_ANIM_SPEED,
  PURR_CAT_ANIM_PATH,
  PURR_EXHALE_MS,
  PURR_FREQUENCY,
  PURR_INHALE_MS,
  PURR_INTENSITY,
  PURR_LONG_SECONDS,
  PURR_PERIOD_MS,
  PURR_PULSE_MS,
  PURR_PULSE_PERIOD_MS,
  PURR_SHORT_CYCLES,
  purrCyclesForSeconds
} from '../common/PurrConfig';
import { buildSnoreCycle } from '../common/SnoreSynth';

const TAG: string = 'PetPurrLab';

@Component
export struct PetPurrLab {
  /** 当前页是否可见（HomeSwiper 传入）；切走时自动停止呼噜，避免后台耗电 */
  @Prop @Watch('onActiveChange') active: boolean = true;

  /** 是否正在呼噜 */
  @State private purring: boolean = false;
  /** 声音开关（默认开；失败不影响振动与动画） */
  @State private soundOn: boolean = true;
  /** 顶部状态文案 */
  @State private status: string = '点猫咪或按钮开始呼噜';
  /** 附加说明（延迟 / 声音失败原因等） */
  @State private note: string = '';
  /** 已播放周期 / 总周期 */
  @State private doneCycles: number = 0;
  @State private totalCycles: number = 0;
  /** 重播动画触发器：每次开始呼噜重置到第 0 帧，保证相位对齐 */
  @State private animRestartTick: number = 0;
  /** 最近一次 startVibration 调用返回耗时（ms），仅作时序参考 */
  @State private latencyMs: number = -1;
  /** 当前时段名称（呼噜一下 / 长呼噜） */
  @State private label: string = '呼噜';

  // ---------- 运行态（不参与 UI 渲染） ----------
  /** 每次开始/停止都 +1，用来丢弃上一次会话迟到的 Promise 回调 */
  private runId: number = 0;
  /** 分段续播定时器，-1 表示未运行 */
  private loopTimer: number = -1;
  /** 预先生成的单周期 PCM 缓存 */
  private snoreSamples: Int16Array | null = null;
  /** 当前音频渲染器与回调 */
  private audioRenderer: audio.AudioRenderer | null = null;
  private audioCallback: ((data: ArrayBuffer) => audio.AudioDataCallbackResult) | null = null;
  /** 音频读取位置（在一个周期内循环） */
  private audioPos: number = 0;
  /** 音频会话令牌：异步创建/停止竞态时用来判断是否已过期 */
  private audioToken: number = 0;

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
    } else {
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
    } catch (err) {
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
    } catch (err) {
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
        } catch (err) {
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
    } catch (err) {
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
      } catch (err) {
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
    } else {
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

  build() {
    Scroll() {
      Column({ space: 8 }) {
        Text('呼噜联动')
          .fontSize(14)
          .fontWeight(FontWeight.Medium)

        Text('点猫咪或按钮：动画 + 振动 + 声音同步呼噜')
          .fontSize(9)
          .fontColor('#999999')
          .width('100%')

        // ---------- 睡猫动画（点它也能开关呼噜） ----------
        Column({ space: 2 }) {
          PetLottie({
            petPath: PURR_CAT_ANIM_PATH,
            petSize: 180,
            playing: this.active,
            speed: PURR_ANIM_SPEED,
            restartTick: this.animRestartTick
          })
        }
        .width('100%')
        .padding({ top: 4, bottom: 4 })
        .borderRadius(12)
        .backgroundColor('#F7F9FC')
        .onClick((): void => {
          this.tapPet();
        })

        // ---------- 状态区 ----------
        Column({ space: 2 }) {
          Text(this.status)
            .fontSize(11)
            .fontWeight(FontWeight.Medium)
            .fontColor(this.statusIsError() ? '#E84026' : '#333333')
            .width('100%')
          Text(`800+400 · I=${PURR_INTENSITY} F=${PURR_FREQUENCY} · 动画 ${PURR_ANIM_SPEED}x`)
            .fontSize(9)
            .fontColor('#888888')
            .width('100%')
          Text(this.infoLine())
            .fontSize(9)
            .fontColor(this.note.indexOf('不可用') >= 0 || this.note.indexOf('失败') >= 0 ? '#E84026' : '#888888')
            .width('100%')
        }
        .width('100%')
        .padding(8)
        .borderRadius(8)
        .backgroundColor('#F5F5F5')
        .alignItems(HorizontalAlign.Start)

        // ---------- 触发按钮 ----------
        Row({ space: 6 }) {
          Button('呼噜一下')
            .layoutWeight(1)
            .height(34)
            .fontSize(11)
            .padding(0)
            .backgroundColor('#0A59F7')
            .fontColor(Color.White)
            .onClick((): void => {
              this.startSnore(PURR_SHORT_CYCLES, '呼噜一下');
            })

          Button('长呼噜 12s')
            .layoutWeight(1)
            .height(34)
            .fontSize(11)
            .padding(0)
            .backgroundColor('#E8F0FE')
            .fontColor('#0A59F7')
            .onClick((): void => {
              this.startSnore(purrCyclesForSeconds(PURR_LONG_SECONDS), '长呼噜');
            })

          Button('停止')
            .layoutWeight(1)
            .height(34)
            .fontSize(11)
            .padding(0)
            .backgroundColor('#F0F0F0')
            .fontColor('#E84026')
            .onClick((): void => {
              this.stopSnore();
            })
        }
        .width('100%')

        // ---------- 声音开关 ----------
        Row({ space: 6 }) {
          Button(this.soundOn ? '声音：开' : '声音：关')
            .layoutWeight(1)
            .height(30)
            .fontSize(11)
            .padding(0)
            .backgroundColor(this.soundOn ? '#E6F4EA' : '#F0F0F0')
            .fontColor(this.soundOn ? '#1E7B34' : '#666666')
            .onClick((): void => {
              this.toggleSound();
            })

          Text(this.soundOn ? '合成呼噜：吸气 800ms + 呼气脉冲 3 下' : '已静音，仅振动 + 动画')
            .fontSize(9)
            .fontColor('#888888')
            .layoutWeight(1)
        }
        .width('100%')

        // ---------- 说明 ----------
        Text('动画原长 3s（60fps），1.25x 后 2.4s = 2 个呼噜周期；呼噜时音频与振动共用 1.2s 周期。若听不到声音请检查手表媒体音量。')
          .fontSize(9)
          .fontColor('#AAAAAA')
          .width('100%')
      }
      .width('100%')
      .padding(12)
      .alignItems(HorizontalAlign.Center)
    }
    .width('100%')
    .height('100%')
    .backgroundColor(Color.White)
    .scrollBar(BarState.Off)
  }
}
