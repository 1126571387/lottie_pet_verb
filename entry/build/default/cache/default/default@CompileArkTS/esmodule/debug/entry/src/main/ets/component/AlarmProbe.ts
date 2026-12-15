if (!("finalizeConstruction" in ViewPU.prototype)) {
    Reflect.set(ViewPU.prototype, "finalizeConstruction", () => { });
}
interface AlarmProbe_Params {
    active?: boolean;
    reminderSyscap?: string;
    notifySyscap?: string;
    notifyEnabled?: string;
    reminderListText?: string;
    status?: string;
    context?: common.UIAbilityContext;
}
import type common from "@ohos:app.ability.common";
import type Want from "@ohos:app.ability.Want";
import type { BusinessError } from "@ohos:base";
import notificationManager from "@ohos:notificationManager";
import reminderAgentManager from "@ohos:reminderAgentManager";
const ACTION_SET_ALARM: string = 'ohos.want.action.setAlarm';
const ACTION_SHOW_ALARMS: string = 'ohos.want.action.showAlarms';
export class AlarmProbe extends ViewPU {
    constructor(parent, params, __localStorage, elmtId = -1, paramsLambda = undefined, extraInfo) {
        super(parent, __localStorage, elmtId, extraInfo);
        if (typeof paramsLambda === "function") {
            this.paramsGenerator_ = paramsLambda;
        }
        this.__active = new SynchedPropertySimpleOneWayPU(params.active, this, "active");
        this.__reminderSyscap = new ObservedPropertySimplePU('查询中…', this, "reminderSyscap");
        this.__notifySyscap = new ObservedPropertySimplePU('查询中…', this, "notifySyscap");
        this.__notifyEnabled = new ObservedPropertySimplePU('查询中…', this, "notifyEnabled");
        this.__reminderListText = new ObservedPropertySimplePU('本应用有效提醒：尚未查询', this, "reminderListText");
        this.__status = new ObservedPropertySimplePU('就绪：可逐项实测', this, "status");
        this.context = this.getUIContext().getHostContext() as common.UIAbilityContext;
        this.setInitiallyProvidedValue(params);
        this.declareWatch("active", this.onActiveChange);
        this.finalizeConstruction();
    }
    setInitiallyProvidedValue(params: AlarmProbe_Params) {
        if (params.active === undefined) {
            this.__active.set(true);
        }
        if (params.reminderSyscap !== undefined) {
            this.reminderSyscap = params.reminderSyscap;
        }
        if (params.notifySyscap !== undefined) {
            this.notifySyscap = params.notifySyscap;
        }
        if (params.notifyEnabled !== undefined) {
            this.notifyEnabled = params.notifyEnabled;
        }
        if (params.reminderListText !== undefined) {
            this.reminderListText = params.reminderListText;
        }
        if (params.status !== undefined) {
            this.status = params.status;
        }
        if (params.context !== undefined) {
            this.context = params.context;
        }
    }
    updateStateVars(params: AlarmProbe_Params) {
        this.__active.reset(params.active);
    }
    purgeVariableDependenciesOnElmtId(rmElmtId) {
        this.__active.purgeDependencyOnElmtId(rmElmtId);
        this.__reminderSyscap.purgeDependencyOnElmtId(rmElmtId);
        this.__notifySyscap.purgeDependencyOnElmtId(rmElmtId);
        this.__notifyEnabled.purgeDependencyOnElmtId(rmElmtId);
        this.__reminderListText.purgeDependencyOnElmtId(rmElmtId);
        this.__status.purgeDependencyOnElmtId(rmElmtId);
    }
    aboutToBeDeleted() {
        this.__active.aboutToBeDeleted();
        this.__reminderSyscap.aboutToBeDeleted();
        this.__notifySyscap.aboutToBeDeleted();
        this.__notifyEnabled.aboutToBeDeleted();
        this.__reminderListText.aboutToBeDeleted();
        this.__status.aboutToBeDeleted();
        SubscriberManager.Get().delete(this.id__());
        this.aboutToBeDeletedInternal();
    }
    /** 当前页是否可见（HomeSwiper 传入）；切回本页时刷新动态状态 */
    private __active: SynchedPropertySimpleOneWayPU<boolean>;
    get active() {
        return this.__active.get();
    }
    set active(newValue: boolean) {
        this.__active.set(newValue);
    }
    private __reminderSyscap: ObservedPropertySimplePU<string>;
    get reminderSyscap() {
        return this.__reminderSyscap.get();
    }
    set reminderSyscap(newValue: string) {
        this.__reminderSyscap.set(newValue);
    }
    private __notifySyscap: ObservedPropertySimplePU<string>;
    get notifySyscap() {
        return this.__notifySyscap.get();
    }
    set notifySyscap(newValue: string) {
        this.__notifySyscap.set(newValue);
    }
    private __notifyEnabled: ObservedPropertySimplePU<string>;
    get notifyEnabled() {
        return this.__notifyEnabled.get();
    }
    set notifyEnabled(newValue: string) {
        this.__notifyEnabled.set(newValue);
    }
    private __reminderListText: ObservedPropertySimplePU<string>;
    get reminderListText() {
        return this.__reminderListText.get();
    }
    set reminderListText(newValue: string) {
        this.__reminderListText.set(newValue);
    }
    private __status: ObservedPropertySimplePU<string>;
    get status() {
        return this.__status.get();
    }
    set status(newValue: string) {
        this.__status.set(newValue);
    }
    private context: common.UIAbilityContext;
    aboutToAppear(): void {
        this.runSelfCheck();
        this.refreshReminders();
    }
    private onActiveChange(): void {
        if (this.active) {
            this.refreshNotifyEnabled();
            this.refreshReminders();
        }
    }
    private errorText(err: BusinessError): string {
        return `code=${err.code} ${err.message}`;
    }
    private runSelfCheck(): void {
        this.reminderSyscap = canIUse('SystemCapability.Notification.ReminderAgent') ? '✓ 支持' : '✗ 不支持';
        this.notifySyscap = canIUse('SystemCapability.Notification.Notification') ? '✓ 支持' : '✗ 不支持';
        this.refreshNotifyEnabled();
    }
    private refreshNotifyEnabled(): void {
        try {
            notificationManager.isNotificationEnabled().then((enabled: boolean): void => {
                this.notifyEnabled = enabled ? '已开启' : '未开启（发布提醒会报 1700001）';
            }).catch((err: BusinessError): void => {
                this.notifyEnabled = `查询失败 ${this.errorText(err)}`;
            });
        }
        catch (err) {
            this.notifyEnabled = `查询异常 ${this.errorText(err as BusinessError)}`;
        }
    }
    /** 查询本应用提醒：证明第三方只能读自己发布的提醒，读不到系统闹钟 */
    private refreshReminders(): void {
        try {
            reminderAgentManager.getAllValidReminders().then((list: reminderAgentManager.ReminderInfo[]): void => {
                if (list.length === 0) {
                    this.reminderListText = '本应用有效提醒：0 条（读不到系统闹钟/其它应用）';
                    return;
                }
                const lines: string[] = list.map((info: reminderAgentManager.ReminderInfo): string => {
                    const req: reminderAgentManager.ReminderRequest = info.reminderReq;
                    const title: string = req.title !== undefined ? req.title : '';
                    return `#${info.reminderId} type=${req.reminderType} ${title}`;
                });
                this.reminderListText = `本应用有效提醒：${list.length} 条（仅本应用）\n${lines.join('\n')}`;
            }).catch((err: BusinessError): void => {
                this.reminderListText = `查询失败 ${this.errorText(err)}`;
            });
        }
        catch (err) {
            this.reminderListText = `查询异常 ${this.errorText(err as BusinessError)}`;
        }
    }
    /** 试探系统时钟/闹钟是否有响应隐式 Want 的组件 */
    private probeImplicitWant(action: string, label: string): void {
        const want: Want = { action: action };
        this.status = `正在尝试拉起「${label}」…`;
        try {
            this.context.startAbility(want).then((): void => {
                this.status = `startAbility 接受：${label}（目标已打开）`;
            }).catch((err: BusinessError): void => {
                this.status = `拉起「${label}」失败 ${this.errorText(err)}`;
            });
        }
        catch (err) {
            this.status = `拉起「${label}」异常 ${this.errorText(err as BusinessError)}`;
        }
    }
    private refreshAll(): void {
        this.runSelfCheck();
        this.refreshReminders();
        this.status = '已刷新自检';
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
            Text.create('闹钟调研 · M1 能力探测（Q1 / Q2）');
            Text.fontSize(13);
            Text.fontWeight(FontWeight.Medium);
            Text.width('100%');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // ---------- 静态结论 ----------
            Column.create({ space: 3 });
            // ---------- 静态结论 ----------
            Column.width('100%');
            // ---------- 静态结论 ----------
            Column.padding(8);
            // ---------- 静态结论 ----------
            Column.borderRadius(8);
            // ---------- 静态结论 ----------
            Column.backgroundColor('#F5F5F5');
            // ---------- 静态结论 ----------
            Column.alignItems(HorizontalAlign.Start);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('静态结论（本地 SDK API 18 公开接口）');
            Text.fontSize(10);
            Text.fontWeight(FontWeight.Medium);
            Text.fontColor('#0A59F7');
            Text.width('100%');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('1. 无系统闹钟管理接口：不能创建 / 查询 / 修改 / 取消 / 接管系统闹钟。');
            Text.fontSize(9);
            Text.fontColor('#333333');
            Text.width('100%');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('2. 不能读取用户已有系统闹钟；代理提醒只能查本应用发布的提醒。');
            Text.fontSize(9);
            Text.fontColor('#333333');
            Text.width('100%');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create('3. 下面做真机留证；此条不成立则不投入系统闹钟 UI 研究。');
            Text.fontSize(9);
            Text.fontColor('#E84026');
            Text.width('100%');
        }, Text);
        Text.pop();
        // ---------- 静态结论 ----------
        Column.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // ---------- 动态自检 ----------
            Column.create({ space: 2 });
            // ---------- 动态自检 ----------
            Column.width('100%');
            // ---------- 动态自检 ----------
            Column.padding(8);
            // ---------- 动态自检 ----------
            Column.borderRadius(8);
            // ---------- 动态自检 ----------
            Column.backgroundColor('#F7F9FC');
            // ---------- 动态自检 ----------
            Column.alignItems(HorizontalAlign.Start);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(`ReminderAgent 能力：${this.reminderSyscap}`);
            Text.fontSize(10);
            Text.fontColor('#333333');
            Text.width('100%');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(`Notification 能力：${this.notifySyscap}`);
            Text.fontSize(10);
            Text.fontColor('#333333');
            Text.width('100%');
        }, Text);
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(`通知开关：${this.notifyEnabled}`);
            Text.fontSize(10);
            Text.fontColor('#333333');
            Text.width('100%');
        }, Text);
        Text.pop();
        // ---------- 动态自检 ----------
        Column.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // ---------- 隐式 Want 探测（Q1 留证） ----------
            Text.create('隐式 Want 探测（已废弃的 setAlarm / showAlarms 约定）');
            // ---------- 隐式 Want 探测（Q1 留证） ----------
            Text.fontSize(9);
            // ---------- 隐式 Want 探测（Q1 留证） ----------
            Text.fontColor('#888888');
            // ---------- 隐式 Want 探测（Q1 留证） ----------
            Text.width('100%');
        }, Text);
        // ---------- 隐式 Want 探测（Q1 留证） ----------
        Text.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create({ space: 6 });
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('试拉起闹钟设置');
            Button.layoutWeight(1);
            Button.height(32);
            Button.fontSize(10);
            Button.padding(0);
            Button.backgroundColor('#E8F0FE');
            Button.fontColor('#0A59F7');
            Button.onClick((): void => {
                this.probeImplicitWant(ACTION_SET_ALARM, 'setAlarm');
            });
        }, Button);
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('试查看系统闹钟');
            Button.layoutWeight(1);
            Button.height(32);
            Button.fontSize(10);
            Button.padding(0);
            Button.backgroundColor('#E8F0FE');
            Button.fontColor('#0A59F7');
            Button.onClick((): void => {
                this.probeImplicitWant(ACTION_SHOW_ALARMS, 'showAlarms');
            });
        }, Button);
        Button.pop();
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            // ---------- 本应用提醒列表（Q2 留证） ----------
            Column.create({ space: 2 });
            // ---------- 本应用提醒列表（Q2 留证） ----------
            Column.width('100%');
            // ---------- 本应用提醒列表（Q2 留证） ----------
            Column.padding(8);
            // ---------- 本应用提醒列表（Q2 留证） ----------
            Column.borderRadius(8);
            // ---------- 本应用提醒列表（Q2 留证） ----------
            Column.backgroundColor('#F5F5F5');
            // ---------- 本应用提醒列表（Q2 留证） ----------
            Column.alignItems(HorizontalAlign.Start);
        }, Column);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(this.reminderListText);
            Text.fontSize(9);
            Text.fontColor('#666666');
            Text.width('100%');
        }, Text);
        Text.pop();
        // ---------- 本应用提醒列表（Q2 留证） ----------
        Column.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Row.create({ space: 6 });
            Row.width('100%');
        }, Row);
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('刷新自检');
            Button.layoutWeight(1);
            Button.height(32);
            Button.fontSize(11);
            Button.padding(0);
            Button.backgroundColor('#0A59F7');
            Button.fontColor(Color.White);
            Button.onClick((): void => {
                this.refreshAll();
            });
        }, Button);
        Button.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Button.createWithLabel('刷新本应用提醒');
            Button.layoutWeight(1);
            Button.height(32);
            Button.fontSize(11);
            Button.padding(0);
            Button.backgroundColor('#E8F0FE');
            Button.fontColor('#0A59F7');
            Button.onClick((): void => {
                this.refreshReminders();
                this.status = '已刷新本应用提醒列表';
            });
        }, Button);
        Button.pop();
        Row.pop();
        this.observeComponentCreation2((elmtId, isInitialRender) => {
            Text.create(this.status);
            Text.fontSize(10);
            Text.fontColor(this.status.indexOf('失败') >= 0 ? '#E84026' : '#666666');
            Text.width('100%');
        }, Text);
        Text.pop();
        Column.pop();
        Scroll.pop();
    }
    rerender() {
        this.updateDirtyElements();
    }
}
