if (!("finalizeConstruction" in ViewPU.prototype)) {
    Reflect.set(ViewPU.prototype, "finalizeConstruction", () => { });
}
interface PetAnimLab_Params {
    active?: boolean;
    index?: number;
    playing?: boolean;
    speed?: number;
    restartTick?: number;
    frameTick?: number;
    seekTick?: number;
}
import { PetLottie } from "@bundle:com.example.lottiepetverb/entry/ets/component/PetLottie";
import { animPathAt, nextIndex, prevIndex } from "@bundle:com.example.lottiepetverb/entry/ets/common/PetAnimConfig";
export class PetAnimLab extends ViewPU {
    constructor(parent, params, __localStorage, elmtId = -1, paramsLambda = undefined, extraInfo) {
        super(parent, __localStorage, elmtId, extraInfo);
        if (typeof paramsLambda === "function") {
            this.paramsGenerator_ = paramsLambda;
        }
        this.__active = new SynchedPropertySimpleOneWayPU(params.active, this, "active");
        this.__index = new ObservedPropertySimplePU(0, this, "index");
        this.__playing = new ObservedPropertySimplePU(true, this, "playing");
        this.__speed = new ObservedPropertySimplePU(1, this, "speed");
        this.__restartTick = new ObservedPropertySimplePU(0, this, "restartTick");
        this.__frameTick = new ObservedPropertySimplePU(50, this, "frameTick");
        this.__seekTick = new ObservedPropertySimplePU(0, this, "seekTick");
        this.setInitiallyProvidedValue(params);
        this.finalizeConstruction();
    }
    setInitiallyProvidedValue(params: PetAnimLab_Params) {
        if (params.active === undefined) {
            this.__active.set(true);
        }
        if (params.index !== undefined) {
            this.index = params.index;
        }
        if (params.playing !== undefined) {
            this.playing = params.playing;
        }
        if (params.speed !== undefined) {
            this.speed = params.speed;
        }
        if (params.restartTick !== undefined) {
            this.restartTick = params.restartTick;
        }
        if (params.frameTick !== undefined) {
            this.frameTick = params.frameTick;
        }
        if (params.seekTick !== undefined) {
            this.seekTick = params.seekTick;
        }
    }
    updateStateVars(params: PetAnimLab_Params) {
        this.__active.reset(params.active);
    }
    purgeVariableDependenciesOnElmtId(rmElmtId) {
        this.__active.purgeDependencyOnElmtId(rmElmtId);
        this.__index.purgeDependencyOnElmtId(rmElmtId);
        this.__playing.purgeDependencyOnElmtId(rmElmtId);
        this.__speed.purgeDependencyOnElmtId(rmElmtId);
        this.__restartTick.purgeDependencyOnElmtId(rmElmtId);
        this.__frameTick.purgeDependencyOnElmtId(rmElmtId);
        this.__seekTick.purgeDependencyOnElmtId(rmElmtId);
    }
    aboutToBeDeleted() {
        this.__active.aboutToBeDeleted();
        this.__index.aboutToBeDeleted();
        this.__playing.aboutToBeDeleted();
        this.__speed.aboutToBeDeleted();
        this.__restartTick.aboutToBeDeleted();
        this.__frameTick.aboutToBeDeleted();
        this.__seekTick.aboutToBeDeleted();
        SubscriberManager.Get().delete(this.id__());
        this.aboutToBeDeletedInternal();
    }
    /** 当前页是否可见：滑到其它页签时暂停 Lottie，避免后台耗电/干扰并发测试 */
    private __active: SynchedPropertySimpleOneWayPU<boolean>;
    get active() {
        return this.__active.get();
    }
    set active(newValue: boolean) {
        this.__active.set(newValue);
    }
    /** 当前是第几只动画 */
    private __index: ObservedPropertySimplePU<number>;
    get index() {
        return this.__index.get();
    }
    set index(newValue: number) {
        this.__index.set(newValue);
    }
    /** 是否正在播放 */
    private __playing: ObservedPropertySimplePU<boolean>;
    get playing() {
        return this.__playing.get();
    }
    set playing(newValue: boolean) {
        this.__playing.set(newValue);
    }
    /** 当前倍速 */
    private __speed: ObservedPropertySimplePU<number>;
    get speed() {
        return this.__speed.get();
    }
    set speed(newValue: number) {
        this.__speed.set(newValue);
    }
    /** 重播触发器，每次 +1 子组件就从头播 */
    private __restartTick: ObservedPropertySimplePU<number>;
    get restartTick() {
        return this.__restartTick.get();
    }
    set restartTick(newValue: number) {
        this.__restartTick.set(newValue);
    }
    /** 跳帧的目标帧号：想跳第几帧就改这个数，0 是开头 */
    private __frameTick: ObservedPropertySimplePU<number>;
    get frameTick() {
        return this.__frameTick.get();
    }
    set frameTick(newValue: number) {
        this.__frameTick.set(newValue);
    }
    /** 跳帧触发器：每次 +1 子组件就跳一次，所以同一个帧号可以反复跳 */
    private __seekTick: ObservedPropertySimplePU<number>;
    get seekTick() {
        return this.__seekTick.get();
    }
    set seekTick(newValue: number) {
        this.__seekTick.set(newValue);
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
            Column.create({ space: 10 });
            Column.width('100%');
            Column.padding(12);
            Column.justifyContent(FlexAlign.Center);
            Column.alignItems(HorizontalAlign.Center);
        }, Column);
        {
            this.observeComponentCreation2((elmtId, isInitialRender) => {
                if (isInitialRender) {
                    let componentCall = new 
                    // 核心组件：只传参，动画逻辑全在 PetLottie 内部
                    PetLottie(this, {
                        petPath: animPathAt(this.index),
                        petSize: 220,
                        playing: this.playing && this.active,
                        speed: this.speed,
                        restartTick: this.restartTick,
                        frameTick: this.frameTick,
                        seekTick: this.seekTick
                    }, undefined, elmtId, () => { }, { page: "entry/src/main/ets/component/PetAnimLab.ets", line: 40, col: 9 });
                    ViewPU.create(componentCall);
                    let paramsLambda = () => {
                        return {
                            petPath: animPathAt(this.index),
                            petSize: 220,
                            playing: this.playing && this.active,
                            speed: this.speed,
                            restartTick: this.restartTick,
                            frameTick: this.frameTick,
                            seekTick: this.seekTick
                        };
                    };
                    componentCall.paramsGenerator_ = paramsLambda;
                }
                else {
                    this.updateStateVarsOfChildByElmtId(elmtId, {
                        petPath: animPathAt(this.index),
                        petSize: 220,
                        playing: this.playing && this.active,
                        speed: this.speed,
                        restartTick: this.restartTick,
                        frameTick: this.frameTick,
                        seekTick: this.seekTick
                    });
                }
            }, { name: "PetLottie" });
        }
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // ---------- 切换动画 ----------
            Row.create({ space: 8 });
            // ---------- 切换动画 ----------
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('上一只');
            Button.layoutWeight(1);
            Button.height(36);
            Button.fontSize(13);
            Button.onClick((): void => {
                this.index = prevIndex(this.index);
            });
        }, Button);
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel(this.playing ? '暂停' : '播放');
            Button.layoutWeight(1);
            Button.height(36);
            Button.fontSize(13);
            Button.backgroundColor(this.playing ? '#0A59F7' : '#E5E5E5');
            Button.fontColor(this.playing ? Color.White : Color.Black);
            Button.onClick((): void => {
                this.playing = !this.playing;
            });
        }, Button);
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('下一只');
            Button.layoutWeight(1);
            Button.height(36);
            Button.fontSize(13);
            Button.onClick((): void => {
                this.index = nextIndex(this.index);
            });
        }, Button);
        Button.pop();
        // ---------- 切换动画 ----------
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // ---------- 倍速 ----------
            Row.create({ space: 8 });
            // ---------- 倍速 ----------
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('0.5x');
            Button.layoutWeight(1);
            Button.height(32);
            Button.fontSize(12);
            Button.backgroundColor(this.speed === 0.5 ? '#0A59F7' : '#F0F0F0');
            Button.fontColor(this.speed === 0.5 ? Color.White : Color.Black);
            Button.onClick((): void => {
                this.speed = 0.5;
            });
        }, Button);
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('1x');
            Button.layoutWeight(1);
            Button.height(32);
            Button.fontSize(12);
            Button.backgroundColor(this.speed === 1 ? '#0A59F7' : '#F0F0F0');
            Button.fontColor(this.speed === 1 ? Color.White : Color.Black);
            Button.onClick((): void => {
                this.speed = 1;
            });
        }, Button);
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('2x');
            Button.layoutWeight(1);
            Button.height(32);
            Button.fontSize(12);
            Button.backgroundColor(this.speed === 2 ? '#0A59F7' : '#F0F0F0');
            Button.fontColor(this.speed === 2 ? Color.White : Color.Black);
            Button.onClick((): void => {
                this.speed = 2;
            });
        }, Button);
        Button.pop();
        // ---------- 倍速 ----------
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('从头重播');
            Button.width('100%');
            Button.height(34);
            Button.fontSize(13);
            Button.backgroundColor('#F0F0F0');
            Button.fontColor(Color.Black);
            Button.onClick((): void => {
                this.restartTick += 1;
            });
        }, Button);
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // 想跳别的帧：把上面的 frameTick 改成目标帧号即可，这里不用动
            Button.createWithLabel(`跳到第${this.frameTick}帧`);
            // 想跳别的帧：把上面的 frameTick 改成目标帧号即可，这里不用动
            Button.width('100%');
            // 想跳别的帧：把上面的 frameTick 改成目标帧号即可，这里不用动
            Button.height(34);
            // 想跳别的帧：把上面的 frameTick 改成目标帧号即可，这里不用动
            Button.fontSize(13);
            // 想跳别的帧：把上面的 frameTick 改成目标帧号即可，这里不用动
            Button.backgroundColor('#F0F0F0');
            // 想跳别的帧：把上面的 frameTick 改成目标帧号即可，这里不用动
            Button.fontColor(Color.Black);
            // 想跳别的帧：把上面的 frameTick 改成目标帧号即可，这里不用动
            Button.onClick((): void => {
                this.seekTick += 1;
            });
        }, Button);
        // 想跳别的帧：把上面的 frameTick 改成目标帧号即可，这里不用动
        Button.pop();
        Column.pop();
        Scroll.pop();
    }
    rerender() {
        this.updateDirtyElements();
    }
}
