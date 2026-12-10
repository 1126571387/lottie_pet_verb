/**
 * ============================================================================
 * 表宠动画素材清单
 * ============================================================================
 * 所有 json 都放在 entry/src/main/resources/rawfile/ 目录里。
 *
 * 为什么 path 只写文件名？
 *   @ohos/lottie 的 path 参数只接受 rawfile 文件名（或网络 URL），
 *   它内部会用传入的 context 去 resourceManager 里找这个文件。
 *   写成 '/resources/rawfile/xxx.json' 或 $r('app.media.xxx') 都读不到。
 *
 * 想加自己的动画：
 *   1. 把 xxx.json 拷进 rawfile 目录；
 *   2. 在下面的数组里加一行 { path: 'xxx.json', title: '显示名' }；
 *   3. 重新编译，界面上的「上一只 / 下一只」就能切到它。
 */
/** 单个动画素材 */
export interface PetAnimItem {
    /** rawfile 下的 json 文件名，必须带 .json */
    path: string;
    /** 界面展示用标题 */
    title: string;
}
/** 可切换的动画列表（顺序即切换顺序） */
export const PET_ANIM_LIST: PetAnimItem[] = [
    { path: 'CuteTiger.json', title: 'CuteTiger' },
    { path: 'JustPigeon.json', title: 'JustPigeon' },
    { path: 'Money.json', title: 'Money' },
    { path: 'Scoreboard.json', title: 'Scoreboard' },
    { path: 'Trophy.json', title: 'Trophy' },
    { path: 'CelebrationsBegin.json', title: 'CelebrationsBegin' },
    { path: 'figmaMotion.json', title: 'figmaMotion' },
    { path: '260810.json', title: '260810' },
    { path: 'UntitledFile.json', title: 'UntitledFile' },
    { path: 'cat_pet.json', title: 'cat_pet' }
];
/** 取指定下标的文件名；越界时自动取模，保证永远有值 */
export function animPathAt(index: number): string {
    if (PET_ANIM_LIST.length === 0) {
        return '';
    }
    const size: number = PET_ANIM_LIST.length;
    const safe: number = ((index % size) + size) % size;
    return PET_ANIM_LIST[safe].path;
}
/** 取指定下标的标题 */
export function animTitleAt(index: number): string {
    if (PET_ANIM_LIST.length === 0) {
        return '';
    }
    const size: number = PET_ANIM_LIST.length;
    const safe: number = ((index % size) + size) % size;
    return PET_ANIM_LIST[safe].title;
}
/** 下一个下标（循环） */
export function nextIndex(index: number): number {
    if (PET_ANIM_LIST.length === 0) {
        return 0;
    }
    return (index + 1) % PET_ANIM_LIST.length;
}
/** 上一个下标（循环） */
export function prevIndex(index: number): number {
    if (PET_ANIM_LIST.length === 0) {
        return 0;
    }
    return (index - 1 + PET_ANIM_LIST.length) % PET_ANIM_LIST.length;
}
