/**
 * ============================================================================
 * 呼噜联动参数（F8）
 * ============================================================================
 * 参数取自《震动调研.md》的实测定稿，不要随意改成「看起来更合理」的值：
 *   - H7 混合呼吸：连续 800ms（嗡）+ P=150 脉冲 400ms（哒），周期 1200ms
 *   - 单次 pattern 有事件数上限（15–19 个），一段 1 个周期只有 4 个事件，
 *     所以长呼噜必须用「每周期重新下发一次」的分段续播（11.16 已验证）
 *   - intensity / frequency 实测不可调，固定 85 / 55（55 ≈ 谐振点）
 *
 * 睡猫动画素材：180 帧 @60fps = 3s = 1 个呼吸周期；
 * 以 1.25x 播放时为 2.4s = 刚好 2 个呼噜周期，动画与振动长期不漂移。
 */

/** 睡觉猫 Lottie 文件（rawfile 下的完整文件名，含空格和括号） */
export const PURR_CAT_ANIM_PATH: string = 'Sleeping_Cat_Snoring_Lottie_Animation_v1 (2).json';
/** 原素材时长 3s（180 帧 / 60fps） */
export const PURR_CAT_ANIM_NATIVE_MS: number = 3000;
/** 让 3s 呼吸周期 = 2 个 1.2s 呼噜周期的播放倍速 */
export const PURR_ANIM_SPEED: number = 1.25;

/** 吸气段：连续振动 800ms（“嗡”底盘） */
export const PURR_INHALE_MS: number = 800;
/** 呼气段：脉冲串 400ms（“哒”点缀） */
export const PURR_EXHALE_MS: number = 400;
/** 单周期 1200ms */
export const PURR_PERIOD_MS: number = PURR_INHALE_MS + PURR_EXHALE_MS;
/** 脉宽 30ms */
export const PURR_PULSE_MS: number = 30;
/** 脉冲周期 150ms（400ms 内打 3 个脉冲，每周期共 4 个事件） */
export const PURR_PULSE_PERIOD_MS: number = 150;
/** 强度：实测不可调，保持定稿值 */
export const PURR_INTENSITY: number = 85;
/** 频率：55 ≈ 谐振点，振幅最大 */
export const PURR_FREQUENCY: number = 55;
/** 短呼噜 3 个周期（约 3.6s） */
export const PURR_SHORT_CYCLES: number = 3;
/** 长呼噜默认秒数 */
export const PURR_LONG_SECONDS: number = 12;

/** 按秒数换算周期数（最少 1 次） */
export function purrCyclesForSeconds(seconds: number): number {
  return Math.max(1, Math.round(seconds * 1000 / PURR_PERIOD_MS));
}
