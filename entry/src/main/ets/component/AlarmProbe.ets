/**
 * ============================================================================
 * 闹钟调研 M1：能力探测（对应 Q1 系统闹钟接口 / Q2 读取已有闹钟）
 * ============================================================================
 * 本步骤只做能力核实与实机留证，不包含提醒 CRUD / 叫醒页 / 四阶段叫醒。
 *
 * 静态结论（已核对本地 SDK API 18 公开接口）：
 *   1. 公开 SDK 没有系统闹钟管理接口：不能创建 / 查询 / 修改 / 取消 / 接管系统闹钟；
 *   2. 不能读取用户已有系统闹钟；reminderAgentManager 只能查本应用发布的提醒；
 *   3. wantConstant 里的 ohos.want.action.setAlarm / showAlarms 是 API 6 起已废弃的
 *      隐式拉起约定，这里用隐式 Want 实测本机有没有组件响应（错误码直接显示）。
 *
 * 动态探测：syscap、通知开关、本应用有效提醒列表。
 */
import { common, Want } from '@kit.AbilityKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { notificationManager } from '@kit.NotificationKit';
import { reminderAgentManager } from '@kit.BackgroundTasksKit';

const ACTION_SET_ALARM: string = 'ohos.want.action.setAlarm';
const ACTION_SHOW_ALARMS: string = 'ohos.want.action.showAlarms';

@Component
export struct AlarmProbe {
  /** 当前页是否可见（HomeSwiper 传入）；切回本页时刷新动态状态 */
  @Prop @Watch('onActiveChange') active: boolean = true;

  @State private reminderSyscap: string = '查询中…';
  @State private notifySyscap: string = '查询中…';
  @State private notifyEnabled: string = '查询中…';
  @State private reminderListText: string = '本应用有效提醒：尚未查询';
  @State private status: string = '就绪：可逐项实测';

  private context: common.UIAbilityContext = this.getUIContext().getHostContext() as common.UIAbilityContext;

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
    } catch (err) {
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
    } catch (err) {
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
    } catch (err) {
      this.status = `拉起「${label}」异常 ${this.errorText(err as BusinessError)}`;
    }
  }

  private refreshAll(): void {
    this.runSelfCheck();
    this.refreshReminders();
    this.status = '已刷新自检';
  }

  build() {
    Scroll() {
      Column({ space: 8 }) {
        Text('闹钟调研 · M1 能力探测（Q1 / Q2）')
          .fontSize(13)
          .fontWeight(FontWeight.Medium)
          .width('100%')

        // ---------- 静态结论 ----------
        Column({ space: 3 }) {
          Text('静态结论（本地 SDK API 18 公开接口）')
            .fontSize(10)
            .fontWeight(FontWeight.Medium)
            .fontColor('#0A59F7')
            .width('100%')
          Text('1. 无系统闹钟管理接口：不能创建 / 查询 / 修改 / 取消 / 接管系统闹钟。')
            .fontSize(9)
            .fontColor('#333333')
            .width('100%')
          Text('2. 不能读取用户已有系统闹钟；代理提醒只能查本应用发布的提醒。')
            .fontSize(9)
            .fontColor('#333333')
            .width('100%')
          Text('3. 下面做真机留证；此条不成立则不投入系统闹钟 UI 研究。')
            .fontSize(9)
            .fontColor('#E84026')
            .width('100%')
        }
        .width('100%')
        .padding(8)
        .borderRadius(8)
        .backgroundColor('#F5F5F5')
        .alignItems(HorizontalAlign.Start)

        // ---------- 动态自检 ----------
        Column({ space: 2 }) {
          Text(`ReminderAgent 能力：${this.reminderSyscap}`)
            .fontSize(10)
            .fontColor('#333333')
            .width('100%')
          Text(`Notification 能力：${this.notifySyscap}`)
            .fontSize(10)
            .fontColor('#333333')
            .width('100%')
          Text(`通知开关：${this.notifyEnabled}`)
            .fontSize(10)
            .fontColor('#333333')
            .width('100%')
        }
        .width('100%')
        .padding(8)
        .borderRadius(8)
        .backgroundColor('#F7F9FC')
        .alignItems(HorizontalAlign.Start)

        // ---------- 隐式 Want 探测（Q1 留证） ----------
        Text('隐式 Want 探测（已废弃的 setAlarm / showAlarms 约定）')
          .fontSize(9)
          .fontColor('#888888')
          .width('100%')

        Row({ space: 6 }) {
          Button('试拉起闹钟设置')
            .layoutWeight(1)
            .height(32)
            .fontSize(10)
            .padding(0)
            .backgroundColor('#E8F0FE')
            .fontColor('#0A59F7')
            .onClick((): void => {
              this.probeImplicitWant(ACTION_SET_ALARM, 'setAlarm');
            })

          Button('试查看系统闹钟')
            .layoutWeight(1)
            .height(32)
            .fontSize(10)
            .padding(0)
            .backgroundColor('#E8F0FE')
            .fontColor('#0A59F7')
            .onClick((): void => {
              this.probeImplicitWant(ACTION_SHOW_ALARMS, 'showAlarms');
            })
        }
        .width('100%')

        // ---------- 本应用提醒列表（Q2 留证） ----------
        Column({ space: 2 }) {
          Text(this.reminderListText)
            .fontSize(9)
            .fontColor('#666666')
            .width('100%')
        }
        .width('100%')
        .padding(8)
        .borderRadius(8)
        .backgroundColor('#F5F5F5')
        .alignItems(HorizontalAlign.Start)

        Row({ space: 6 }) {
          Button('刷新自检')
            .layoutWeight(1)
            .height(32)
            .fontSize(11)
            .padding(0)
            .backgroundColor('#0A59F7')
            .fontColor(Color.White)
            .onClick((): void => {
              this.refreshAll();
            })

          Button('刷新本应用提醒')
            .layoutWeight(1)
            .height(32)
            .fontSize(11)
            .padding(0)
            .backgroundColor('#E8F0FE')
            .fontColor('#0A59F7')
            .onClick((): void => {
              this.refreshReminders();
              this.status = '已刷新本应用提醒列表';
            })
        }
        .width('100%')

        Text(this.status)
          .fontSize(10)
          .fontColor(this.status.indexOf('失败') >= 0 ? '#E84026' : '#666666')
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
