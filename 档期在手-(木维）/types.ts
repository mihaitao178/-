
export enum ProgressStatus {
  NOT_STARTED = '未开始',
  GROUP_CREATED = '建群接触',
  VOICE_CHAT = '语音沟通',
  MEETING = '拍摄会议',
  DONE = '已完成'
}

export interface EventDetails {
  package?: string; // 套系
  extra?: string; // 附加
  femalePhotographer?: string; // 女方摄
  malePhotographer?: string; // 男方摄
  isFemalePhotographerStar?: boolean; // 女方摄是否星标 (重点/加入负责人)
  isMalePhotographerStar?: boolean; // 男方摄是否星标
  videographerA?: string; // 拍摄人员 A
  videographerB?: string; // 拍摄人员 B
  editor?: string; // 剪辑人员
  weddingPlanner?: string; // 婚庆
  customerService?: string; // 客服
  remarks?: string; // 备注
}

export interface ScheduleEvent {
  id: string;
  date: string; // YYYY-MM-DD (Start Date)
  endDate?: string; // YYYY-MM-DD (Balance Due Date / End Date)
  clientName: string;
  title: string; // Formatted: Date + Client Name
  location: string; // 地点/酒店
  staff: string; // 负责人
  status: ProgressStatus;
  alarmDate: string; // YYYY-MM-DD
  deliveryDuration?: number; // Delivery countdown in working days (default 75)
  color: string; // Hex code or Tailwind class name
  details: EventDetails;
}

export interface ContextMenuPosition {
  x: number;
  y: number;
  dateStr: string;
}

export const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
