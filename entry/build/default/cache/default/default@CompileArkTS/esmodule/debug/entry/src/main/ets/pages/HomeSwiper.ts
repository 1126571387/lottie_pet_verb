if (!("finalizeConstruction" in ViewPU.prototype)) {
    Reflect.set(ViewPU.prototype, "finalizeConstruction", () => { });
}
interface HomeSwiper_Params {
    controller?: SwiperController;
    current?: number;
}
import { AlarmProbe } from "@bundle:com.example.lottiepetverb/entry/ets/component/AlarmProbe";
import { PetAnimLab } from "@bundle:com.example.lottiepetverb/entry/ets/component/PetAnimLab";
import { PetPurrLab } from "@bundle:com.example.lottiepetverb/entry/ets/component/PetPurrLab";
import { VibrationProbe } from "@bundle:com.example.lottiepetverb/entry/ets/component/VibrationProbe";
class HomeSwiper extends ViewPU {
    constructor(parent, params, __localStorage, elmtId = -1, paramsLambda = undefined, extraInfo) {
        super(parent, __localStorage, elmtId, extraInfo);
        if (typeof paramsLambda === "function") {
            this.paramsGenerator_ = paramsLambda;
        }
        this.controller = new SwiperController();
        this.__current = new ObservedPropertySimplePU(0, this, "current");
        this.setInitiallyProvidedValue(params);
        this.finalizeConstruction();
    }
    setInitiallyProvidedValue(params: HomeSwiper_Params) {
        if (params.controller !== undefined) {
            this.controller = params.controller;
        }
        if (params.current !== undefined) {
            this.current = params.current;
        }
    }
    updateStateVars(params: HomeSwiper_Params) {
    }
    purgeVariableDependenciesOnElmtId(rmElmtId) {
        this.__current.purgeDependencyOnElmtId(rmElmtId);
    }
    aboutToBeDeleted() {
        this.__current.aboutToBeDeleted();
        SubscriberManager.Get().delete(this.id__());
        this.aboutToBeDeletedInternal();
    }
    private controller: SwiperController;
    /** 当前页：0 = 动画，1 = 震动，2 = 呼噜，3 = 闹钟 */
    private __current: ObservedPropertySimplePU<number>;
    get current() {
        return this.__current.get();
    }
    set current(newValue: number) {
        this.__current.set(newValue);
    }
    initialRender() {
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Column.create();
            Column.width('100%');
            Column.height('100%');
            Column.backgroundColor(Color.White);
            Column.padding({ top: 30 });
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // ---------- 页签：紧凑胶囊，整行居中，位于圆屏弧线内的安全弦宽区 ----------
            Row.create({ space: 2 });
            // ---------- 页签：紧凑胶囊，整行居中，位于圆屏弧线内的安全弦宽区 ----------
            Row.width('100%');
            // ---------- 页签：紧凑胶囊，整行居中，位于圆屏弧线内的安全弦宽区 ----------
            Row.justifyContent(FlexAlign.Center);
            // ---------- 页签：紧凑胶囊，整行居中，位于圆屏弧线内的安全弦宽区 ----------
            Row.padding({ top: 2, bottom: 2 });
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('动画');
            Text.fontSize(10);
            Text.fontWeight(this.current === 0 ? FontWeight.Medium : FontWeight.Regular);
            Text.fontColor(this.current === 0 ? '#0A59F7' : '#888888');
            Text.textAlign(TextAlign.Center);
            Text.height(24);
            Text.padding({ left: 6, right: 6 });
            Text.borderRadius(12);
            Text.backgroundColor(this.current === 0 ? '#E8F0FE' : Color.Transparent);
            Text.onClick((): void => {
                this.controller.changeIndex(0);
            });
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('震动');
            Text.fontSize(10);
            Text.fontWeight(this.current === 1 ? FontWeight.Medium : FontWeight.Regular);
            Text.fontColor(this.current === 1 ? '#0A59F7' : '#888888');
            Text.textAlign(TextAlign.Center);
            Text.height(24);
            Text.padding({ left: 6, right: 6 });
            Text.borderRadius(12);
            Text.backgroundColor(this.current === 1 ? '#E8F0FE' : Color.Transparent);
            Text.onClick((): void => {
                this.controller.changeIndex(1);
            });
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('呼噜');
            Text.fontSize(10);
            Text.fontWeight(this.current === 2 ? FontWeight.Medium : FontWeight.Regular);
            Text.fontColor(this.current === 2 ? '#0A59F7' : '#888888');
            Text.textAlign(TextAlign.Center);
            Text.height(24);
            Text.padding({ left: 6, right: 6 });
            Text.borderRadius(12);
            Text.backgroundColor(this.current === 2 ? '#E8F0FE' : Color.Transparent);
            Text.onClick((): void => {
                this.controller.changeIndex(2);
            });
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('闹钟');
            Text.fontSize(10);
            Text.fontWeight(this.current === 3 ? FontWeight.Medium : FontWeight.Regular);
            Text.fontColor(this.current === 3 ? '#0A59F7' : '#888888');
            Text.textAlign(TextAlign.Center);
            Text.height(24);
            Text.padding({ left: 6, right: 6 });
            Text.borderRadius(12);
            Text.backgroundColor(this.current === 3 ? '#E8F0FE' : Color.Transparent);
            Text.onClick((): void => {
                this.controller.changeIndex(3);
            });
        }, Text);
        Text.pop();
        // ---------- 页签：紧凑胶囊，整行居中，位于圆屏弧线内的安全弦宽区 ----------
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // ---------- 滑动区 ----------
            // Swiper 默认支持手势左右滑动；loop(false) 避免首页可以向左滑到震动页的循环错觉
            Swiper.create(this.controller);
            // ---------- 滑动区 ----------
            // Swiper 默认支持手势左右滑动；loop(false) 避免首页可以向左滑到震动页的循环错觉
            Swiper.loop(false);
            // ---------- 滑动区 ----------
            // Swiper 默认支持手势左右滑动；loop(false) 避免首页可以向左滑到震动页的循环错觉
            Swiper.indicator(false);
            // ---------- 滑动区 ----------
            // Swiper 默认支持手势左右滑动；loop(false) 避免首页可以向左滑到震动页的循环错觉
            Swiper.duration(200);
            // ---------- 滑动区 ----------
            // Swiper 默认支持手势左右滑动；loop(false) 避免首页可以向左滑到震动页的循环错觉
            Swiper.onChange((index: number): void => {
                this.current = index;
            });
            // ---------- 滑动区 ----------
            // Swiper 默认支持手势左右滑动；loop(false) 避免首页可以向左滑到震动页的循环错觉
            Swiper.layoutWeight(1);
            // ---------- 滑动区 ----------
            // Swiper 默认支持手势左右滑动；loop(false) 避免首页可以向左滑到震动页的循环错觉
            Swiper.padding({ bottom: 8 });
        }, Swiper);
        {
            this.observeComponentCreation2((elmtId, isInitialRender) => {
                if (isInitialRender) {
                    let componentCall = new 
                    // active：不可见的页面暂停 Lottie / 停止呼噜 / 停止 F9 长跑，避免后台动画、振动和声音污染测试
                    PetAnimLab(this, { active: this.current === 0 }, undefined, elmtId, () => { }, { page: "entry/src/main/ets/pages/HomeSwiper.ets", line: 96, col: 9 });
                    ViewPU.create(componentCall);
                    let paramsLambda = () => {
                        return {
                            active: this.current === 0
                        };
                    };
                    componentCall.paramsGenerator_ = paramsLambda;
                }
                else {
                    this.updateStateVarsOfChildByElmtId(elmtId, {
                        active: this.current === 0
                    });
                }
            }, { name: "PetAnimLab" });
        }
        {
            this.observeComponentCreation2((elmtId, isInitialRender) => {
                if (isInitialRender) {
                    let componentCall = new VibrationProbe(this, { active: this.current === 1 }, undefined, elmtId, () => { }, { page: "entry/src/main/ets/pages/HomeSwiper.ets", line: 97, col: 9 });
                    ViewPU.create(componentCall);
                    let paramsLambda = () => {
                        return {
                            active: this.current === 1
                        };
                    };
                    componentCall.paramsGenerator_ = paramsLambda;
                }
                else {
                    this.updateStateVarsOfChildByElmtId(elmtId, {
                        active: this.current === 1
                    });
                }
            }, { name: "VibrationProbe" });
        }
        {
            this.observeComponentCreation2((elmtId, isInitialRender) => {
                if (isInitialRender) {
                    let componentCall = new PetPurrLab(this, { active: this.current === 2 }, undefined, elmtId, () => { }, { page: "entry/src/main/ets/pages/HomeSwiper.ets", line: 98, col: 9 });
                    ViewPU.create(componentCall);
                    let paramsLambda = () => {
                        return {
                            active: this.current === 2
                        };
                    };
                    componentCall.paramsGenerator_ = paramsLambda;
                }
                else {
                    this.updateStateVarsOfChildByElmtId(elmtId, {
                        active: this.current === 2
                    });
                }
            }, { name: "PetPurrLab" });
        }
        {
            this.observeComponentCreation2((elmtId, isInitialRender) => {
                if (isInitialRender) {
                    let componentCall = new AlarmProbe(this, { active: this.current === 3 }, undefined, elmtId, () => { }, { page: "entry/src/main/ets/pages/HomeSwiper.ets", line: 99, col: 9 });
                    ViewPU.create(componentCall);
                    let paramsLambda = () => {
                        return {
                            active: this.current === 3
                        };
                    };
                    componentCall.paramsGenerator_ = paramsLambda;
                }
                else {
                    this.updateStateVarsOfChildByElmtId(elmtId, {
                        active: this.current === 3
                    });
                }
            }, { name: "AlarmProbe" });
        }
        // ---------- 滑动区 ----------
        // Swiper 默认支持手势左右滑动；loop(false) 避免首页可以向左滑到震动页的循环错觉
        Swiper.pop();
        Column.pop();
    }
    rerender() {
        this.updateDirtyElements();
    }
    static getEntryName(): string {
        return "HomeSwiper";
    }
}
registerNamedRoute(() => new HomeSwiper(undefined, {}), "", { bundleName: "com.example.lottiepetverb", moduleName: "entry", pagePath: "pages/HomeSwiper", pageFullPath: "entry/src/main/ets/pages/HomeSwiper", integratedHsp: "false", moduleType: "followWithHap" });
